package com.jarvis.android.tools

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.core.app.NotificationCompat
import com.jarvis.android.JarvisApp
import com.jarvis.android.R
import com.jarvis.android.service.WhatsAppAccessibilityService

/**
 * Uygulama/URL acma yardimcisi. Android, arka plandaki uygulamalarin ekrana
 * aktivite acmasini kisitlar. JARVIS onde ise, "Diger uygulamalarin uzerinde
 * goster" izni ya da Erisilebilirlik servisi aciksa dogrudan acilir; degilse
 * kullaniciya dokununca acilacak bir bildirim gosterilir.
 */
object Launcher {
    fun canStartFromBackground(ctx: Context): Boolean =
        JarvisApp.isInForeground || Settings.canDrawOverlays(ctx) || WhatsAppAccessibilityService.isRunning

    /** @return null basarili; aksi halde kullaniciya iletilecek not. */
    fun start(ctx: Context, intent: Intent, label: String): String? {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (!canStartFromBackground(ctx)) {
            notifyTapToOpen(ctx, intent, label)
            return "JARVIS arka planda oldugu icin Android dogrudan acmaya izin vermedi; " +
                "bildirime dokununca acilacak. Kalici cozum: JARVIS ayarlarindan " +
                "'Diger uygulamalarin uzerinde goster' iznini ac."
        }
        return try {
            ctx.startActivity(intent)
            null
        } catch (e: ActivityNotFoundException) {
            "Bu islemi acabilecek bir uygulama bulunamadi."
        } catch (e: Exception) {
            "Acilamadi: ${e.message}"
        }
    }

    fun openUrl(ctx: Context, url: String, pkg: String? = null): String? {
        val i = Intent(Intent.ACTION_VIEW, Uri.parse(url))
        if (pkg != null && isInstalled(ctx, pkg)) i.setPackage(pkg)
        return start(ctx, i, url)
    }

    fun isInstalled(ctx: Context, pkg: String): Boolean = try {
        ctx.packageManager.getPackageInfo(pkg, 0); true
    } catch (_: Exception) { false }

    private fun notifyTapToOpen(ctx: Context, intent: Intent, label: String) {
        val pi = PendingIntent.getActivity(
            ctx, (System.currentTimeMillis() % 100000).toInt(), intent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val n = NotificationCompat.Builder(ctx, JarvisApp.CH_ALERTS)
            .setSmallIcon(R.drawable.ic_stat_jarvis)
            .setContentTitle("JARVIS: açmak için dokun")
            .setContentText(label.take(120))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()
        ctx.getSystemService(NotificationManager::class.java)
            .notify((System.currentTimeMillis() % 100000).toInt(), n)
    }
}
