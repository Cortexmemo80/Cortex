package com.jarvis.android.tools

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import com.jarvis.android.JarvisApp
import com.jarvis.android.R
import com.jarvis.android.core.JarvisBus
import com.jarvis.android.ui.MainActivity

/** Ekran paylasimi izni ister: JARVIS ondeyse dogrudan, degilse bildirimle. */
object ScreenShareRequest {
    private const val NOTIF_ID = 4711
    lateinit var appCtx: Context

    fun request() {
        JarvisBus.emit("need_screen_share")
        if (JarvisApp.isInForeground || !::appCtx.isInitialized) return
        val ctx = appCtx
        val pi = PendingIntent.getActivity(ctx, NOTIF_ID,
            Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(MainActivity.EXTRA_REQUEST_SCREEN, true),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(ctx, JarvisApp.CH_ALERTS)
            .setSmallIcon(R.drawable.ic_stat_jarvis)
            .setContentTitle("JARVIS: ekran paylaşımı gerekli")
            .setContentText("Ekranı analiz edebilmem için dokun ve izin ver.")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()
        ctx.getSystemService(NotificationManager::class.java).notify(NOTIF_ID, n)
    }
}
