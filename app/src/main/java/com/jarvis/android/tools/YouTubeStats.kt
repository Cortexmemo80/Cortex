package com.jarvis.android.tools

import android.net.Uri
import com.jarvis.android.core.AppConfig
import org.json.JSONObject
import java.time.Duration
import java.time.Instant
import java.util.Locale

/** actions/youtube_stats.py karsiligi (YouTube Data API v3). */
object YouTubeStats {
    private const val API = "https://www.googleapis.com/youtube/v3"
    private val CHANNEL_ID = Regex("^UC[a-zA-Z0-9_-]{22}$")
    private val ISO_DUR = Regex("PT(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?")

    private fun fmt(v: Long) = String.format(Locale.US, "%,d", v).replace(",", ".")

    private fun durSec(raw: String): Int {
        val m = ISO_DUR.find(raw) ?: return 0
        return (m.groupValues[1].toIntOrNull() ?: 0) * 3600 + (m.groupValues[2].toIntOrNull() ?: 0) * 60 + (m.groupValues[3].toIntOrNull() ?: 0)
    }

    private fun fmtDur(raw: String): String {
        val t = durSec(raw); if (t <= 0) return ""
        val h = t / 3600; val m = (t % 3600) / 60; val s = t % 60
        return when { h > 0 -> "${h}s ${m}dk"; m > 0 -> "${m}dk ${"%02d".format(s)}sn"; else -> "${s}sn" }
    }

    private fun parseInstant(raw: String): Instant? = try { Instant.parse(raw) } catch (_: Exception) { null }

    private fun daysAgo(raw: String): String {
        val p = parseInstant(raw) ?: return ""
        val d = maxOf(0, Duration.between(p, Instant.now()).toDays())
        return when (d) { 0L -> "bugün"; 1L -> "dün"; else -> "$d gün önce" }
    }

    private fun normalizeRef(raw: String): Pair<String, String>? {
        val v = raw.trim().ifEmpty { AppConfig.get("youtube_channel_handle").trim() }
        if (v.isEmpty()) return null
        if (v.startsWith("@")) return "forHandle" to v
        if (CHANNEL_ID.matches(v)) return "id" to v
        if (v.startsWith("http://") || v.startsWith("https://")) {
            val u = Uri.parse(v)
            if (u.host?.lowercase() in setOf("youtube.com", "www.youtube.com", "m.youtube.com")) {
                val path = (u.path ?: "").trim('/')
                if (path.startsWith("@")) return "forHandle" to path
                if (path.startsWith("channel/")) return "id" to path.substringAfter("/")
            }
        }
        return "forHandle" to "@$v"
    }

    private fun api(endpoint: String, params: Map<String, String>, key: String): JSONObject {
        val r = Http.get("$API/$endpoint", params + ("key" to key), mapOf("User-Agent" to "JARVIS Android"))
        if (r.ok) return JSONObject(r.body)
        val err = try { JSONObject(r.body).optJSONObject("error") } catch (_: Exception) { null }
        val reason = err?.optJSONArray("errors")?.optJSONObject(0)?.optString("reason") ?: ""
        when {
            reason == "keyInvalid" -> throw RuntimeException("YouTube API anahtari gecersiz gorunuyor.")
            reason == "quotaExceeded" -> throw RuntimeException("YouTube API kotasi su anda dolu gorunuyor.")
            reason in setOf("accessNotConfigured", "forbidden") -> throw RuntimeException("YouTube Data API bu anahtar icin aktif degil veya erisim engelli.")
            r.code == 404 -> throw RuntimeException("YouTube verisi bulunamadi.")
        }
        throw RuntimeException(err?.optString("message")?.ifEmpty { null } ?: "YouTube API hatasi (${r.code}).")
    }

    private data class Video(val id: String, var title: String, var published: String,
                             var views: Long = 0, var likes: Long = 0, var comments: Long = 0, var duration: String = "")

