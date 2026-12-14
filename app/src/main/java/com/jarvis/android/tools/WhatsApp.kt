package com.jarvis.android.tools

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import androidx.core.content.ContextCompat
import com.jarvis.android.core.JsonFiles
import com.jarvis.android.core.MemoryManager
import com.jarvis.android.core.TextNorm
import com.jarvis.android.service.WhatsAppAccessibilityService
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.URLEncoder

/**
 * actions/whatsapp.py karsiligi. Kisi/rehber mantigi aynidir; "Desktop"
 * yerine telefondaki WhatsApp, tus simulasyonu yerine Erisilebilirlik servisi.
 */
object WhatsApp {
    const val PKG = "com.whatsapp"
    const val PKG_BUSINESS = "com.whatsapp.w4b"

    private data class Contact(val displayName: String, val phone: String, val aliases: List<String>,
                               val source: String, val key: String)

    private fun phoneBookFile(ctx: Context) = File(ctx.filesDir, "memory/phone_book.json")

    fun normalizePhone(raw: String?): String {
        var d = (raw ?: "").replace(Regex("\\D+"), "")
        if (d.startsWith("00")) d = d.substring(2)
        if (d.length == 11 && d.startsWith("0")) d = "90" + d.substring(1)
        else if (d.length == 10) d = "90$d"
        if (d.length < 8 || d.length > 15) throw IllegalArgumentException(
            "Telefon numarasi uluslararasi formatta olmali. Orn: +905551112233")
        return d
    }

    private fun contactKey(name: String) =
        TextNorm.normalize(name).replace(Regex("[^a-z0-9]+"), "_").trim('_').ifEmpty { "contact" }

    private fun candidates(ctx: Context): List<Contact> {
        val out = mutableListOf<Contact>()
        fun addFrom(src: JSONObject?, source: String) {
            if (src == null) return
            for (k in src.keys()) {
                val e = src.optJSONObject(k) ?: continue
                val al = e.optJSONArray("aliases")
                val aliases = if (al != null) (0 until al.length()).map { al.optString(it) }
                              else listOfNotNull(e.optString("aliases").ifEmpty { null })
                out.add(Contact(e.optString("display_name", k), e.optString("value"), aliases, source, k))
            }
        }
        addFrom(MemoryManager.load().optJSONObject("whatsapp_contacts"), "whatsapp")
        addFrom(JsonFiles.readObject(phoneBookFile(ctx)), "phone_book")
        return out
    }

    private fun score(needle: String, cand: String): Int {
        val c = TextNorm.normalize(cand)
        if (c.isEmpty()) return 0
        if (c == needle) return 300
        if (c.startsWith(needle) || needle.startsWith(c)) return 220
        if (needle in c) return 160
        val parts = needle.split(" ")
        if (parts.isNotEmpty() && parts.all { it in c }) return 120
        return 0
    }

