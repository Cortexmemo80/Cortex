package com.jarvis.android.tools

import java.util.concurrent.TimeUnit

/** actions/shell.py karsiligi — Android sh, ayni guvenlik filtreleriyle. */
object Shell {
    private val BLOCKED = listOf(
        "mkfs", "dd if=", ":(){:|:&};:", "shutdown", "reboot", "halt", ">:",
        "rm -rf /", "su ", "su\n", "pm uninstall", "pm clear", "wipe", "format",
    )
    private val UNSAFE_PREFIXES = listOf("rm ", "mv ", "chmod ", "chown ", "su", "dd ", "pm ")

    fun run(command: String?, timeoutSec: Long = 30): String {
        val cmd = (command ?: "").trim()
        if (cmd.isEmpty()) return "Komut belirtilmedi."
        val low = cmd.lowercase()
        if (UNSAFE_PREFIXES.any { low.startsWith(it) })
            return "Guvenlik: Dosya veya yetki degistiren komutlar dogrudan calistirilmiyor. Daha guvenli ve dar kapsamli bir komut dene."
        BLOCKED.firstOrNull { it in low }?.let { return "Guvenlik: Bu komut engellendi → ${it.trim()}" }
        return try {
            val p = ProcessBuilder("sh", "-c", cmd).redirectErrorStream(true).start()
            val out = StringBuilder()
            val reader = Thread {
                try { p.inputStream.bufferedReader().use { r -> r.forEachLine { if (out.length < 4000) out.appendLine(it) } } } catch (_: Exception) {}
            }.apply { start() }
            if (!p.waitFor(timeoutSec, TimeUnit.SECONDS)) {
                p.destroyForcibly()
                return "Komut zaman asimina ugradi (${timeoutSec}s)."
            }
            reader.join(1000)
            var o = out.toString().trim()
            if (o.isEmpty()) return "Komut basariyla calisti (cikti yok)."
            if (o.length > 800) o = o.take(800) + "\n... (cikti kisaltildi)"
            o
        } catch (e: Exception) {
            "Hata: ${e.message}"
        }
    }
}