    fun report(query: String?, handle: String?, videoLimit: Int): String {
        val key = AppConfig.get("youtube_api_key").trim()
        if (key.isEmpty()) return "YouTube istatistikleri icin once YouTube API Key gerekli. Ayarlar icinden YouTube API anahtarini gir."
        return try {
            val (filter, ref) = normalizeRef(handle ?: "")
                ?: throw RuntimeException("YouTube kanal handle'i ayarlanmamis. Ayarlardan @handle gir.")
            val items = api("channels", mapOf("part" to "snippet,statistics,contentDetails", filter to ref, "maxResults" to "1"), key)
                .optJSONArray("items")
            if (items == null || items.length() == 0)
                throw RuntimeException("YouTube kanalini bulamadim. Ayarlardaki kanal handle alanina '$ref' benzeri bir deger gir.")
            val ch = items.getJSONObject(0)
            val sn = ch.optJSONObject("snippet") ?: JSONObject()
            val st = ch.optJSONObject("statistics") ?: JSONObject()
            val uploads = ch.optJSONObject("contentDetails")?.optJSONObject("relatedPlaylists")?.optString("uploads") ?: ""
            val title = sn.optString("title", "YouTube kanalin")
            val custom = sn.optString("customUrl").trim()
            val display = if (custom.startsWith("@")) custom else ref

            val videos = mutableListOf<Video>()
            if (uploads.isNotEmpty()) {
                val pl = api("playlistItems", mapOf("part" to "snippet,contentDetails", "playlistId" to uploads,
                    "maxResults" to videoLimit.coerceIn(1, 10).toString()), key).optJSONArray("items")
                if (pl != null) for (i in 0 until pl.length()) {
                    val it = pl.getJSONObject(i)
                    val s = it.optJSONObject("snippet") ?: JSONObject()
                    val id = it.optJSONObject("contentDetails")?.optString("videoId")?.ifEmpty { null }
                        ?: s.optJSONObject("resourceId")?.optString("videoId") ?: continue
                    videos.add(Video(id, s.optString("title"), s.optString("publishedAt")))
                }
                if (videos.isNotEmpty()) {
                    val vd = api("videos", mapOf("part" to "snippet,statistics,contentDetails",
                        "id" to videos.joinToString(",") { it.id }), key).optJSONArray("items")
                    if (vd != null) for (i in 0 until vd.length()) {
                        val it = vd.getJSONObject(i)
                        val v = videos.firstOrNull { x -> x.id == it.optString("id") } ?: continue
                        val s = it.optJSONObject("snippet") ?: JSONObject()
                        val stt = it.optJSONObject("statistics") ?: JSONObject()
                        v.title = s.optString("title").ifEmpty { v.title }
                        v.published = s.optString("publishedAt").ifEmpty { v.published }
                        v.views = stt.optString("viewCount").toLongOrNull() ?: 0
                        v.likes = stt.optString("likeCount").toLongOrNull() ?: 0
                        v.comments = stt.optString("commentCount").toLongOrNull() ?: 0
                        v.duration = it.optJSONObject("contentDetails")?.optString("duration") ?: ""
                    }
                }
            }
            val valid = videos.filter { it.title.isNotEmpty() && it.title != "Private video" }
            val parts = mutableListOf(
                "Public YouTube verine gore $title kanalinda ${fmt(st.optString("subscriberCount").toLongOrNull() ?: 0)} abone, " +
                    "${fmt(st.optString("viewCount").toLongOrNull() ?: 0)} toplam goruntulenme ve " +
                    "${fmt(st.optString("videoCount").toLongOrNull() ?: 0)} video var."
            )
            if (display.isNotEmpty()) parts.add("Kanal referansi: $display.")
            if (valid.isNotEmpty()) {
                parts.add("Son ${valid.size} videonun ortalamasi ${fmt(valid.map { it.views }.average().toLong())} izlenme, " +
                    "${fmt(valid.map { it.likes }.average().toLong())} begeni ve ${fmt(valid.map { it.comments }.average().toLong())} yorum.")
                val best = valid.maxBy { it.views }
                val tail = listOf(daysAgo(best.published), fmtDur(best.duration)).filter { it.isNotEmpty() }
                parts.add("En guclu son video '${best.title}' - ${fmt(best.views)} izlenme" +
                    (if (tail.isNotEmpty()) " (${tail.joinToString(", ")})" else "") + ".")
                val dates = valid.mapNotNull { parseInstant(it.published) }
                if (dates.size >= 2) {
                    val gaps = dates.zipWithNext { later, earlier -> maxOf(0.0, Duration.between(earlier, later).seconds / 86400.0) }
                    parts.add(String.format(Locale.US, "Yayin tempon son videolarda ortalama %.1f gunde bir.", gaps.average()))
                }
                if (valid.size >= 4) {
                    val split = maxOf(2, valid.size / 2)
                    val recent = valid.take(split).map { it.views }.average()
                    val older = valid.drop(split).map { it.views }.average()
                    if (older > 0) {
                        val ratio = recent / older
                        parts.add(when {
                            ratio >= 1.18 -> "Son videolar onceki gruba gore daha guclu performans gosteriyor."
                            ratio <= 0.82 -> "Son videolar onceki gruba gore biraz daha yavas gidiyor."
                            else -> "Son videolarin performansi genel olarak dengeli."
                        })
                    }
                }
                val ql = (query ?: "").lowercase()
                if (listOf("detay", "analiz", "rapor", "son video").any { it in ql }) {
                    val lines = valid.take(3).mapIndexed { i, v ->
                        val t = daysAgo(v.published)
                        "${i + 1}. ${v.title} - ${fmt(v.views)} izlenme, ${fmt(v.likes)} begeni, ${fmt(v.comments)} yorum" +
                            (if (t.isNotEmpty()) " ($t)" else "")
                    }
                    parts.add("Son video detayi: " + lines.joinToString(" | ") + ".")
                }
            }
            parts.add("Not: Studio erisimi olmadan izlenme suresi, CTR, gosterim, gelir ve trafik kaynagi verilerini goremem.")
            parts.joinToString(" ")
        } catch (e: Exception) {
            "YouTube istatistikleri alinamadi: ${e.message}"
        }
    }
}
