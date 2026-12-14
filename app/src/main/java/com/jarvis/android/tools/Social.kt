package com.jarvis.android.tools

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import androidx.core.content.ContextCompat
import com.jarvis.android.core.AppConfig
import com.jarvis.android.core.MemoryManager
import com.jarvis.android.core.TextNorm
import com.jarvis.android.service.WhatsAppAccessibilityService
import com.jarvis.android.service.WhatsAppAccessibilityService.AutoStep
import org.json.JSONObject
import java.net.URLEncoder

/**
 * Bagli hesaplar: WhatsApp, Telegram, Instagram, TikTok, Gmail, YouTube.
 * Sifre/oturum bilgisi SAKLANMAZ — JARVIS telefondaki uygulamayi kullanir;
 * yazma/gonderme Erisilebilirlik servisiyle senin yerine yapilir.
 */
object Social {
    data class Platform(val id: String, val name: String, val icon: String, val packages: List<String>, val what: String)

    val PLATFORMS = listOf(
        Platform("whatsapp", "WhatsApp", "💬", listOf(WhatsApp.PKG, WhatsApp.PKG_BUSINESS), "Mesaj yazar ve gönderir"),
        Platform("telegram", "Telegram", "✈", listOf("org.telegram.messenger", "org.telegram.messenger.web", "org.thunderdog.challegram"), "Kullanıcı adına mesaj yazar ve gönderir"),
        Platform("instagram", "Instagram", "📸", listOf("com.instagram.android"), "DM yazar ve gönderir"),
        Platform("tiktok", "TikTok", "🎵", listOf("com.zhiliaoapp.musically", "com.ss.android.ugc.trill"), "DM yazar ve gönderir (deneysel)"),
        Platform("gmail", "Gmail", "✉", listOf("com.google.android.gm"), "E-posta yazar ve gönderir"),
        Platform("youtube", "YouTube", "▶", listOf("com.google.android.youtube"), "Videoya yorum yazar (deneysel)"),
    )

    private val SEND = listOf("Gönder", "Send", "Senden", "Enviar", "Envoyer", "Отправить")

    fun platform(id: String?): Platform? {
        val n = TextNorm.normalize(id).replace(" ", "")
        return PLATFORMS.firstOrNull { it.id == n || TextNorm.normalize(it.name).replace(" ", "") == n }
            ?: when (n) { "insta", "ig" -> PLATFORMS[2]; "mail", "eposta", "e-posta", "email" -> PLATFORMS[4]; "tg" -> PLATFORMS[1]; else -> null }
    }

    fun installedPackage(ctx: Context, p: Platform): String? = p.packages.firstOrNull { Launcher.isInstalled(ctx, it) }

    fun isLinked(p: Platform): Boolean = AppConfig.get("linked_${p.id}") == "1"
    fun setLinked(p: Platform, on: Boolean) {
        AppConfig.set(mapOf("linked_${p.id}" to if (on) "1" else "0"))
        com.jarvis.android.core.Account.schedulePush()
    }

    // ── Kisiler ───────────────────────────────────────────────────────────
    private fun key(p: Platform, name: String) =
        p.id + ":" + TextNorm.normalize(name).replace(Regex("[^a-z0-9]+"), "_").trim('_').ifEmpty { "kisi" }

    fun saveContact(platformId: String?, displayName: String?, handleIn: String?): String {
        val p = platform(platformId) ?: return "Bilinmeyen platform: $platformId. telegram | instagram | tiktok | gmail | youtube kullan."
        if (p.id == "whatsapp") return WhatsApp.saveContact(displayName, handleIn, "")
        val name = (displayName ?: "").trim()
        var handle = (handleIn ?: "").trim()
        if (name.isEmpty() || handle.isEmpty()) return "Kisi adi ve kullanici adi/e-posta gerekli."
        if (p.id != "gmail" && !handle.startsWith("@") && !handle.startsWith("+")) handle = "@$handle"
        MemoryManager.update(JSONObject().put("social_contacts", JSONObject().put(key(p, name),
            JSONObject().put("value", handle).put("display_name", name).put("platform", p.id))))
        return "$name ${p.name} kisilerine kaydedildi: $handle"
    }

