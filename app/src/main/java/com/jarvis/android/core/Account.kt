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
    class Result(val ok: Boolean, val message: String, val recoveryCode: String? = null)

    private val SYNC_SETTINGS = listOf("voice", "weather_location", "calendar_backend", "camera_facing")
    private val SOCIAL_IDS = listOf("whatsapp", "telegram", "instagram", "tiktok", "gmail", "youtube")

    private val http by lazy {
        OkHttpClient.Builder().connectTimeout(12, TimeUnit.SECONDS).readTimeout(25, TimeUnit.SECONDS).build()
    }
    private val worker by lazy { HandlerThread("jarvis-account").apply { start() }.let { Handler(it.looper) } }

    private val _user = MutableStateFlow<User?>(null)
    val user: StateFlow<User?> get() = _user
    private val _syncStatus = MutableStateFlow("")
    val syncStatus: StateFlow<String> get() = _syncStatus

    fun init() {
        val email = AppConfig.get("account_email")
        if (token().isNotBlank() && email.isNotBlank()) _user.value = User(email, AppConfig.get("account_name"))
        _syncStatus.value = AppConfig.get("account_last_sync").let { if (it.isBlank()) "" else "Son eşitleme: $it" }
        MemoryManager.onChange = { schedulePush() }
        JarvisBus.onLogChange = { schedulePush() }
        // Acilista: diger cihazlardaki hafiza/gunluk gelsin, buradakiler gitsin
        if (isLoggedIn()) worker.post { syncNow() }
    }

    fun isLoggedIn() = _user.value != null
    private fun token() = AppConfig.get("account_token")

    /** Uygulamaya gomulu sunucu varsa her zaman o kullanilir (giris ekraninda sunucu alani gosterilmez). */
    val hasEmbeddedServer: Boolean get() = BuildConfig.ACCOUNT_SERVER_URL.isNotBlank()

    fun serverUrl(): String =
        if (hasEmbeddedServer) BuildConfig.ACCOUNT_SERVER_URL else AppConfig.get("account_server")

    /** Kullanicinin girdigi adresi duzeltir: sema yoksa https, sonunda api.php yoksa ekler. */
    fun normalizeServer(input: String): String {
        var u = input.trim()
        if (u.isEmpty()) return ""
        if (!u.startsWith("http://") && !u.startsWith("https://")) u = "https://$u"
        if (!u.endsWith(".php")) u = u.trimEnd('/') + "/api.php"
        return u
    }

    private const val UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36"

    private fun post(url: String, body: JSONObject, auth: Boolean, form: Boolean = false): Pair<Int, String> {
        val reqBody = if (form) okhttp3.FormBody.Builder().add("payload", body.toString()).build()
            else body.toString().toRequestBody("application/json; charset=utf-8".toMediaType())
        val rb = Request.Builder().url(url)
            .header("User-Agent", UA)
            .header("Accept", "application/json")
            .post(reqBody)
        if (auth && token().isNotBlank()) rb.header("Authorization", "Bearer ${token()}")
        val cookie = AppConfig.get("account_cookie")
        if (cookie.isNotBlank()) rb.header("Cookie", cookie)
        http.newCall(rb.build()).execute().use { r -> return r.code to (r.body?.string() ?: "") }
    }

    /**
     * Ucretsiz hostinglerin (InfinityFree vb.) "tarayici kontrolu": JSON yerine
     * aes.js'li bir sayfa doner ve __test cerezini JavaScript ile hesaplatir.
     * Ayni hesap burada yapilir (AES-128-CBC, anahtar a, iv b, sifreli c).
     */
    private fun solveChallenge(html: String): String? {
        if (!html.contains("toNumbers") || !html.contains("slowAES")) return null
        val nums = Regex("toNumbers\\(\"([0-9a-fA-F]+)\"\\)").findAll(html).map { it.groupValues[1] }.toList()
        if (nums.size < 3) return null
        fun hex(s: String) = ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
        return try {
            val c = javax.crypto.Cipher.getInstance("AES/CBC/NoPadding")
            c.init(javax.crypto.Cipher.DECRYPT_MODE, javax.crypto.spec.SecretKeySpec(hex(nums[0]), "AES"),
                javax.crypto.spec.IvParameterSpec(hex(nums[1])))
            val name = Regex("document\\.cookie\\s*=\\s*\"([A-Za-z0-9_]+)=").find(html)?.groupValues?.get(1) ?: "__test"
            "$name=" + c.doFinal(hex(nums[2])).joinToString("") { "%02x".format(it) }
        } catch (_: Exception) { null }
    }

    /** Yanitta onunde/arkasinda fazlalik (uyari, reklam betigi) olsa da JSON'u bulur. */
    private fun extractJson(text: String): JSONObject? {
        val a = text.indexOf('{'); val b = text.lastIndexOf('}')
        if (a < 0 || b <= a) return null
        return try { JSONObject(text.substring(a, b + 1)).takeIf { it.has("ok") } } catch (_: Exception) { null }
    }

    private fun snippet(text: String): String {
        val t = Regex("<title>(.*?)</title>", RegexOption.IGNORE_CASE).find(text)?.groupValues?.get(1)
            ?: text.replace(Regex("<[^>]*>"), " ").replace(Regex("\\s+"), " ").trim()
        return t.ifBlank { "boş yanıt" }.take(140)
    }

    private fun call(action: String, body: JSONObject = JSONObject(), auth: Boolean = true): JSONObject {
        val url = serverUrl()
        if (url.isBlank()) throw IllegalStateException("Sunucu adresi girilmemiş")
        if (!url.startsWith("https://")) throw IllegalStateException("Sunucu adresi https:// ile başlamalı")
        body.put("action", action)
        // Bazi hostingler Authorization basligini PHP'ye iletmez: anahtar govdede de gider
        if (auth && token().isNotBlank()) body.put("token", token())
        var (code, text) = post(url, body, auth)
        if (extractJson(text) == null) {
            val cookie = solveChallenge(text)
            if (cookie != null) {
                AppConfig.set(mapOf("account_cookie" to cookie))
                val retryUrl = url + (if (url.contains("?")) "&" else "?") + "i=1"
                val again = post(retryUrl, body, auth); code = again.first; text = again.second
            }
        }
        // Hala JSON yoksa: govde form olarak denenir (bazi hostingler JSON govdesini dusurur)
        if (extractJson(text)?.optString("error")?.startsWith("Gecersiz istek") == true || extractJson(text) == null) {
            val retryUrl = url + (if (url.contains("?")) "&" else "?") + "i=1"
            val again = post(retryUrl, body, auth, form = true)
            if (extractJson(again.second) != null || extractJson(text) == null) { code = again.first; text = again.second }
        }
        run {
            val r = object { val code = code }
            val js = extractJson(text) ?: throw IllegalStateException(
                if (text.contains("aes.js") || text.contains("slowAES")) "Hosting tarayıcı kontrolü geçilemedi"
                else "Sunucu geçersiz yanıt verdi (HTTP $code): ${snippet(text)}")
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
        val code = js.optString("recovery_code").ifBlank { null }
        if (code != null) saveRecovery(u.optString("email"), code)
        val s = syncNow(fromLogin = true)
        Result(true, when (action) {
            "register" -> "Hesap oluşturuldu. ${s.message}"
            "reset_password" -> "Şifren değiştirildi, giriş yapıldı. ${s.message}"
            else -> "Giriş yapıldı. ${s.message}"
        }, code)
    } catch (e: Exception) {
        Result(false, e.message ?: "Bağlantı hatası")
    }

    /** Sifremi unuttum: e-posta + kurtarma kodu ile yeni sifre belirler ve giris yapar. */
    fun resetPassword(email: String, code: String, newPassword: String): Result {
        val digits = code.filter { it.isDigit() }
        val body = JSONObject().put("email", email.trim()).put("new_password", newPassword)
        // 6 rakam = e-postadaki kod, 12 karakter = kurtarma kodu
        if (digits.length == 6 && code.trim().replace(" ", "").length == 6) body.put("email_code", digits)
        else body.put("recovery_code", code.trim())
        return authenticate("reset_password", body)
    }

    /** Sifremi unuttum: hesabin e-postasina 6 haneli kod gonderir. */
    fun requestResetCode(email: String): Result = try {
        val js = call("reset_request", JSONObject().put("email", email.trim()), auth = false)
        Result(true, js.optString("message", "Kod e-postana gönderildi"))
    } catch (e: Exception) { Result(false, e.message ?: "Bağlantı hatası") }

    /** Girisliyken yeni kurtarma kodu uretir (eskisi gecersiz olur). */
    fun newRecoveryCode(): Result = try {
        val code = call("recovery_new").getString("recovery_code")
        _user.value?.let { saveRecovery(it.email, code) }
        Result(true, "Yeni kurtarma kodu oluşturuldu", code)
    } catch (e: Exception) { Result(false, e.message ?: "Bağlantı hatası") }

    /** Kod telefonda da tutulur; ayni telefonda sifre unutulursa otomatik doldurulur. */
    private fun saveRecovery(email: String, code: String) =
        AppConfig.set(mapOf("account_recovery_email" to email.lowercase(), "account_recovery" to code))

    fun storedRecovery(email: String): String =
        if (AppConfig.get("account_recovery_email") == email.trim().lowercase()) AppConfig.get("account_recovery") else ""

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
        return JSONObject().put("memory", MemoryManager.load()).put("settings", settings)
            .put("linked_accounts", linked).put("logs", JarvisBus.logsSnapshot())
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
            items.optJSONObject("logs")?.let { JarvisBus.mergeLogs(it) }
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

    @Volatile private var pushPending = false
    private val throttledPush = Runnable { pushPending = false; push() }

    /**
     * Degisiklikleri biriktirip arka planda gonderir: en gec 5 sn icinde.
     * (Konusma surerken gunluk surekli degistigi icin her satirda istek atilmaz.)
     */
    fun schedulePush() {
        if (!isLoggedIn() || pushPending) return
        pushPending = true
        worker.postDelayed(throttledPush, 5000)
    }
}
