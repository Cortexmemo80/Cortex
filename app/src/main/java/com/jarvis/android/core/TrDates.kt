package com.jarvis.android.core

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/** Takvim/animsatici bicimlendirme ve esnek tarih ayristirma (win_organizer.parse_iso). */
object TrDates {
    val WEEKDAYS = listOf("Pazartesi", "Sali", "Carsamba", "Persembe", "Cuma", "Cumartesi", "Pazar")
    val MONTHS = listOf("", "Ocak", "Subat", "Mart", "Nisan", "Mayis", "Haziran", "Temmuz", "Agustos", "Eylul", "Ekim", "Kasim", "Aralik")
    val zone: ZoneId get() = ZoneId.systemDefault()

    fun toTs(d: LocalDateTime): Long = d.atZone(zone).toEpochSecond()
    fun fromTs(ts: Long): LocalDateTime = LocalDateTime.ofEpochSecond(ts, 0, zone.rules.getOffset(java.time.Instant.ofEpochSecond(ts)))

    fun dayLabel(whenDt: LocalDateTime, now: LocalDateTime): String {
        val today = now.toLocalDate()
        val target = whenDt.toLocalDate()
        if (target == today) return "bugun"
        if (target == today.plusDays(1)) return "yarin"
        return "${whenDt.dayOfMonth} ${MONTHS[whenDt.monthValue]} ${WEEKDAYS[whenDt.dayOfWeek.value - 1]}"
    }

    fun hhmm(d: LocalDateTime): String = d.format(DateTimeFormatter.ofPattern("HH:mm"))

    /** → (tarih, tum_gun_mu) ya da null */
    fun parse(value: String?): Pair<LocalDateTime, Boolean>? {
        var raw = (value ?: "").trim()
        if (raw.isEmpty()) return null
        if (raw.endsWith("Z")) raw = raw.dropLast(1) + "+00:00"
        try {
            return OffsetDateTime.parse(raw).atZoneSameInstant(zone).toLocalDateTime() to false
        } catch (_: Exception) {}
        try {
            return LocalDateTime.parse(raw) to false
        } catch (_: Exception) {}
        try {
            if (raw.length == 10) return LocalDate.parse(raw).atStartOfDay() to true
        } catch (_: Exception) {}
        val formats = listOf(
            "yyyy-MM-dd HH:mm:ss" to false, "yyyy-MM-dd HH:mm" to false, "dd.MM.yyyy HH:mm" to false,
            "dd/MM/yyyy HH:mm" to false, "yyyy-MM-dd'T'HH:mm" to false,
        )
        for ((f, allDay) in formats) {
            try { return LocalDateTime.parse(raw, DateTimeFormatter.ofPattern(f)) to allDay } catch (_: Exception) {}
        }
        for (f in listOf("dd.MM.yyyy", "dd/MM/yyyy")) {
            try { return LocalDate.parse(raw, DateTimeFormatter.ofPattern(f)).atStartOfDay() to true } catch (_: Exception) {}
        }
        return null
    }
}
