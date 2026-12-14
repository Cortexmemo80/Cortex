package com.jarvis.android.core

import android.content.Context

/**
 * prompt_loader.py karsiligi: core/prompt.txt tek kaynaktir (macOS diliyle
 * yazilmistir); Android'de asagidaki degistirme tablosu uygulanir.
 */
object PromptLoader {
    private val ANDROID_REPLACEMENTS = listOf(
        "macOS'ta çalışan" to "Android telefonda çalışan",
        "Apple Calendar takvimini okur" to "takvimi okur (telefon takvimi veya JARVIS yerel takvimi)",
        "Apple Calendar takvimine yeni etkinlik ekler" to "takvime yeni etkinlik ekler",
        "Apple Calendar takviminden etkinlik siler" to "takvimden etkinlik siler",
        "Apple Anımsatıcılar listesini okur" to "anımsatıcı listesini okur",
        "Apple Anımsatıcılar'a yeni kayıt ekler" to "anımsatıcılara yeni kayıt ekler (zamanı gelince bildirim çıkar)",
        "play_media: YouTube, Spotify veya Apple Music/Music içinde içerik açar ve mümkünse oynatır" to
            "play_media: YouTube, YouTube Music, Spotify veya Apple Music içinde içerik açar ve mümkünse oynatır",
        "shell_run: Terminal komutu çalıştırır" to "shell_run: Android kabuğunda (sh) komut çalıştırır",
        "- \"Masaüstündeki dosyaları listele\" → shell_run(\"ls ~/Desktop\")" to
            "- \"İndirilenler klasörünü listele\" → shell_run(\"ls /sdcard/Download\")",
        "analyze_screen: Aktif pencerenin ekran görüntüsünü alır" to "analyze_screen: Telefon ekranının görüntüsünü alır",
        "aktif pencereyi analiz etmeni" to "telefon ekranını analiz etmeni",
        "send_whatsapp_message: WhatsApp Desktop/Web üzerinden mesaj hazırlar veya gönderir" to
            "send_whatsapp_message: Telefondaki WhatsApp üzerinden mesaj hazırlar veya gönderir",
        "- sys_info: Sistem bilgisi (pil, CPU, RAM, disk, saat)" to
            "- sys_info: Telefonun sistem bilgisi (pil, CPU, RAM, depolama, saat, ağ)",
        "- open_app: Uygulama açar" to "- open_app: Telefonda yüklü bir uygulamayı açar",
    )

    private const val ANDROID_NOTE = "\nPLATFORM NOTU (Android):\n" +
        "- Telefonda çalışıyorsun. 'Bilgisayar' yerine 'telefon' de.\n" +
        "- toggle_webcam telefon kamerasını açar/kapatır ('kameraya bak', 'ne görüyorsun').\n" +
        "- Kabuk komutları Android sh sözdizimiyle yazılır ve uygulamanın kendi izinleriyle sınırlıdır.\n" +
        "- Takvim telefon takvimine (izin verildiyse) yoksa JARVIS'in kendi yerel takvimine yazılır. " +
        "Kullanıcı sormadıkça bu ayrımı anlatma.\n" +
        "- Ekran analizi için ekran paylaşımı açık olmalı; kapalıysa analyze_screen izni kendisi ister, " +
        "araç bunu söylerse kullanıcıya kısaca ilet.\n" +
        "- BAĞLI HESAPLAR: Kullanıcı Telegram, Instagram, TikTok, Gmail veya YouTube üzerinden birine yazmanı/göndermeni " +
        "isterse send_social_message kullan (WhatsApp için send_whatsapp_message). Mesajı kullanıcının ağzından, " +
        "onun üslubuyla yaz. 'Gönder/yolla/at' dediyse ekstra onay istemeden send_now=true. Kişinin kullanıcı adı " +
        "veya e-postası söylenirse save_social_contact ile sessizce kaydet.\n"

    private const val FALLBACK = "Sen JARVIS'sin — Android telefonda çalışan kişisel AI asistanı. " +
        "Türkçe konuş. Kısa ve net yanıtlar ver. Araçları kullanarak görevleri tamamla, asla taklit etme."

    fun load(context: Context): String = try {
        adapt(context.assets.open("prompt.txt").bufferedReader(Charsets.UTF_8).readText())
    } catch (_: Exception) {
        FALLBACK
    }

    fun adapt(text: String): String {
        var t = text
        for ((a, b) in ANDROID_REPLACEMENTS) t = t.replace(a, b)
        return t + ANDROID_NOTE
    }
}