    /** Telefonun rehberinden ara (READ_CONTACTS izni varsa) — VCF iceaktarmanin karsiligi. */
    private fun searchDeviceContacts(ctx: Context, needle: String): Pair<Contact, Int>? {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return null
        var best: Contact? = null; var bestScore = 0
        try {
            ctx.contentResolver.query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                arrayOf(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER),
                null, null, null)?.use { c ->
                while (c.moveToNext()) {
                    val name = c.getString(0) ?: continue
                    val num = c.getString(1) ?: continue
                    val s = score(needle, name)
                    if (s > bestScore) { bestScore = s; best = Contact(name, num, emptyList(), "phone_book", contactKey(name)) }
                }
            }
        } catch (_: Exception) {}
        return best?.let { it to bestScore }
    }

    private fun findContact(ctx: Context, name: String): Contact? {
        val needle = TextNorm.normalize(name)
        if (needle.isEmpty()) return null
        var best: Contact? = null; var bestScore = 0
        for (e in candidates(ctx)) {
            for (n in listOf(e.displayName, e.key) + e.aliases) {
                val s = score(needle, n)
                if (s > bestScore) { bestScore = s; best = e }
            }
        }
        if (bestScore < 300) {
            searchDeviceContacts(ctx, needle)?.let { (c, s) -> if (s > bestScore) { best = c; bestScore = s } }
        }
        return best
    }

    fun saveContact(displayName: String?, phone: String?, aliases: String?): String {
        val name = (displayName ?: "").trim()
        if (name.isEmpty()) return "Kisi adi bos olamaz."
        val norm = try { normalizePhone(phone) } catch (e: IllegalArgumentException) { return e.message ?: "Gecersiz numara." }
        val aliasList = (aliases ?: "").split(",").map { it.trim() }.filter { it.isNotEmpty() }
        MemoryManager.update(JSONObject().put("whatsapp_contacts", JSONObject().put(contactKey(name),
            JSONObject().put("value", "+$norm").put("display_name", name).put("aliases", JSONArray(aliasList)))))
        return if (aliasList.isNotEmpty()) "$name WhatsApp kisilerine kaydedildi. Takma adlar: ${aliasList.joinToString(", ")}"
               else "$name WhatsApp kisilerine kaydedildi."
    }

    fun send(ctx: Context, messageIn: String?, phoneIn: String?, recipientIn: String?, sendNow: Boolean, targetIn: String?): String {
        val message = (messageIn ?: "").trim()
        if (message.isEmpty()) return "Mesaj bos olamaz."
        val target = (targetIn ?: "auto").trim().lowercase().let {
            when (it) { "desktop", "app" -> "app"; "business", "w4b" -> "business"; "web" -> "web"; else -> "auto" }
        }
        var phone = ""
        if (!phoneIn.isNullOrBlank()) {
            phone = try { normalizePhone(phoneIn) } catch (e: IllegalArgumentException) { return e.message ?: "Gecersiz numara." }
        }
        var name = (recipientIn ?: "").trim()
        val contact = if (name.isNotEmpty()) findContact(ctx, name) else null
        var source = ""
        if (contact != null && phone.isEmpty()) {
            phone = try { normalizePhone(contact.phone) } catch (_: Exception) { "" }
            name = contact.displayName.ifEmpty { name }
            source = contact.source
        }
        if (name.isNotEmpty() && phone.isNotEmpty() && (contact == null || contact.source == "phone_book")) {
            saveContact(name, phone, contact?.aliases?.joinToString(", ") ?: "")
        }
        if (phone.isEmpty()) {
            return if (name.isNotEmpty()) "'$name' icin kayitli bir telefon numarasi bulamadim. Istersen once kisiyi numarasiyla kaydet."
                   else "WhatsApp mesaji icin kisi adi veya telefon numarasi gerekli."
        }

        val label = name.ifEmpty { "+$phone" }
        val srcNote = if (source == "phone_book") " (rehberden bulundu)" else ""
        val url = "https://api.whatsapp.com/send?phone=$phone&text=" + URLEncoder.encode(message, "UTF-8").replace("+", "%20")

        val pkg = when (target) {
            "app" -> PKG.takeIf { Launcher.isInstalled(ctx, it) }
            "business" -> PKG_BUSINESS.takeIf { Launcher.isInstalled(ctx, it) }
            "web" -> null
            else -> listOf(PKG, PKG_BUSINESS).firstOrNull { Launcher.isInstalled(ctx, it) }
        }
        if (target == "app" && pkg == null) return "WhatsApp telefonda yuklu degil. WhatsApp Web uzerinden gondermek icin app_target='web' ya da 'auto' kullan."

        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply { if (pkg != null) setPackage(pkg) }
        val willAutoSend = sendNow && pkg != null && WhatsAppAccessibilityService.isRunning
        if (willAutoSend) WhatsAppAccessibilityService.armAutoSend(pkg!!)
        Launcher.start(ctx, intent, "WhatsApp: $label")?.let { note ->
            WhatsAppAccessibilityService.disarm()
            return "WhatsApp sohbeti acilamadi: $note"
        }
        val where = if (pkg != null) "WhatsApp" else "WhatsApp Web (tarayici)"
        if (!sendNow) return "$where icinde $label$srcNote icin taslak mesaj acildi."
        if (pkg == null) return "$where sohbeti $label$srcNote icin acildi. Gondermek icin Gonder'e bas."
        if (!willAutoSend) {
            return "WhatsApp sohbeti $label$srcNote icin hazir mesajla acildi ama otomatik gonderim icin " +
                "JARVIS Erisilebilirlik servisi kapali. Gonder'e basman yeterli. (Ayarlar > Erisilebilirlik > JARVIS)"
        }
        val sent = WhatsAppAccessibilityService.awaitSent(12_000)
        return if (sent) "WhatsApp uzerinden $label$srcNote kisisine mesaj gonderildi."
               else "WhatsApp sohbeti acildi ama otomatik gonderim tamamlanamadi. Mesaj kutusu hazir — Gonder'e basman yeterli."
    }
}
