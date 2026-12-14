# J.A.R.V.I.S — Android

Windows JARVIS V3'ün (Gemini Live sesli asistan) **yerel Android uygulaması**.
Bilgisayar gerekmez: telefon doğrudan Gemini'ye bağlanır, mikrofonla dinler,
hoparlörden konuşur ve aynı 19 aracı telefonda çalıştırır (+ bağlı hesaplar için 2 yeni araç).

## Kurulum (en kolay yol)

1. `dist/JARVIS-android.apk` dosyasını telefona indir ve aç.
   "Bilinmeyen kaynaklardan yükleme" uyarısı çıkarsa izin ver.
2. JARVIS'i aç → ücretsiz **Gemini API anahtarını** yapıştır → **BAŞLAT**.
   Anahtar: <https://aistudio.google.com/apikey> → "Create API key".
3. Mikrofon, kamera ve bildirim izinlerini ver. Konuşmaya başla.

> Android 8.0 (API 26) ve üstü gerekir.

### İsteğe bağlı izinler (⚙ Ayarlar → İZİNLER)

| İzin | Ne işe yarar |
|---|---|
| Takvim ve rehber | Telefonun kendi takvimini kullanır; WhatsApp'ta kişiyi rehberden bulur |
| Diğer uygulamaların üzerinde göster | JARVIS arka plandayken de uygulama/YouTube/WhatsApp açabilsin |
| Erişilebilirlik (JARVIS) | "Ahmet'e WhatsApp'tan … gönder" dediğinde Gönder'e kendisi basar |
| Kullanım erişimi | Ekran analizinde açık uygulamanın adını bilir |
| Tam zamanlı alarm | Anımsatıcı bildirimleri tam dakikasında gelir |
| Pil optimizasyonu kapalı | Telefon kilitliyken bağlantı kopmaz |

## Masaüstü → Android karşılıkları

Araç adları, parametreleri, sistem promptu (`core/prompt.txt`), hafıza
biçimi ve JARVIS'in verdiği yanıt metinleri masaüstüyle **aynıdır**.

| Araç | Windows | Android |
|---|---|---|
| `open_app` | Başlat menüsü | Yüklü uygulamalar (isimle bulur; yoksa Play Store'da arar) |
| `sys_info` | psutil | Pil, CPU, RAM, depolama, saat, tarih, Wi-Fi/mobil veri |
| `get_weather` | wttr.in | wttr.in (aynı; konum IP'den otomatik) |
| `get_calendar_events` / `add_` / `delete_` | Outlook veya yerel takvim | Telefon takvimi veya JARVIS yerel takvimi (+ `.ics`) |
| `get_reminders` / `add_reminder` | Outlook Görevleri veya yerel | Yerel liste + zamanında **bildirim** ("Tamamlandı" düğmeli) |
| `browser_control` | Varsayılan tarayıcı | Tarayıcı / YouTube uygulaması (ilk videoyu doğrudan açar) |
| `play_media` | Spotify / YouTube | Spotify, YouTube Music, Apple Music ("ara ve çal") veya YouTube |
| `control_media` | Medya tuşları | Medya tuşları (hangi uygulama çalıyorsa ona gider) |
| `toggle_webcam` | Webcam | Ön/arka kamera (⟲ ile değiştir), canlı önizleme |
| `analyze_screen` | Aktif pencere | Telefon ekranı (paylaşım kapalıysa JARVIS izin ister; ⚙ > JARVIS'ten de açılır) + Gemini vision |
| `shell_run` | PowerShell | Android `sh` (aynı güvenlik filtreleri) |
| `send_whatsapp_message` | WhatsApp Desktop/Web | WhatsApp / WhatsApp Business / Web |
| `save_whatsapp_contact`, `save_memory`, `delete_memory` | JSON | JSON (aynı biçim) |
| `get_youtube_channel_report` | YouTube Data API | YouTube Data API (aynı) |
| `send_social_message`, `save_social_contact` | — | **Yeni:** bağlı hesaplarda (WhatsApp, Telegram, Instagram, TikTok, Gmail, YouTube) senin yerine yazar/gönderir |

Arayüz: aynı turkuaz HUD. Ana ekranda yalnızca durum renkli orb (yeşil
dinliyor, mavi konuşuyor, sarı düşünüyor, kırmızı hata) ve hemen altında durum
yazısı var. Küreye **dokun** = mikrofonu sustur/aç, **uzun bas** = duraklat/devam.
**Durum yazısına dokun** = yazılı komut. Kamera sesle açılır/kapanır, önizlemeye
dokununca ön/arka değişir. Ayarlar kategorilere ayrılmıştır: Ses, Hava Durumu & Takvim; İzinler;
Hesapları bağla; Hafıza & Günlük; JARVIS. (YouTube kanal raporu ayarı uygulamada gösterilmez.) Fiziksel klavyede F4/F5/F6 kısayolları da çalışır.
JARVIS başka uygulamadayken ve ekran kapalıyken de dinler; bildirimden
susturulabilir, duraklatılabilir veya kapatılabilir.

**🔐 İzinler** tek düğmedir: dokununca önce tüm çalışma zamanı izinleri
(mikrofon, kamera, bildirim, takvim, rehber) tek seferde istenir, ardından eksik
özel izinlerin (üstte gösterme, Erişilebilirlik, kullanım erişimi, tam zamanlı
alarm, pil optimizasyonu) ayar sayfaları sırayla açılır. Kartta "x/N izin" görünür.

**🔗 Hesapları bağla**: TikTok, Instagram, YouTube, WhatsApp, Telegram, Gmail.
Şifre istenmez/saklanmaz; JARVIS telefondaki uygulamayı senin oturumunla açar,
mesajı yazar ve Erişilebilirlik servisiyle gönderir. Uygulama arayüzü değişirse
gönderim başarısız olabilir; mesaj her durumda panoya kopyalanır. TikTok ve
YouTube (yorum) akışları deneyseldir.

Varsayılan asistan yapmak için: Ayarlar → Uygulamalar → Varsayılan
uygulamalar → Dijital asistan → JARVIS.

## Kaynaktan derleme

```bash
# JDK 17+ ve Android SDK (platform 35) gerekir
./gradlew assembleRelease
# çıktı: app/build/outputs/apk/release/app-release.apk
```

Android Studio ile de açılabilir (proje kökünü aç).

## Bilinen farklar

- Telefonu açılışta otomatik başlatma yoktur (Android, açılışta mikrofonlu
  arka plan servisine izin vermiyor). Uygulamayı bir kez açman yeterli.
- Ekran analizi için Android her paylaşım oturumunda bir kez onay ister.
- Ücretli lisanslı yazı tipi ve efekt sesleri masaüstünde olduğu gibi
  pakete dahil değil; başarı sesi için sistem tonu kullanılır.

## Gemini anahtarını APK'ya gömme

Anahtarı **depoya yazma** (depo herkese açık; Google sızan anahtarları iptal eder).
Bunun yerine git'e gitmeyen `local.properties` dosyasına ekle ve derle:

```properties
gemini.api.key=SENIN_ANAHTARIN
```

Böyle derlenen APK açılışta anahtar sormaz. Bu APK'da Ayarlar'da anahtar alanı gösterilmez.
`dist/` içindeki APK anahtarsızdır.
