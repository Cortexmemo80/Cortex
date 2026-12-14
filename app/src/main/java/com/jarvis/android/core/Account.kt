package com.jarvis.android.core

import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import com.jarvis.android.BuildConfig
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * JARVIS hesabi. Uygulama MySQL'e DOGRUDAN baglanmaz: veritabani sifresi
 * APK'nin icinden kolayca cikarilabilecegi icin server/api.php araya girer.
 * Telefonda yalnizca oturum anahtari (token) saklanir, sifre saklanmaz.
 *
 * Senkronize edilenler: hafiza (memory.json, kayitli kisiler dahil),
 * genel ayarlar (ses, hava konumu, takvim, kamera) ve bagli hesap listesi.
 * Gemini API anahtari ASLA gonderilmez.
 */
object Account {
    data class User(val email: String, val name: String)
    class Result(val ok: Boolean, val message: String)

    private val SYNC_SETTINGS = listOf("voice", "weather_location", "calendar_backend", "camera_facing")
    private val SOCIAL_IDS = listOf("whatsapp", "telegram", "instagram", "tiktok", "gmail", "youtube")

    private val http by lazy {
        OkHttpClient.Builder().connectTimeout(12, TimeUnit.SECONDS).readTimeout(25, TimeUnit.SECONDS).build()
    }
    private val worker by lazy { HandlerThread("jarvis-account").apply { start() }.let { Handler(it.looper) } }
    private val pushTask = Runnable { push() }

    private val _user = MutableStateFlow<User?>(null)
    val user: StateFlow<User?> get() = _user
    private val _syncStatus = MutableStateFlow("")
    val syncStatus: StateFlow<String> get() = _syncStatus

    fun init() {
        val email = AppConfig.get("account_email")
        if (token().isNotBlank() && email.isNotBlank()) _user.value = User(email, AppConfig.get("account_name"))
        _syncStatus.value = AppConfig.get("account_last_sync").let { if (it.isBlank()) "" else "Son eşitleme: $it" }
        MemoryManager.onChange = { schedulePush() }
    }

    fun isLoggedIn() = _user.value != null
    private fun token() = AppConfig.get("account_token")

    fun serverUrl(): String = AppConfig.get("account_server").ifBlank { BuildConfig.ACCOUNT_SERVER_URL }

    /** Kullanicinin girdigi adresi duzeltir: sema yoksa https, sonunda api.php yoksa ekler. */
    fun normalizeServer(input: String): String {
        var u = input.trim()
        if (u.isEmpty()) return ""
        if (!u.startsWith("http://") && !u.startsWith("https://")) u = "https://$u"
        if (!u.endsWith(".php")) u = u.trimEnd('/') + "/api.php"
        return u
    }