    private fun findSaved(p: Platform, name: String): String? {
        val needle = TextNorm.normalize(name)
        val bucket = MemoryManager.load().optJSONObject("social_contacts") ?: return null
        var best: String? = null; var bestScore = 0
        for (k in bucket.keys()) {
            val e = bucket.optJSONObject(k) ?: continue
            if (e.optString("platform") != p.id) continue
            val c = TextNorm.normalize(e.optString("display_name"))
            val s = when { c == needle -> 300; c.startsWith(needle) || needle.startsWith(c) -> 220; needle in c -> 160; else -> 0 }
            if (s > bestScore) { bestScore = s; best = e.optString("value") }
        }
        return best
    }

    private fun deviceEmail(ctx: Context, name: String): String? {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return null
        val needle = TextNorm.normalize(name)
        try {
            ctx.contentResolver.query(ContactsContract.CommonDataKinds.Email.CONTENT_URI,
                arrayOf(ContactsContract.CommonDataKinds.Email.DISPLAY_NAME_PRIMARY, ContactsContract.CommonDataKinds.Email.ADDRESS),
                null, null, null)?.use { c ->
                while (c.moveToNext()) {
                    val n = TextNorm.normalize(c.getString(0) ?: continue)
                    if (n == needle || n.startsWith(needle) || needle in n) return c.getString(1)
                }
            }
        } catch (_: Exception) {}
        return null
    }

    private val HANDLE = Regex("^@?[A-Za-z0-9._]{2,40}$")

    // ── Gonderim ──────────────────────────────────────────────────────────
    fun send(ctx: Context, platformId: String?, recipientIn: String?, messageIn: String?, subject: String?, sendNow: Boolean): String {
        val p = platform(platformId)
            ?: return "Bilinmeyen platform: $platformId. whatsapp | telegram | instagram | tiktok | gmail | youtube kullan."
        val message = (messageIn ?: "").trim()
        val recipient = (recipientIn ?: "").trim()
        if (p.id == "whatsapp") return WhatsApp.send(ctx, message, "", recipient, sendNow, "auto")
        if (message.isEmpty()) return "Mesaj bos olamaz."

        val pkg = installedPackage(ctx, p) ?: return "${p.name} telefonda yuklu degil. Ayarlar > Hesaplari bagla bolumunden yukleyip bagla."
        if (!isLinked(p)) return "${p.name} hesabi henuz bagli degil. Ayarlar > Hesaplari bagla bolumunden bagla."

        // Otomasyon calismazsa kullanici yapistirabilsin
        try {
            ctx.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("JARVIS", message))
        } catch (_: Exception) {}

        val enc = { s: String -> URLEncoder.encode(s, "UTF-8").replace("+", "%20") }
        val intent: Intent
        val steps = mutableListOf<AutoStep>()
        val label: String

