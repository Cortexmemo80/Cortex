package com.jarvis.android.service

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import com.jarvis.android.JarvisApp
import com.jarvis.android.R
import com.jarvis.android.tools.Organizer
import com.jarvis.android.ui.MainActivity

/** Animsatici zamani gelince bildirim gosterir; "Tamamlandi" eylemi kaydi kapatir. */
class ReminderReceiver : BroadcastReceiver() {
    companion object {
        const val EXTRA_ID = "reminder_id"
        const val ACTION_DONE = "com.jarvis.android.REMINDER_DONE"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra(EXTRA_ID) ?: return
        val nm = context.getSystemService(NotificationManager::class.java)
        if (intent.action == ACTION_DONE) {
            Organizer.markCompleted(context, id)
            nm.cancel(id.hashCode())
            return
        }
        val r = Organizer.findReminder(context, id) ?: return
        if (r.completed) return
        val open = PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE)
        val done = PendingIntent.getBroadcast(context, id.hashCode(),
            Intent(context, ReminderReceiver::class.java).setAction(ACTION_DONE).putExtra(EXTRA_ID, id),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(context, JarvisApp.CH_REMINDERS)
            .setSmallIcon(R.drawable.ic_stat_jarvis)
            .setContentTitle("⏰ ${r.title}")
            .setContentText(r.notes.ifEmpty { "JARVIS anımsatıcı" + if (r.listName.isNotEmpty()) " [${r.listName}]" else "" })
            .setPriority(if (r.priority == 1) NotificationCompat.PRIORITY_MAX else NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setContentIntent(open)
            .addAction(0, "Tamamlandı", done)
            .setAutoCancel(true)
            .build()
        nm.notify(id.hashCode(), n)
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            Organizer.rescheduleAll(context)
        }
    }
}
