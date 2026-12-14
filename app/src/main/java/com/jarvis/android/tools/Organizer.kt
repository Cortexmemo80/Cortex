package com.jarvis.android.tools

import android.Manifest
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.CalendarContract
import androidx.core.content.ContextCompat
import com.jarvis.android.core.AppConfig
import com.jarvis.android.core.JsonFiles
import com.jarvis.android.core.TrDates
import com.jarvis.android.service.ReminderReceiver
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.TimeZone
import java.util.UUID

/**
 * actions/calendar.py + actions/reminders.py + actions/win_organizer.py karsiligi.
 * Windows'taki "Outlook varsa Outlook, yoksa JARVIS yerel takvimi" mantigi
 * burada "telefon takvimi izni varsa telefon takvimi, yoksa yerel takvim" olur.
 */
object Organizer {
    private val lock = Any()

    data class Event(val startTs: Long, val endTs: Long, val calendar: String, val title: String,
                     val location: String, val allDay: Boolean)

    data class Reminder(val id: String, val title: String, val listName: String, val notes: String,
                        val completed: Boolean, val priority: Int, val dueTs: Long, val allDay: Boolean)

    private fun storeFile(ctx: Context) = File(ctx.filesDir, "memory/calendar_store.json")
    private fun icsFile(ctx: Context) = File(ctx.filesDir, "memory/jarvis_calendar.ics")

    private fun loadStore(ctx: Context): JSONObject {
        val s = JsonFiles.readObject(storeFile(ctx))
        if (s.optJSONArray("events") == null) s.put("events", JSONArray())
        if (s.optJSONArray("reminders") == null) s.put("reminders", JSONArray())
        return s
    }

    private fun saveStore(ctx: Context, s: JSONObject) {
        JsonFiles.write(storeFile(ctx), s)
        try { writeIcs(ctx, s) } catch (_: Exception) {}
    }

    private fun icsEsc(t: String) = t.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")

    private fun writeIcs(ctx: Context, s: JSONObject) {
        val f = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss")
        val d = DateTimeFormatter.ofPattern("yyyyMMdd")
        val lines = mutableListOf("BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//JARVIS//Android//TR", "CALSCALE:GREGORIAN")
        val ev = s.getJSONArray("events")
        for (i in 0 until ev.length()) {
            val e = ev.getJSONObject(i)
            val st = try { LocalDateTime.parse(e.getString("start_iso")) } catch (_: Exception) { continue }
            val en = try { LocalDateTime.parse(e.getString("end_iso")) } catch (_: Exception) { continue }
            lines.add("BEGIN:VEVENT")
            lines.add("UID:${e.optString("id")}@jarvis")
            lines.add("DTSTAMP:" + LocalDateTime.now().format(f))
            if (e.optBoolean("all_day")) {
                lines.add("DTSTART;VALUE=DATE:" + st.format(d)); lines.add("DTEND;VALUE=DATE:" + en.format(d))
            } else {
                lines.add("DTSTART:" + st.format(f)); lines.add("DTEND:" + en.format(f))
            }
            lines.add("SUMMARY:" + icsEsc(e.optString("title")))
            if (e.optString("location").isNotEmpty()) lines.add("LOCATION:" + icsEsc(e.optString("location")))
            if (e.optString("notes").isNotEmpty()) lines.add("DESCRIPTION:" + icsEsc(e.optString("notes")))
            lines.add("END:VEVENT")
        }
        lines.add("END:VCALENDAR")
        icsFile(ctx).writeText(lines.joinToString("\r\n") + "\r\n")
    }

