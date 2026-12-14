package com.jarvis.android.core

import android.content.Context
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

/**
 * Servis (beyin) ile arayuz arasindaki ortak durum. Masaustu surumdeki
 * ui.set_state / ui.write_log / ui.set_webcam_active cagrilarinin karsiligi.
 */
object JarvisBus {
    enum class State { INITIALISING, LISTENING, SPEAKING, THINKING, MUTED, PAUSED, ERROR }

    data class LogLine(val text: String, val time: Long = System.currentTimeMillis())

    private val _state = MutableStateFlow(State.INITIALISING)
    val state = _state.asStateFlow()

    private val _logs = MutableStateFlow<List<LogLine>>(emptyList())
    val logs = _logs.asStateFlow()

    val muted = MutableStateFlow(false)
    val paused = MutableStateFlow(false)
    val webcamActive = MutableStateFlow(false)
    val screenShareActive = MutableStateFlow(false)
    val connected = MutableStateFlow(false)

    /** Kamera onizlemesi icin en guncel JPEG. */
    val latestFrame = MutableStateFlow<ByteArray?>(null)

    /** Ses seviyesi (orb nabzi icin) 0..1 */
    val level = MutableStateFlow(0f)

    /** Arayuzun ilgilenmesi gereken tek seferlik olaylar (ornegin izin isteme). */
    private val _events = MutableSharedFlow<String>(extraBufferCapacity = 8)
    val events = _events.asSharedFlow()

    fun setState(s: State) {
        val effective = when {
            paused.value && s != State.ERROR -> State.PAUSED
            muted.value && s == State.LISTENING -> State.MUTED
            else -> s
        }
        _state.value = effective
    }

    // ── Gunluk: telefonda kalici + hesaba eslenir ─────────────────────────
    private const val MAX_LOGS = 300
    private val logLock = Any()
    private var logFile: File? = null
    private var logsClearedAt = 0L
    private val diskWriter = Executors.newSingleThreadExecutor()

    /** Gunluk degisince cagrilir (hesap senkronizasyonu icin). */
    @Volatile var onLogChange: (() -> Unit)? = null

    /** Uygulama acilisinda: onceki gunlugu dosyadan yukle. */
    fun initLogs(context: Context) = synchronized(logLock) {
        val f = File(context.filesDir, "memory/logs.json")
        logFile = f
        val js = JsonFiles.readObject(f)
        logsClearedAt = js.optLong("cleared_at", 0L)
        _logs.value = parseLines(js.optJSONArray("lines")) + _logs.value
    }

    private fun parseLines(arr: JSONArray?): List<LogLine> {
        if (arr == null) return emptyList()
        return (0 until arr.length()).mapNotNull { i ->
            val o = arr.optJSONObject(i) ?: return@mapNotNull null
            val t = o.optString("t"); if (t.isEmpty()) null else LogLine(t, o.optLong("time"))
        }
    }

    /** Kayit icin anlik gorunum: {cleared_at, lines:[{t,time}]} */
    fun logsSnapshot(): JSONObject = synchronized(logLock) {
        val arr = JSONArray()
        _logs.value.forEach { arr.put(JSONObject().put("t", it.text).put("time", it.time)) }
        JSONObject().put("cleared_at", logsClearedAt).put("lines", arr)
    }

    private fun persistLogs() {
        val f = logFile ?: return
        val snap = logsSnapshot()
        diskWriter.execute { try { JsonFiles.write(f, snap) } catch (_: Exception) {} }
    }

    fun log(text: String) {
        synchronized(logLock) {
            val list = _logs.value.toMutableList()
            list.add(LogLine(text))
            while (list.size > MAX_LOGS) list.removeAt(0)
            _logs.value = list
        }
        persistLogs()
        try { onLogChange?.invoke() } catch (_: Exception) {}
    }

    fun clearLogs() {
        synchronized(logLock) {
            _logs.value = emptyList()
            logsClearedAt = System.currentTimeMillis()
        }
        persistLogs()
        try { onLogChange?.invoke() } catch (_: Exception) {}
    }

    /**
     * Hesaptan gelen gunlugu yerel ile birlestirir (ayni satir iki kez
     * eklenmez, zamana gore siralanir). Bir cihazda "Temizle" denince
     * o andan onceki satirlar her yerde silinir.
     */
    fun mergeLogs(remote: JSONObject) {
        synchronized(logLock) {
            logsClearedAt = maxOf(logsClearedAt, remote.optLong("cleared_at", 0L))
            val seen = HashSet<Pair<Long, String>>()
            _logs.value = (_logs.value + parseLines(remote.optJSONArray("lines")))
                .filter { it.time > logsClearedAt && seen.add(it.time to it.text) }
                .sortedBy { it.time }
                .takeLast(MAX_LOGS)
        }
        persistLogs()
    }

    fun emit(event: String) { _events.tryEmit(event) }
}
