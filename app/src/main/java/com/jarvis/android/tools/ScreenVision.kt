package com.jarvis.android.tools

import android.graphics.Bitmap
import android.util.Base64
import com.jarvis.android.core.AppConfig
import com.jarvis.android.service.ScreenCapture
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/** actions/screen_vision.py karsiligi — MediaProjection ile ekran goruntusu + Gemini vision. */
object ScreenVision {
    private val MODELS = listOf("gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash")
    private const val MAX_DIM = 1800

    private fun prompt(query: String, label: String) =
        "Sen Android telefon uzerinde JARVIS icin ekran analizi yapan bir goruntu yorumlayicisisin.\n" +
        "Asagidaki ekran goruntusu telefonun su anki ekranina ait.\n" +
        "Ekran baglami: $label\n\n" +
        "Gorevlerin:\n" +
        "1. Ekrandaki uygulamanin/sayfanin genel amacini 1-2 cumlede acikla.\n" +
        "2. Gorunen onemli metinleri, hata mesajlarini, butonlari, basliklari ve durum etiketlerini oku.\n" +
        "3. Kullanici sorusunu bu goruntuye gore dogrudan cevapla.\n" +
        "4. Eger bir hata, uyari veya dikkat edilmesi gereken bir sey varsa bunu ayri ve net belirt.\n" +
        "5. Uydurma yapma. Emin olmadigin kisimlarda bunu soyle.\n" +
        "6. JARVIS'in kendi arayuzu (koyu ekran, turkuaz orb) gorunuyorsa onu analiz etme, kullaniciya belirt.\n\n" +
        "Kullanici sorusu: $query\n\nYaniti Turkce ver. Gereksiz uzun olma, ama okunabilir detay ver."

    private fun looksBlank(bmp: Bitmap): Boolean {
        val step = maxOf(1, minOf(bmp.width, bmp.height) / 24)
        var min = 255; var max = 0
        var y = 0
        while (y < bmp.height) {
            var x = 0
            while (x < bmp.width) {
                val p = bmp.getPixel(x, y)
                val l = ((p shr 16 and 0xff) + (p shr 8 and 0xff) + (p and 0xff)) / 3
                if (l < min) min = l; if (l > max) max = l
                x += step
            }
            y += step
        }
        return max - min < 6
    }

    fun analyze(queryIn: String?, @Suppress("UNUSED_PARAMETER") target: String?): String {
        val query = (queryIn ?: "").trim().ifEmpty { "Ekranda ne var?" }
        if (!ScreenCapture.isActive) {
            ScreenShareRequest.request()
            return "Ekran analizi icin ekran paylasimi gerekiyor; telefonda izin penceresi acildi " +
                "(JARVIS arka plandaysa bildirime dokun). Onayladiktan sonra bakmami istedigin ekrana gec ve tekrar sor."
        }
        val (bmp0, appLabel) = ScreenCapture.grab() ?: return "Ekran goruntusu henuz alinamadi. Bir saniye sonra tekrar sor; olmazsa Ayarlar > Izinler > Ekran paylasimi ile yeniden baslat."
        var bmp = bmp0
        if (looksBlank(bmp)) return "Ekran goruntusu siyah veya bos gorunuyor. Bazi uygulamalar (banka, DRM korumali video) ekran yakalamayi engeller."
        val big = maxOf(bmp.width, bmp.height)
        if (big > MAX_DIM) {
            val s = MAX_DIM.toFloat() / big
            bmp = Bitmap.createScaledBitmap(bmp, (bmp.width * s).toInt(), (bmp.height * s).toInt(), true)
        }
        val bos = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.JPEG, 85, bos)
        val b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP)

        val key = AppConfig.get("gemini_api_key").trim()
        if (key.isEmpty()) return "Gemini API anahtari eksik oldugu icin ekran analizi yapilamadi."
        val label = appLabel.ifEmpty { "telefon ekrani" }
        val body = JSONObject()
            .put("contents", JSONArray().put(JSONObject().put("role", "user").put("parts", JSONArray()
                .put(JSONObject().put("text", prompt(query, label)))
                .put(JSONObject().put("inlineData", JSONObject().put("mimeType", "image/jpeg").put("data", b64))))))
            .put("generationConfig", JSONObject().put("temperature", 0.2))
            .toString()

        var lastErr = ""
        for (model in MODELS) {
            for (attempt in 1..3) {
                try {
                    val r = Http.postJson("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent?key=$key", body)
                    if (r.ok) {
                        val parts = JSONObject(r.body).optJSONArray("candidates")?.optJSONObject(0)
                            ?.optJSONObject("content")?.optJSONArray("parts")
                        val text = (0 until (parts?.length() ?: 0)).joinToString("\n") { parts!!.optJSONObject(it)?.optString("text") ?: "" }.trim()
                        if (text.isNotEmpty()) return if (appLabel.isNotEmpty()) "[Ekrandaki uygulama: $appLabel]\n$text" else text
                        lastErr = "Gemini gecerli bir ekran analizi metni dondurmedi."
                        break
                    }
                    lastErr = "HTTP ${r.code}: ${r.body.take(200)}"
                    val low = r.body.lowercase()
                    if (r.code == 429 || "quota" in low) return "Ekran goruntusu alindi ama analiz tamamlanamadi: Gemini vision istegi kota veya hiz limitine takildi. Biraz bekleyip tekrar dene."
                    if (r.code in setOf(500, 502, 503, 504)) { Thread.sleep(900L * attempt); continue }
                    break // 400/404 → sonraki model
                } catch (e: Exception) {
                    lastErr = e.message ?: e.javaClass.simpleName
                    Thread.sleep(900L * attempt)
                }
            }
        }
        return "Ekran goruntusu alindi ama analiz tamamlanamadi: Gemini vision istegi basarisiz oldu: $lastErr"
    }
}