    // ── Arka uc secimi ────────────────────────────────────────────────────
    private fun hasCalPerm(ctx: Context) =
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED &&
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.WRITE_CALENDAR) == PackageManager.PERMISSION_GRANTED

    private fun useDevice(ctx: Context): Boolean = when (AppConfig.get("calendar_backend")) {
        "local" -> false
        else -> hasCalPerm(ctx) && writableCalendarId(ctx, "") != null
    }

    // ── Sorgu penceresi (calendar._normalize_query + _window_bounds) ──────
    private data class Window(val start: LocalDateTime, val end: LocalDateTime, val defaultLimit: Int,
                              val kind: String, val header: String, val empty: String)

    private fun window(queryIn: String?): Window {
        val q = (queryIn ?: "today").trim().lowercase()
        val now = LocalDateTime.now()
        val today = now.toLocalDate().atStartOfDay()
        val monthStart = today.withDayOfMonth(1)
        Regex("(\\d+)\\s*(ay|month|months)").find(q)?.let { if (!("gelecek ay" in q || "bu ay" in q)) {
            val m = it.groupValues[1].toInt().coerceIn(1, 12)
            return Window(today, monthStart.plusMonths(m.toLong()), minOf(60, maxOf(12, m * 12)), "months",
                "Onumuzdeki $m ay icin {count} etkinlik buldum:", "Onumuzdeki $m ayda takviminde etkinlik gorunmuyor.")
        } }
        if ("gelecek ay" in q || "önümüzdeki ay" in q || "onumuzdeki ay" in q || "next month" in q)
            return Window(monthStart.plusMonths(1), monthStart.plusMonths(2), 24, "next_month",
                "Gelecek ay icin {count} etkinlik buldum:", "Gelecek ay takviminde etkinlik gorunmuyor.")
        if ("bu ay" in q || "this month" in q)
            return Window(monthStart, monthStart.plusMonths(1), 24, "this_month",
                "Bu ay icin {count} etkinlik buldum:", "Bu ay takviminde etkinlik gorunmuyor.")
        Regex("(\\d+)\\s*(hafta|week|weeks)").find(q)?.let {
            val w = it.groupValues[1].toInt().coerceIn(1, 12)
            return Window(today, today.plusDays(w * 7L), minOf(60, maxOf(8, w * 8)), "weeks",
                "Onumuzdeki $w hafta icin {count} etkinlik buldum:", "Onumuzdeki $w haftada takviminde etkinlik gorunmuyor.")
        }
        Regex("(\\d+)\\s*(g[uü]n|gun|day|days)").find(q)?.let {
            val d = it.groupValues[1].toInt().coerceIn(1, 365)
            return Window(today, today.plusDays(d.toLong()), minOf(60, maxOf(8, d * 2)), "days",
                "Onumuzdeki $d gun icin {count} etkinlik buldum:", "Onumuzdeki $d gunde takviminde etkinlik gorunmuyor.")
        }
        if ("yarin" in q || "yarın" in q || "tomorrow" in q)
            return Window(today.plusDays(1), today.plusDays(2), 6, "tomorrow", "Yarin icin {count} etkinlik buldum:", "Yarin takviminde etkinlik gorunmuyor.")
        if ("hafta" in q || "week" in q)
            return Window(today, today.plusDays(7), 10, "week", "Onumuzdeki 7 gun icin {count} etkinlik buldum:", "Onumuzdeki 7 gunde takviminde etkinlik gorunmuyor.")
        if (listOf("siradaki", "sıradaki", "sonraki", "next").any { it in q })
            return Window(now, now.plusDays(365), 1, "next", "", "Siradaki takvim etkinligini bulamadim.")
        if (listOf("ajanda", "agenda", "yaklasan", "yaklaşan", "upcoming").any { it in q })
            return Window(now, now.plusDays(30), 8, "agenda", "Yaklasan ajandanda {count} etkinlik var:", "Yaklasan takvim etkinligi gorunmuyor.")
        return Window(today, today.plusDays(1), 6, "today", "Bugun icin {count} etkinlik buldum:", "Bugun takviminde etkinlik gorunmuyor.")
    }

    private fun formatRange(e: Event, now: LocalDateTime): String {
        val s = TrDates.fromTs(e.startTs); val en = TrDates.fromTs(e.endTs)
        val p = TrDates.dayLabel(s, now)
        return if (e.allDay) "$p tum gun" else "$p ${TrDates.hhmm(s)}-${TrDates.hhmm(en)}"
    }

    private fun formatEvent(e: Event, now: LocalDateTime): String {
        val p = mutableListOf("${formatRange(e, now)} - ${e.title}")
        if (e.calendar.isNotEmpty()) p.add("[${e.calendar}]")
        if (e.location.isNotEmpty()) p.add("@ ${e.location}")
        return p.joinToString(" ")
    }

    private fun eventFromRecord(r: JSONObject): Event? = try {
        Event(TrDates.toTs(LocalDateTime.parse(r.getString("start_iso"))), TrDates.toTs(LocalDateTime.parse(r.getString("end_iso"))),
            r.optString("calendar_name").ifEmpty { "JARVIS" }, r.optString("title").trim().ifEmpty { "Adsiz etkinlik" },
            r.optString("location"), r.optBoolean("all_day"))
    } catch (_: Exception) { null }

    // ── Telefon takvimi (CalendarContract) ────────────────────────────────
    private fun deviceFetch(ctx: Context, start: LocalDateTime, end: LocalDateTime): List<Event> {
        val b = CalendarContract.Instances.CONTENT_URI.buildUpon()
        ContentUris.appendId(b, TrDates.toTs(start) * 1000)
        ContentUris.appendId(b, TrDates.toTs(end) * 1000)
        val out = mutableListOf<Event>()
        ctx.contentResolver.query(b.build(), arrayOf(
            CalendarContract.Instances.BEGIN, CalendarContract.Instances.END, CalendarContract.Instances.TITLE,
            CalendarContract.Instances.EVENT_LOCATION, CalendarContract.Instances.ALL_DAY,
            CalendarContract.Instances.CALENDAR_DISPLAY_NAME), null, null, CalendarContract.Instances.BEGIN + " ASC")?.use { c ->
            while (c.moveToNext()) {
                val allDay = c.getInt(4) == 1
                var b0 = c.getLong(0) / 1000; var e0 = c.getLong(1) / 1000
                if (allDay) { // tum gun etkinlikleri UTC gece yarisi olarak saklanir
                    val off = TimeZone.getDefault().getOffset(c.getLong(0)) / 1000
                    b0 -= off; e0 -= off
                }
                out.add(Event(b0, e0, c.getString(5) ?: "", c.getString(2)?.trim()?.ifEmpty { null } ?: "Adsiz etkinlik",
                    c.getString(3) ?: "", allDay))
            }
        }
        return out
    }

    private fun writableCalendarId(ctx: Context, name: String): Pair<Long, String>? {
        if (!hasCalPerm(ctx)) return null
        var fallback: Pair<Long, String>? = null
        ctx.contentResolver.query(CalendarContract.Calendars.CONTENT_URI, arrayOf(
            CalendarContract.Calendars._ID, CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
            CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL, CalendarContract.Calendars.IS_PRIMARY,
            CalendarContract.Calendars.VISIBLE), null, null, null)?.use { c ->
            while (c.moveToNext()) {
                if (c.getInt(2) < CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR) continue
                val id = c.getLong(0); val dn = c.getString(1) ?: ""
                if (name.isNotEmpty() && dn.contains(name, ignoreCase = true)) return id to dn
                if (c.getInt(3) == 1 && (fallback == null || name.isEmpty())) fallback = id to dn
                if (fallback == null && c.getInt(4) == 1) fallback = id to dn
            }
        }
        return fallback
    }

    // ── Disariya acilan araclar ───────────────────────────────────────────
    fun getEvents(ctx: Context, query: String?, limitIn: Int?): String {
        val w = window(query)
        val limit = (limitIn?.takeIf { it > 0 } ?: w.defaultLimit).coerceIn(1, 60)
        val events = try {
            if (useDevice(ctx)) deviceFetch(ctx, w.start, w.end) else synchronized(lock) {
                val arr = loadStore(ctx).getJSONArray("events")
                val s = TrDates.toTs(w.start); val e = TrDates.toTs(w.end)
                (0 until arr.length()).mapNotNull { eventFromRecord(arr.getJSONObject(it)) }
                    .filter { it.endTs > s && it.startTs < e }
            }
        } catch (e: Exception) { return "Takvim okunamadi: ${e.message}" }
            .sortedWith(compareBy({ it.startTs }, { it.title.lowercase() }))
            .let { list -> if (w.kind in setOf("next", "agenda")) list.filter { it.endTs >= TrDates.toTs(LocalDateTime.now()) } else list }

        if (events.isEmpty()) return w.empty
        val now = LocalDateTime.now()
        if (w.kind == "next") return "Siradaki etkinlik: ${formatEvent(events[0], now)}."
        val sel = events.take(limit)
        return (listOf(w.header.replace("{count}", sel.size.toString())) + sel.map { "- ${formatEvent(it, now)}" }).joinToString("\n")
    }

    fun addEvent(ctx: Context, titleIn: String?, startIso: String?, endIso: String?, notes: String?, location: String?,
                 calendarName: String?, allDayIn: Boolean): String {
        val title = (titleIn ?: "").trim()
        if (title.isEmpty()) return "Takvime eklemek icin etkinlik basligi gerekli."
        if (startIso.isNullOrBlank()) return "Takvime eklemek icin baslangic tarihi gerekli."
        val (startP, startAllDay) = TrDates.parse(startIso)
            ?: return "Takvim etkinligi eklenemedi: Baslangic tarihi anlasilamadi. 'YYYY-MM-DD' veya 'YYYY-MM-DDTHH:MM' kullan."
        val allDay = allDayIn || startAllDay
        var start = startP
        var end = TrDates.parse(endIso)?.first
        if (end == null) {
            if (allDay) { start = start.toLocalDate().atStartOfDay(); end = start.plusDays(1) } else end = start.plusHours(1)
        }
        if (!end!!.isAfter(start)) end = if (allDay) start.plusDays(1) else start.plusHours(1)

        val now = LocalDateTime.now()
        if (useDevice(ctx)) {
            try {
                val (calId, calName) = writableCalendarId(ctx, calendarName ?: "") ?: throw RuntimeException("yazilabilir takvim yok")
                val v = ContentValues().apply {
                    put(CalendarContract.Events.CALENDAR_ID, calId)
                    put(CalendarContract.Events.TITLE, title)
                    if (!notes.isNullOrBlank()) put(CalendarContract.Events.DESCRIPTION, notes)
                    if (!location.isNullOrBlank()) put(CalendarContract.Events.EVENT_LOCATION, location)
                    if (allDay) {
                        val utc = java.time.ZoneOffset.UTC
                        put(CalendarContract.Events.DTSTART, start.toLocalDate().atStartOfDay().toEpochSecond(utc) * 1000)
                        put(CalendarContract.Events.DTEND, end.toLocalDate().atStartOfDay().toEpochSecond(utc) * 1000)
                        put(CalendarContract.Events.ALL_DAY, 1)
                        put(CalendarContract.Events.EVENT_TIMEZONE, "UTC")
                    } else {
                        put(CalendarContract.Events.DTSTART, TrDates.toTs(start) * 1000)
                        put(CalendarContract.Events.DTEND, TrDates.toTs(end) * 1000)
                        put(CalendarContract.Events.EVENT_TIMEZONE, TimeZone.getDefault().id)
                    }
                }
                ctx.contentResolver.insert(CalendarContract.Events.CONTENT_URI, v) ?: throw RuntimeException("kayit eklenemedi")
                val ev = Event(TrDates.toTs(start), TrDates.toTs(end), calName, title, location ?: "", allDay)
                return "Takvime eklendi: ${formatEvent(ev, now)}."
            } catch (_: Exception) {
                // Telefon takvimi cevap vermedi — yerel depoya dus (Outlook → yerel ile ayni).
            }
        }
        val rec = JSONObject().put("id", UUID.randomUUID().toString().replace("-", "")).put("title", title)
            .put("start_iso", start.toString()).put("end_iso", end.toString()).put("notes", notes ?: "")
            .put("location", location ?: "").put("calendar_name", calendarName ?: "").put("all_day", allDay)
        synchronized(lock) {
            val s = loadStore(ctx); s.getJSONArray("events").put(rec); saveStore(ctx, s)
        }
        val ev = eventFromRecord(rec) ?: return "Takvim etkinligi eklenemedi: Etkinlik kaydedildi ama okunamadi."
        return "Takvime eklendi: ${formatEvent(ev, now)}."
    }

    fun deleteEvent(ctx: Context, titleIn: String?, startIso: String?, calendarName: String?, deleteAll: Boolean): String {
        val title = (titleIn ?: "").trim()
        if (title.isEmpty()) return "Takvimden silmek icin etkinlik basligi gerekli."
        val needle = title.lowercase()
        val startFilter = TrDates.parse(startIso)?.first
        val now = LocalDateTime.now()

        if (useDevice(ctx)) {
            try {
                val from = startFilter?.minusHours(1) ?: now.minusDays(30)
                val to = startFilter?.plusHours(1) ?: now.plusDays(365)
                val b = CalendarContract.Instances.CONTENT_URI.buildUpon()
                ContentUris.appendId(b, TrDates.toTs(from) * 1000); ContentUris.appendId(b, TrDates.toTs(to) * 1000)
                val matches = mutableListOf<Pair<Long, Event>>()
                ctx.contentResolver.query(b.build(), arrayOf(CalendarContract.Instances.EVENT_ID, CalendarContract.Instances.BEGIN,
                    CalendarContract.Instances.END, CalendarContract.Instances.TITLE, CalendarContract.Instances.CALENDAR_DISPLAY_NAME,
                    CalendarContract.Instances.EVENT_LOCATION, CalendarContract.Instances.ALL_DAY), null, null,
                    CalendarContract.Instances.BEGIN + " ASC")?.use { c ->
                    while (c.moveToNext()) {
                        val t = c.getString(3) ?: ""
                        if (needle !in t.lowercase()) continue
                        val cal = c.getString(4) ?: ""
                        if (!calendarName.isNullOrBlank() && !cal.contains(calendarName, true)) continue
                        if (matches.any { it.first == c.getLong(0) }) continue
                        matches.add(c.getLong(0) to Event(c.getLong(1) / 1000, c.getLong(2) / 1000, cal, t, c.getString(5) ?: "", c.getInt(6) == 1))
                    }
                }
                if (matches.isNotEmpty()) {
                    if (matches.size > 1 && !deleteAll) {
                        val preview = matches.take(3).joinToString(" | ") { formatEvent(it.second, now) }
                        return "Takvim etkinligi silinemedi: '$title' ile eslesen ${matches.size} etkinlik var. " +
                            "Hangisini silecegimi belirt (baslangic saatiyle) ya da tumunu sil. Eslesen etkinlikler: $preview"
                    }
                    for ((id, _) in matches) ctx.contentResolver.delete(ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, id), null, null)
                    return "Takvimden silindi: ${formatEvent(matches[0].second, now)}."
                }
            } catch (_: Exception) {}
        }

        synchronized(lock) {
            val s = loadStore(ctx); val arr = s.getJSONArray("events")
            val idx = (0 until arr.length()).filter { i ->
                val r = arr.getJSONObject(i)
                if (needle !in r.optString("title").lowercase()) return@filter false
                if (startFilter != null) {
                    val rs = try { LocalDateTime.parse(r.getString("start_iso")) } catch (_: Exception) { return@filter false }
                    if (kotlin.math.abs(java.time.Duration.between(rs, startFilter).seconds) > 3600) return@filter false
                }
                true
            }
            if (idx.isEmpty()) return "Takvim etkinligi silinemedi: '$title' baslikli bir etkinlik bulunamadi."
            val matches = idx.mapNotNull { eventFromRecord(arr.getJSONObject(it)) }
            if (idx.size > 1 && !deleteAll) {
                val preview = matches.take(3).joinToString(" | ") { formatEvent(it, now) }
                return "Takvim etkinligi silinemedi: '$title' ile eslesen ${idx.size} etkinlik var. " +
                    "Hangisini silecegimi belirt (baslangic saatiyle) ya da tumunu sil. Eslesen etkinlikler: $preview"
            }
            val first = eventFromRecord(arr.getJSONObject(idx[0]))
            for (i in idx.sortedDescending()) arr.remove(i)
            saveStore(ctx, s)
            return "Takvimden silindi: ${first?.let { formatEvent(it, now) } ?: title}."
        }
    }

    // ── Animsaticilar ─────────────────────────────────────────────────────
    private fun reminderFromRecord(r: JSONObject): Reminder {
        val due = r.optString("due_iso").let { if (it.isEmpty()) 0L else try { TrDates.toTs(LocalDateTime.parse(it)) } catch (_: Exception) { 0L } }
        return Reminder(r.optString("id"), r.optString("title").trim().ifEmpty { "Adsiz animsatici" }, r.optString("list_name"),
            r.optString("notes"), r.optBoolean("completed"), r.optInt("priority"), due, r.optBoolean("all_day"))
    }

    private fun formatDue(r: Reminder, now: LocalDateTime): String {
        if (r.dueTs <= 0) return "zaman atanmamis"
        val d = TrDates.fromTs(r.dueTs)
        return if (r.allDay) "${TrDates.dayLabel(d, now)} tum gun" else "${TrDates.dayLabel(d, now)} ${TrDates.hhmm(d)}"
    }

    private fun formatReminder(r: Reminder, now: LocalDateTime): String {
        val p = mutableListOf("${formatDue(r, now)} - ${r.title}")
        if (r.listName.isNotEmpty()) p.add("[${r.listName}]")
        if (r.priority == 1) p.add("(yuksek oncelik)")
        return p.joinToString(" ")
    }

    fun getReminders(ctx: Context, query: String?, limitIn: Int?, listName: String?): String {
        val q = (query ?: "").trim().lowercase()
        val (mode, def) = when {
            listOf("bugun", "bugün", "today").any { it in q } -> "today" to 8
            listOf("geciken", "gecmis", "geçmiş", "overdue").any { it in q } -> "overdue" to 8
            listOf("siradaki", "sıradaki", "next").any { it in q } -> "next" to 1
            listOf("hepsi", "tum", "tüm", "all", "listele").any { it in q } -> "all" to 10
            else -> "upcoming" to 8
        }
        val limit = (limitIn?.takeIf { it > 0 } ?: def).coerceIn(1, 20)
        var items = synchronized(lock) {
            val arr = loadStore(ctx).getJSONArray("reminders")
            (0 until arr.length()).map { reminderFromRecord(arr.getJSONObject(it)) }
        }
        if (!listName.isNullOrBlank()) items = items.filter { it.listName.contains(listName.trim(), true) }
        val now = LocalDateTime.now()
        val nowTs = TrDates.toTs(now)
        val todayEnd = TrDates.toTs(now.toLocalDate().atTime(23, 59, 59))
        val open = items.filter { !it.completed }
        val sel = when (mode) {
            "today" -> open.filter { it.dueTs in 1..todayEnd }
            "overdue" -> open.filter { it.dueTs in 1 until nowTs }
            "next" -> open.filter { it.dueTs >= nowTs }
            "all" -> open
            else -> open.filter { it.dueTs == 0L || it.dueTs >= nowTs }
        }.sortedWith(compareBy({ it.dueTs <= 0 }, { it.dueTs }, { it.title.lowercase() })).take(limit)

        if (sel.isEmpty()) return when (mode) {
            "today" -> "Bugun icin animsatici gorunmuyor."
            "overdue" -> "Geciken animsatici gorunmuyor."
            "next" -> "Siradaki animsaticiyi bulamadim."
            "all" -> "Kayitli acik animsatici gorunmuyor."
            else -> "Yaklasan animsatici gorunmuyor."
        }
        if (mode == "next") return "Siradaki animsatici: ${formatReminder(sel[0], now)}."
        val header = when (mode) {
            "today" -> "Bugun icin ${sel.size} animsatici buldum:"
            "overdue" -> "Gecikmis ${sel.size} animsatici buldum:"
            "all" -> "Acik ${sel.size} animsatici buldum:"
            else -> "Yaklasan ${sel.size} animsatici buldum:"
        }
        return (listOf(header) + sel.map { "- ${formatReminder(it, now)}" }).joinToString("\n")
    }

    fun addReminder(ctx: Context, titleIn: String?, dueIso: String?, notes: String?, listName: String?, priorityIn: String?, allDayIn: Boolean): String {
        val title = (titleIn ?: "").trim()
        if (title.isEmpty()) return "Animsatici basligi bos olamaz."
        var dueStr = ""
        var allDay = allDayIn
        if (!dueIso.isNullOrBlank()) {
            val (d, inferred) = TrDates.parse(dueIso)
                ?: return "Animsatici tarihi gecersiz. due_iso icin 'YYYY-MM-DD' veya 'YYYY-MM-DDTHH:MM' kullan."
            allDay = allDay || inferred
            dueStr = (if (allDay) d.toLocalDate().atTime(9, 0) else d).withSecond(0).withNano(0).toString()
        }
        val pr = if ((priorityIn ?: "").trim().lowercase() in setOf("high", "yuksek", "yüksek", "1")) 1 else 0
        val rec = JSONObject().put("id", UUID.randomUUID().toString().replace("-", "")).put("title", title)
            .put("due_iso", dueStr).put("notes", notes ?: "").put("list_name", listName ?: "")
            .put("priority", pr).put("all_day", allDay).put("completed", false)
        synchronized(lock) {
            val s = loadStore(ctx); s.getJSONArray("reminders").put(rec); saveStore(ctx, s)
        }
        val r = reminderFromRecord(rec)
        scheduleAlarm(ctx, r)
        val suffix = if (r.listName.isNotEmpty()) " [${r.listName}]" else ""
        return "Animsatici eklendi: ${formatDue(r, LocalDateTime.now())} - ${r.title}$suffix"
    }

    fun markCompleted(ctx: Context, id: String) = synchronized(lock) {
        val s = loadStore(ctx); val arr = s.getJSONArray("reminders")
        for (i in 0 until arr.length()) if (arr.getJSONObject(i).optString("id") == id) arr.getJSONObject(i).put("completed", true)
        saveStore(ctx, s)
    }

    fun findReminder(ctx: Context, id: String): Reminder? = synchronized(lock) {
        val arr = loadStore(ctx).getJSONArray("reminders")
        (0 until arr.length()).map { reminderFromRecord(arr.getJSONObject(it)) }.firstOrNull { it.id == id }
    }

    // ── Bildirim zamanlayici ──────────────────────────────────────────────
    private fun scheduleAlarm(ctx: Context, r: Reminder) {
        if (r.dueTs <= 0 || r.completed) return
        val at = r.dueTs * 1000
        if (at < System.currentTimeMillis() - 60_000) return
        val am = ctx.getSystemService(AlarmManager::class.java)
        val pi = PendingIntent.getBroadcast(ctx, r.id.hashCode(),
            Intent(ctx, ReminderReceiver::class.java).putExtra(ReminderReceiver.EXTRA_ID, r.id),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms())
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        } catch (_: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        }
    }

    /** Telefon yeniden basladiginda bekleyen animsaticilari tekrar kurar. */
    fun rescheduleAll(ctx: Context) {
        val list = synchronized(lock) {
            val arr = loadStore(ctx).getJSONArray("reminders")
            (0 until arr.length()).map { reminderFromRecord(arr.getJSONObject(it)) }
        }
        list.forEach { scheduleAlarm(ctx, it) }
    }
}
