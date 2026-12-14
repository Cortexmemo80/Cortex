package com.jarvis.android.tools

import android.content.Context
import java.net.URLEncoder

/** actions/browser.py karsiligi. */
object Browser {
    private const val UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
    const val YOUTUBE_PKG = "com.google.android.youtube"

    fun findFirstYoutubeVideo(query: String): String? {
        val r = Http.get("https://www.youtube.com/results", mapOf("search_query" to query),
            mapOf("User-Agent" to UA, "Accept-Language" to "tr-TR,tr;q=0.9,en;q=0.8"))
        if (!r.ok) throw RuntimeException("HTTP ${r.code}")
        Regex("\"videoId\":\"([A-Za-z0-9_-]{11})\"").find(r.body)?.let { return it.groupValues[1] }
        Regex("/watch\\?v=([A-Za-z0-9_-]{11})").find(r.body)?.let { return it.groupValues[1] }
        return null
    }

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")

    fun playYoutube(ctx: Context, query: String): String {
        val videoId = try { findFirstYoutubeVideo(query) } catch (e: Exception) {
            val note = Launcher.openUrl(ctx, "https://www.youtube.com/results?search_query=${enc(query)}", YOUTUBE_PKG)
            return "YouTube ilk sonucu alinamadi (${e.message}). Arama sonuclari acildi: $query" + (note?.let { " $it" } ?: "")
        }
        if (videoId == null) {
            val note = Launcher.openUrl(ctx, "https://www.youtube.com/results?search_query=${enc(query)}", YOUTUBE_PKG)
            return "YouTube'da dogrudan video bulunamadi. Arama sonuclari acildi: $query" + (note?.let { " $it" } ?: "")
        }
        val note = Launcher.openUrl(ctx, "https://www.youtube.com/watch?v=$videoId&autoplay=1", YOUTUBE_PKG)
        return note ?: "YouTube'da oynatiliyor: $query"
    }

    fun control(ctx: Context, action: String?, urlIn: String?, query: String?): String {
        when (action) {
            "open_url" -> {
                var url = urlIn?.trim().orEmpty()
                if (url.isEmpty()) return "URL belirtilmedi."
                if (!url.startsWith("http://") && !url.startsWith("https://")) url = "https://$url"
                return Launcher.openUrl(ctx, url) ?: "Acildi: $url"
            }
            "search" -> {
                if (query.isNullOrBlank()) return "Arama sorgusu belirtilmedi."
                return Launcher.openUrl(ctx, "https://www.google.com/search?q=${enc(query)}")
                    ?: "'$query' icin arama acildi."
            }
            "play_youtube", "youtube_play", "play_music" -> {
                if (query.isNullOrBlank()) return "YouTube icin arama sorgusu belirtilmedi."
                return playYoutube(ctx, query)
            }
        }
        return "Bilinmeyen eylem: $action"
    }
}
