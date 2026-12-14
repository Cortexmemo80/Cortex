package com.jarvis.android.tools

import android.content.Context
import com.jarvis.android.core.MemoryManager
import org.json.JSONObject

/**
 * main.py → JarvisLive._execute_tool karsiligi. Arac adlari, parametreleri ve
 * dondurulen metinler masaustu surumle aynidir.
 */
class ToolExecutor(
    private val ctx: Context,
    private val webcam: (start: Boolean) -> String,
) {
    private fun JSONObject.s(k: String, d: String = ""): String =
        if (has(k) && !isNull(k)) optString(k, d) else d
    private fun JSONObject.b(k: String, d: Boolean = false): Boolean =
        if (has(k) && !isNull(k)) when (val v = opt(k)) { is Boolean -> v; is String -> v.equals("true", true); is Number -> v.toInt() != 0; else -> d } else d
    private fun JSONObject.i(k: String, d: Int): Int =
        if (has(k) && !isNull(k)) (opt(k) as? Number)?.toInt() ?: optString(k).toDoubleOrNull()?.toInt() ?: d else d

    fun execute(name: String, a: JSONObject): String = try {
        when (name) {
            "save_memory" -> {
                val cat = a.s("category").trim().ifEmpty { "notes" }
                val key = a.s("key").trim(); val v = a.s("value").trim()
                if (key.isEmpty() || v.isEmpty())
                    "Hafizaya yazilamadi: key ve value dolu olmali. Ornek: category='identity', key='name', value='Alp'"
                else {
                    MemoryManager.update(JSONObject().put(cat, JSONObject().put(key, JSONObject().put("value", v))))
                    "Hafizaya kaydedildi: $cat/$key = $v"
                }
            }
            "delete_memory" -> MemoryManager.delete(a.s("category"), a.s("key"), a.s("match_text"))
            "open_app" -> AppOpener.open(ctx, a.s("app_name"))
            "sys_info" -> SysInfo.run(ctx, a.s("query", "all"))
            "get_weather" -> Weather.summary(a.s("location").ifEmpty { null })
            "get_calendar_events" -> Organizer.getEvents(ctx, a.s("query", "today"), a.i("limit", 6))
            "add_calendar_event" -> Organizer.addEvent(ctx, a.s("title"), a.s("start_iso"), a.s("end_iso"), a.s("notes"),
                a.s("location"), a.s("calendar_name"), a.b("all_day"))
            "delete_calendar_event", "remove_calendar_event" -> Organizer.deleteEvent(ctx, a.s("title"), a.s("start_iso"),
                a.s("calendar_name"), a.b("delete_all_matches"))
            "get_reminders" -> Organizer.getReminders(ctx, a.s("query", "upcoming"), a.i("limit", 8), a.s("list_name"))
            "add_reminder" -> Organizer.addReminder(ctx, a.s("title"), a.s("due_iso"), a.s("notes"), a.s("list_name"),
                a.s("priority"), a.b("all_day"))
            "browser_control" -> Browser.control(ctx, a.s("action"), a.s("url").ifEmpty { null }, a.s("query").ifEmpty { null })
            "shell_run" -> Shell.run(a.s("command"))
            "toggle_webcam" -> webcam(a.s("action", "start").trim().lowercase() == "start")
            "play_media" -> Media.play(ctx, a.s("query"), a.s("provider", "auto"), a.b("autoplay", true))
            "control_media" -> Media.control(ctx, a.s("action", "pause"))
            "get_youtube_channel_report" -> YouTubeStats.report(a.s("query", "overview"), a.s("handle"), a.i("video_limit", 6))
            "analyze_screen" -> ScreenVision.analyze(a.s("query", "Ekranda ne var?"), a.s("target", "active_window"))
            "send_whatsapp_message" -> WhatsApp.send(ctx, a.s("message"), a.s("phone_number"), a.s("recipient_name"),
                a.b("send_now"), a.s("app_target", "auto"))
            "send_social_message" -> Social.send(ctx, a.s("platform"), a.s("recipient"), a.s("message"), a.s("subject"), a.b("send_now"))
            "save_social_contact" -> Social.saveContact(a.s("platform"), a.s("display_name"), a.s("handle"))
            "save_whatsapp_contact" -> WhatsApp.saveContact(a.s("display_name"), a.s("phone_number"), a.s("aliases"))
            else -> "Bilinmeyen araç: $name"
        }.ifBlank { "Tamam." }
    } catch (e: Exception) {
        "Hata: ${e.message ?: e.javaClass.simpleName}"
    }

    companion object {
        private val ERROR_MARKERS = listOf(
            "hata", "error", "alinamadi", "alınamadı", "bulunamadi", "bulunamadı", "acilamadi", "açılamadı",
            "tamamlanamadi", "tamamlanamadı", "gecersiz", "geçersiz", "izin gerekiyor", "izin gerekli",
            "baglanti", "bağlantı", "gerekli.",
        )

        fun looksLikeError(result: String): Boolean {
            val t = result.trim().lowercase()
            return t.isNotEmpty() && ERROR_MARKERS.any { it in t }
        }

        fun shouldPlaySuccess(name: String, a: JSONObject, result: String): Boolean {
            if (name in setOf("open_app", "add_calendar_event", "add_reminder", "delete_calendar_event", "remove_calendar_event")) return true
            if ((name == "send_whatsapp_message" || name == "send_social_message") && a.optBoolean("send_now")) {
                val t = result.lowercase(); return "gönderildi" in t || "gonderildi" in t
            }
            return false
        }
    }
}
