package com.jarvis.android.core

import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow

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

    fun log(text: String) {
        val list = _logs.value.toMutableList()
        list.add(LogLine(text))
        while (list.size > 300) list.removeAt(0)
        _logs.value = list
    }

    fun clearLogs() { _logs.value = emptyList() }

    fun emit(event: String) { _events.tryEmit(event) }
}
