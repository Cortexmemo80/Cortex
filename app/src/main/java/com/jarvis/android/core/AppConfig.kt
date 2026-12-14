package com.jarvis.android.core

import android.content.Context
import android.content.SharedPreferences

/**
 * app_config.py karsiligi. Anahtarlar telefonda, uygulamanin ozel
 * SharedPreferences dosyasinda saklanir (baska uygulamalar okuyamaz).
 */
object AppConfig {
    private const val PREFS = "jarvis_config"

    val DEFAULTS: Map<String, Any> = mapOf(
        "gemini_api_key" to "",
        "voice" to "Charon",
        "youtube_api_key" to "",
        "youtube_channel_handle" to "",
        // "auto"   → takvim izni varsa telefonun takvimi, yoksa JARVIS yerel takvimi
        // "device" → her zaman telefon takvimi (izin gerekir)
        // "local"  → her zaman JARVIS yerel takvimi
        "calendar_backend" to "auto",
        // Hava durumu konumu. Bos birakilirsa bulundugun sehir otomatik bulunur.
        "weather_location" to "",
        // Kamera: "front" (on, ayna) | "back"
        "camera_facing" to "front",
    )

    val VOICES = listOf("Charon", "Puck", "Kore", "Fenrir", "Aoede", "Leda", "Orus", "Zephyr")

    private lateinit var prefs: SharedPreferences

    fun init(context: Context) {
        if (!::prefs.isInitialized) {
            prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            // Gomulu anahtarli surum ilk kez acildiginda eski (gecersiz olabilecek)
            // kayitli anahtari birak, gomulu anahtar devreye girsin. Sonradan
            // Ayarlar'dan girilen anahtar yine onceliklidir.
            val embedded = com.jarvis.android.BuildConfig.EMBEDDED_GEMINI_KEY
            if (embedded.isNotBlank() && prefs.getString("embedded_key_applied", "") != embedded) {
                prefs.edit().remove("gemini_api_key").putString("embedded_key_applied", embedded).apply()
            }
        }
    }

    fun get(key: String): String {
        val v = prefs.getString(key, null) ?: (DEFAULTS[key]?.toString() ?: "")
        // Ayarlarda anahtar yoksa uygulamaya gomulu anahtari kullan
        if (key == "gemini_api_key" && v.isBlank()) return com.jarvis.android.BuildConfig.EMBEDDED_GEMINI_KEY
        return v
    }

    fun set(updates: Map<String, String?>) {
        val e = prefs.edit()
        for ((k, v) in updates) if (v != null) e.putString(k, v)
        e.apply()
    }

    fun hasGeminiKey(): Boolean = get("gemini_api_key").isNotBlank()
}
