package com.jarvis.android.tools

import com.jarvis.android.core.AppConfig
import org.json.JSONObject

/** actions/weather.py karsiligi — wttr.in, konum verilmezse IP'den otomatik. */
object Weather {
    @Volatile var detectedCity: String = ""
        private set

    fun configuredLocation(): String = AppConfig.get("weather_location").trim()
    fun currentLocationLabel(): String = configuredLocation().ifEmpty { detectedCity.ifEmpty { "Konum araniyor" } }

    private fun extractCity(p: JSONObject): String = try {
        val area = p.optJSONArray("nearest_area")?.optJSONObject(0)
        val name = area?.optJSONArray("areaName")?.optJSONObject(0)?.optString("value")?.trim() ?: ""
        val region = area?.optJSONArray("region")?.optJSONObject(0)?.optString("value")?.trim() ?: ""
        region.ifEmpty { name }
    } catch (_: Exception) { "" }

    fun summary(location: String?): String {
        val explicit = (location ?: "").trim()
        val target = explicit.ifEmpty { configuredLocation() }
        val url = if (target.isNotEmpty()) "https://wttr.in/" + java.net.URLEncoder.encode(target, "UTF-8").replace("+", "%20")
                  else "https://wttr.in"
        val payload = try {
            val r = Http.get(url, mapOf("format" to "j1"), mapOf("User-Agent" to "JARVIS Android"))
            if (!r.ok) throw RuntimeException("HTTP ${r.code}")
            JSONObject(r.body)
        } catch (_: Exception) {
            val known = target.ifEmpty { detectedCity }
            return if (known.isNotEmpty()) "$known icin hava durumu bilgisi su anda alinamadi."
                   else "Hava durumu bilgisi şu anda alınamadı."
        }
        val detected = extractCity(payload)
        if (target.isEmpty() && detected.isNotEmpty()) detectedCity = detected
        val city = target.ifEmpty { detected }

        val cur = payload.optJSONArray("current_condition")?.optJSONObject(0) ?: JSONObject()
        val temp = cur.optString("temp_C")
        val feels = cur.optString("FeelsLikeC")
        val desc = cur.optJSONArray("weatherDesc")?.optJSONObject(0)?.optString("value") ?: ""
        val hum = cur.optString("humidity")
        val parts = mutableListOf<String>()
        if (temp.isNotEmpty()) parts.add("$temp derece")
        if (desc.isNotEmpty()) parts.add(desc.lowercase())
        if (feels.isNotEmpty() && feels != temp) parts.add("hissedilen $feels derece")
        if (hum.isNotEmpty()) parts.add("nem yüzde $hum")
        if (parts.isEmpty()) return "Hava durumu bilgisi şu anda alınamadı."
        return "${city.ifEmpty { "Bulunduğun konum" }} için hava durumu: " + parts.joinToString(", ") + "."
    }
}
