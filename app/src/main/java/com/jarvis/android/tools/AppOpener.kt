package com.jarvis.android.tools

import android.content.Context
import android.content.Intent
import android.provider.AlarmClock
import android.provider.MediaStore
import android.provider.Settings
import com.jarvis.android.core.TextNorm

/** actions/open_app.py karsiligi: yuklu uygulamalari isimle bulup acar. */
object AppOpener {
    // Sik soylenen ama etiketi telefona gore degisen sistem uygulamalari
    private val SYSTEM_INTENTS: Map<String, () -> Intent> = mapOf(
        "ayarlar" to { Intent(Settings.ACTION_SETTINGS) },
        "settings" to { Intent(Settings.ACTION_SETTINGS) },
        "kamera" to { Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA) },
        "camera" to { Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA) },
        "alarm" to { Intent(AlarmClock.ACTION_SHOW_ALARMS) },
        "saat" to { Intent(AlarmClock.ACTION_SHOW_ALARMS) },
        "wifi" to { Intent(Settings.ACTION_WIFI_SETTINGS) },
        "wi-fi" to { Intent(Settings.ACTION_WIFI_SETTINGS) },
        "bluetooth" to { Intent(Settings.ACTION_BLUETOOTH_SETTINGS) },
        "telefon" to { Intent(Intent.ACTION_DIAL) },
        "arama" to { Intent(Intent.ACTION_DIAL) },
        "rehber" to { Intent(Intent.ACTION_VIEW, android.provider.ContactsContract.Contacts.CONTENT_URI) },
        "kisiler" to { Intent(Intent.ACTION_VIEW, android.provider.ContactsContract.Contacts.CONTENT_URI) },
        "mesajlar" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MESSAGING) },
        "sms" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MESSAGING) },
        "galeri" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_GALLERY) },
        "fotograflar" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_GALLERY) },
        "takvim" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_CALENDAR) },
        "hesap makinesi" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_CALCULATOR) },
        "e-posta" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_EMAIL) },
        "eposta" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_EMAIL) },
        "harita" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MAPS) },
        "haritalar" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MAPS) },
        "tarayici" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_BROWSER) },
        "browser" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_BROWSER) },
        "muzik" to { Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MUSIC) },
    )

    // macOS/Windows uygulama adlarini Android karsiligina esler
    private val ALIASES = mapOf(
        "safari" to "chrome", "google chrome" to "chrome", "finder" to "dosyalar", "files" to "dosyalar",
        "terminal" to "termux", "apple music" to "music", "itunes" to "music", "mail" to "gmail",
        "outlook" to "outlook", "notlar" to "keep", "notes" to "keep", "youtube muzik" to "youtube music",
    )

    fun open(ctx: Context, appNameIn: String?): String {
        val appName = (appNameIn ?: "").trim()
        if (appName.isEmpty()) return "Uygulama adi belirtilmedi."
        var needle = TextNorm.normalize(appName)
        ALIASES[needle]?.let { needle = it }

        val pm = ctx.packageManager
        val apps = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
        var best: Pair<String, String>? = null
        var bestScore = 0
        for (ri in apps) {
            val label = ri.loadLabel(pm).toString()
            val pkg = ri.activityInfo.packageName
            val score = maxOf(score(needle, label), score(needle, pkg.substringAfterLast('.')) - 40)
            if (score > bestScore) { bestScore = score; best = label to pkg }
        }

        // Sistem karsiligi kesin eslesmeden daha guvenilir degilse onu dene
        if (bestScore < 220) {
            SYSTEM_INTENTS[needle]?.let { factory ->
                return Launcher.start(ctx, factory(), appName) ?: "$appName açıldı."
            }
        }

        val found = best
        if (found == null || bestScore < 120) {
            // Yuklu degilse Play Store'da ara
            val note = Launcher.openUrl(ctx, "market://search?q=" + java.net.URLEncoder.encode(appName, "UTF-8"))
            return "'$appName' adinda yuklu bir uygulama bulamadim; Play Store'da arama acildi." + (note?.let { " $it" } ?: "")
        }
        val intent = pm.getLaunchIntentForPackage(found.second) ?: return "${found.first} acilamadi."
        return Launcher.start(ctx, intent, found.first) ?: "${found.first} açıldı."
    }

    private fun score(needle: String, candidate: String): Int {
        val c = TextNorm.normalize(candidate)
        if (c.isEmpty() || needle.isEmpty()) return 0
        if (c == needle) return 300
        if (c.startsWith(needle) || needle.startsWith(c)) return 220
        if (needle in c) return 160
        val parts = needle.split(" ")
        if (parts.all { it in c }) return 120
        return 0
    }
}