        when (p.id) {
            "telegram", "instagram", "tiktok" -> {
                if (recipient.isEmpty()) return "${p.name} icin kime yazacagimi soyle (kisi adi veya @kullaniciadi)."
                val saved = findSaved(p, recipient)
                val handle = (saved ?: recipient).trim()
                if (saved == null && !HANDLE.matches(handle) && !handle.startsWith("+"))
                    return "'$recipient' icin kayitli bir ${p.name} kullanici adi bulamadim. Kullanici adini soyle, kaydedeyim."
                val user = handle.removePrefix("@")
                label = if (saved != null) "$recipient ($handle)" else "@$user"
                intent = when (p.id) {
                    "telegram" -> Intent(Intent.ACTION_VIEW, Uri.parse(
                        if (user.startsWith("+")) "https://t.me/${user}" else "https://t.me/$user?text=${enc(message)}"))
                    "instagram" -> Intent(Intent.ACTION_VIEW, Uri.parse("https://ig.me/m/$user"))
                    else -> Intent(Intent.ACTION_VIEW, Uri.parse("https://www.tiktok.com/@$user"))
                }
                if (p.id == "tiktok") steps.add(AutoStep.Click(listOf("Mesaj", "Message", "Mesaj gönder")))
                if (p.id == "telegram") steps.add(AutoStep.Click(listOf("Başlat", "Start", "Mesaj gönder", "Send message"), optional = true))
                steps.add(AutoStep.Type(message))
                if (sendNow) steps.add(AutoStep.Send(SEND, listOf("$pkg:id/send", "$pkg:id/row_thread_composer_button_send")))
            }
            "gmail" -> {
                if (recipient.isEmpty()) return "E-postayi kime gonderecegimi soyle (isim veya e-posta adresi)."
                val email = when {
                    "@" in recipient && "." in recipient -> recipient
                    else -> findSaved(p, recipient) ?: deviceEmail(ctx, recipient)
                } ?: return "'$recipient' icin kayitli bir e-posta adresi bulamadim. Adresi soyle, kaydedeyim."
                label = if (email == recipient) email else "$recipient <$email>"
                intent = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:")).apply {
                    putExtra(Intent.EXTRA_EMAIL, arrayOf(email))
                    putExtra(Intent.EXTRA_SUBJECT, (subject ?: "").ifBlank { message.take(40) })
                    putExtra(Intent.EXTRA_TEXT, message)
                }
                if (sendNow) steps.add(AutoStep.Send(SEND, listOf("$pkg:id/send")))
            }
            "youtube" -> {
                if (recipient.isEmpty()) return "Hangi videoya yorum yazacagimi soyle (video adi veya linki)."
                val url = if (recipient.startsWith("http")) recipient else {
                    val id = try { Browser.findFirstYoutubeVideo(recipient) } catch (_: Exception) { null }
                        ?: return "YouTube'da '$recipient' icin video bulunamadi."
                    "https://www.youtube.com/watch?v=$id"
                }
                label = recipient
                intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                steps.add(AutoStep.Click(listOf("Yorumlar", "Comments")))
                steps.add(AutoStep.Click(listOf("Yorum ekle", "Add a comment", "Herkese açık yorum ekle")))
                steps.add(AutoStep.Type(message))
                if (sendNow) steps.add(AutoStep.Send(SEND + listOf("Yorum yap", "Comment", "Yorum"), listOf("$pkg:id/send_button")))
            }
            else -> return "Bilinmeyen platform."
        }

        intent.setPackage(pkg)
        Launcher.start(ctx, intent, "${p.name}: $label")?.let { return "${p.name} acilamadi: $it" }

        if (!WhatsAppAccessibilityService.isRunning) {
            return "${p.name} $label icin acildi ama 'benim yerime yaz' icin JARVIS Erisilebilirlik servisi kapali. " +
                "Mesaj panoya kopyalandi — yapistirip gonderebilirsin. (Ayarlar > Izinler)"
        }
        if (steps.isEmpty()) {
            return if (sendNow) "${p.name} uzerinden $label kisisine gonderilemedi." else "${p.name} icinde $label icin taslak hazirlandi."
        }
        val ok = WhatsAppAccessibilityService.runJob(p.packages.toSet(), steps, 20_000)
        return when {
            ok && sendNow -> "${p.name} uzerinden $label kisisine mesaj gonderildi."
            ok -> "${p.name} icinde $label icin mesaj yazildi, gondermedim — Gonder'e basman yeterli."
            else -> "${p.name} acildi ama otomatik yazma/gonderme tamamlanamadi (uygulama arayuzu farkli olabilir). " +
                "Mesaj panoya kopyalandi — yapistirip gonderebilirsin."
        }
    }
}
