package com.jarvis.android.tools

import android.app.SearchManager
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.SystemClock
import android.provider.MediaStore
import android.view.KeyEvent

/** actions/media.py karsiligi. */
object Media {
    const val SPOTIFY = "com.spotify.music"
    const val YT_MUSIC = "com.google.android.apps.youtube.music"
    const val APPLE_MUSIC = "com.apple.android.music"

    /** "Ara ve cal" — Spotify, YouTube Music, Apple Music bu standart niyeti destekler. */
    private fun playFromSearch(ctx: Context, pkg: String, query: String): String? {
        val i = Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH)
            .putExtra(SearchManager.QUERY, query)
            .putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*")
            .setPackage(pkg)
        if (i.resolveActivity(ctx.packageManager) == null) return "unsupported"
        return Launcher.start(ctx, i, query)
    }

    private fun spotify(ctx: Context, query: String, autoplay: Boolean): String {
        if (!Launcher.isInstalled(ctx, SPOTIFY)) return "Spotify yuklu gorunmuyor."
        if (autoplay) {
            val r = playFromSearch(ctx, SPOTIFY, query)
            if (r == null) return "Spotify'da oynatiliyor: $query"
            if (r != "unsupported") return r
        }
        val note = Launcher.openUrl(ctx, "spotify:search:" + java.net.URLEncoder.encode(query, "UTF-8").replace("+", "%20"), SPOTIFY)
        return note ?: "Spotify icinde '$query' aramasi acildi."
    }

    private fun simpleProvider(ctx: Context, pkg: String, name: String, query: String, fallbackUrl: String): String {
        if (!Launcher.isInstalled(ctx, pkg)) return "$name yuklu gorunmuyor."
        val r = playFromSearch(ctx, pkg, query)
        if (r == null) return "$name'de oynatiliyor: $query"
        if (r != "unsupported") return r
        return Launcher.openUrl(ctx, fallbackUrl, pkg) ?: "$name icinde '$query' aramasi acildi."
    }

    fun play(ctx: Context, queryIn: String?, providerIn: String?, autoplay: Boolean): String {
        val query = (queryIn ?: "").trim()
        if (query.isEmpty()) return "Calinacak sarki veya video belirtilmedi."
        val enc = java.net.URLEncoder.encode(query, "UTF-8")
        return when ((providerIn ?: "auto").trim().lowercase()) {
            "spotify" -> spotify(ctx, query, autoplay)
            "youtube" -> Browser.playYoutube(ctx, query)
            "youtube_music", "ytmusic" -> simpleProvider(ctx, YT_MUSIC, "YouTube Music", query, "https://music.youtube.com/search?q=$enc")
            "apple_music", "music" -> {
                if (Launcher.isInstalled(ctx, APPLE_MUSIC))
                    simpleProvider(ctx, APPLE_MUSIC, "Apple Music", query, "https://music.apple.com/search?term=$enc")
                else if (Launcher.isInstalled(ctx, SPOTIFY))
                    spotify(ctx, query, autoplay) + " (Apple Music yuklu olmadigi icin Spotify kullanildi.)"
                else Browser.playYoutube(ctx, query) + " (Apple Music yuklu olmadigi icin YouTube kullanildi.)"
            }
            else -> when {
                Launcher.isInstalled(ctx, SPOTIFY) -> spotify(ctx, query, autoplay)
                else -> Browser.playYoutube(ctx, query)
            }
        }
    }

    /** Calan medyayi kontrol eder — hangi uygulama caliyorsa medya tusu ona gider. */
    fun control(ctx: Context, actionIn: String?): String {
        val action = (actionIn ?: "pause").trim().lowercase()
        val am = ctx.getSystemService(AudioManager::class.java)
        val (code, label) = when (action) {
            "pause", "durdur", "duraklat" -> KeyEvent.KEYCODE_MEDIA_PAUSE to "duraklatildi"
            "resume", "play", "devam" -> KeyEvent.KEYCODE_MEDIA_PLAY to "devam ettiriliyor"
            "stop" -> KeyEvent.KEYCODE_MEDIA_STOP to "durduruldu"
            "next", "sonraki" -> KeyEvent.KEYCODE_MEDIA_NEXT to "sonraki parcaya gecildi"
            "previous", "prev", "onceki" -> KeyEvent.KEYCODE_MEDIA_PREVIOUS to "onceki parcaya gecildi"
            "toggle", "play_pause" -> KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE to "oynat/duraklat gonderildi"
            else -> return "Bilinmeyen medya komutu: $action. pause/resume/stop/next/previous kullan."
        }
        val wasActive = am.isMusicActive
        if ((code == KeyEvent.KEYCODE_MEDIA_PAUSE || code == KeyEvent.KEYCODE_MEDIA_STOP) && !wasActive) {
            return "Su anda calan bir medya gorunmuyor."
        }
        val t = SystemClock.uptimeMillis()
        am.dispatchMediaKeyEvent(KeyEvent(t, t, KeyEvent.ACTION_DOWN, code, 0))
        am.dispatchMediaKeyEvent(KeyEvent(t, t, KeyEvent.ACTION_UP, code, 0))
        return "Medya $label."
    }
}