    private fun call(action: String, body: JSONObject = JSONObject(), auth: Boolean = true): JSONObject {
        val url = serverUrl()
        if (url.isBlank()) throw IllegalStateException("Sunucu adresi girilmemiş")
        if (!url.startsWith("https://")) throw IllegalStateException("Sunucu adresi https:// ile başlamalı")
        body.put("action", action)
        val rb = Request.Builder().url(url)
            .post(body.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
        if (auth && token().isNotBlank()) rb.header("Authorization", "Bearer ${token()}")
        http.newCall(rb.build()).execute().use { r ->
            val text = r.body?.string() ?: ""
            val js = try { JSONObject(text) } catch (_: Exception) {
                throw IllegalStateException("Sunucu geçersiz yanıt verdi (HTTP ${r.code})")
            }
            if (r.code == 401 && auth && action != "login") clearLocal()
            if (!js.optBoolean("ok")) throw IllegalStateException(js.optString("error", "HTTP ${r.code}"))
            return js
        }
    }

    private fun device() = "${Build.MANUFACTURER} ${Build.MODEL}".take(120)

    /** Arka planda (IO) cagrilmalidir. */
    fun login(email: String, password: String): Result = authenticate("login",
        JSONObject().put("email", email.trim()).put("password", password))

    fun register(name: String, email: String, password: String): Result = authenticate("register",
        JSONObject().put("name", name.trim()).put("email", email.trim()).put("password", password))

    private fun authenticate(action: String, body: JSONObject): Result = try {
        val js = call(action, body.put("device", device()), auth = false)
        val u = js.getJSONObject("user")
        AppConfig.set(mapOf("account_token" to js.getString("token"),
            "account_email" to u.optString("email"), "account_name" to u.optString("name")))
        _user.value = User(u.optString("email"), u.optString("name"))
        val s = syncNow(fromLogin = true)
        Result(true, if (action == "register") "Hesap oluşturuldu. ${s.message}" else "Giriş yapıldı. ${s.message}")
    } catch (e: Exception) {
        Result(false, e.message ?: "Bağlantı hatası")
    }

    fun logout(): Result {
        try { call("logout") } catch (_: Exception) {}
        clearLocal()
        return Result(true, "Çıkış yapıldı")
    }

    private fun clearLocal() {
        AppConfig.set(mapOf("account_token" to "", "account_email" to "", "account_name" to "", "account_last_sync" to ""))
        _user.value = null
        _syncStatus.value = ""
    }

    // ── Senkronizasyon ────────────────────────────────────────────────────
    private fun localItems(): JSONObject {
        val settings = JSONObject().apply { SYNC_SETTINGS.forEach { put(it, AppConfig.get(it)) } }
        val linked = JSONObject().apply { SOCIAL_IDS.forEach { put(it, AppConfig.get("linked_$it") == "1") } }
        return JSONObject().put("memory", MemoryManager.load()).put("settings", settings).put("linked_accounts", linked)
    }

    /**
     * Sunucudakini al, yerel ile birlestir, sonucu geri gonder. Ayarlar ve
     * bagli hesaplar yalnizca giristen hemen sonra sunucudan alinir; sonra
     * telefondaki son hal esas kabul edilir (kaldirilan hesap geri gelmesin).
     */
    fun syncNow(fromLogin: Boolean = false): Result {
        if (!isLoggedIn()) return Result(false, "Giriş yapılmamış")
        return try {
            _syncStatus.value = "Eşitleniyor…"
            val items = call("pull").optJSONObject("items") ?: JSONObject()
            items.optJSONObject("memory")?.let { if (it.length() > 0) mergeMemory(it) }
            if (fromLogin) items.optJSONObject("settings")?.let { s ->
                val upd = mutableMapOf<String, String?>()
                // Sunucudaki ayar yalnizca telefonda varsayilan duruyorsa uygulanir
                SYNC_SETTINGS.forEach { k ->
                    val v = s.optString(k, "")
                    if (v.isNotBlank() && AppConfig.get(k) == (AppConfig.DEFAULTS[k]?.toString() ?: "")) upd[k] = v
                }
                if (upd.isNotEmpty()) AppConfig.set(upd)
            }
            if (fromLogin) items.optJSONObject("linked_accounts")?.let { l ->
                SOCIAL_IDS.forEach { id -> if (l.optBoolean(id)) AppConfig.set(mapOf("linked_$id" to "1")) }
            }
            push()
            Result(true, "Veriler eşitlendi.")
        } catch (e: Exception) {
            _syncStatus.value = "Eşitlenemedi: ${e.message}"
            Result(false, "Eşitlenemedi: ${e.message}")
        }
    }

    private fun mergeMemory(remote: JSONObject) {
        val prev = MemoryManager.onChange
        MemoryManager.onChange = null
        try { MemoryManager.update(remote) } finally { MemoryManager.onChange = prev }
    }

    private fun push() {
        if (!isLoggedIn()) return
        try {
            call("push", JSONObject().put("items", localItems()))
            val now = SimpleDateFormat("dd.MM.yyyy HH:mm", Locale("tr")).format(Date())
            AppConfig.set(mapOf("account_last_sync" to now))
            _syncStatus.value = "Son eşitleme: $now"
        } catch (e: Exception) {
            _syncStatus.value = "Eşitlenemedi: ${e.message}"
        }
    }

    /** Degisiklikleri 3 sn biriktirip arka planda gonderir. */
    fun schedulePush() {
        if (!isLoggedIn()) return
        worker.removeCallbacks(pushTask)
        worker.postDelayed(pushTask, 3000)
    }
}
