package com.jarvis.android

import android.app.Activity
import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Bundle
import com.jarvis.android.core.AppConfig
import com.jarvis.android.core.MemoryManager

class JarvisApp : Application() {
    companion object {
        const val CH_SERVICE = "jarvis_service"
        const val CH_REMINDERS = "jarvis_reminders"
        const val CH_ALERTS = "jarvis_alerts"
        const val VERSION = "3.2"
        const val BUILD = "2026.12.14-android"
        const val STAMP = "v$VERSION build $BUILD"

        /** JARVIS ekrani su an gorunur mu (arka plandan aktivite acma kisiti icin). */
        @Volatile var isInForeground = false
            private set
    }

    private var started = 0

    override fun onCreate() {
        super.onCreate()
        AppConfig.init(this)
        MemoryManager.init(this)
        com.jarvis.android.core.JarvisBus.initLogs(this)
        com.jarvis.android.core.Account.init()
        com.jarvis.android.tools.ScreenShareRequest.appCtx = this
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH_SERVICE, "JARVIS çalışıyor", NotificationManager.IMPORTANCE_LOW))
        nm.createNotificationChannel(NotificationChannel(CH_REMINDERS, "Anımsatıcılar", NotificationManager.IMPORTANCE_HIGH))
        nm.createNotificationChannel(NotificationChannel(CH_ALERTS, "JARVIS uyarıları", NotificationManager.IMPORTANCE_HIGH))

        registerActivityLifecycleCallbacks(object : ActivityLifecycleCallbacks {
            override fun onActivityStarted(a: Activity) { started++; isInForeground = started > 0 }
            override fun onActivityStopped(a: Activity) { started--; isInForeground = started > 0 }
            override fun onActivityCreated(a: Activity, b: Bundle?) {}
            override fun onActivityResumed(a: Activity) {}
            override fun onActivityPaused(a: Activity) {}
            override fun onActivitySaveInstanceState(a: Activity, b: Bundle) {}
            override fun onActivityDestroyed(a: Activity) {}
        })
    }
}
