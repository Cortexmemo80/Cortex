# Project Solano: Android APK rehberi

Bu rehber, oyunu kendi Windows bilgisayarınızda Unreal Engine ile tek bir `.apk` dosyası olarak paketleyip telefona kurmayı anlatır. Android için gereken proje ayarları ve dokunmatik kontroller projeye eklendi. Sizin yapmanız gereken, araçları kurmak ve paketleme komutunu çalıştırmak.

> APK bu bulut ortamında üretilemiyor. Unreal Engine ve Android NDK burada yok, Unreal'ı indirmek de Epic hesabı istiyor. Paketlemeyi bilgisayarınızda yapmanız gerekiyor.

## 1. Gerekenler

| | |
|---|---|
| Bilgisayar | Windows 10/11, en az 16 GB RAM ve 100 GB boş disk |
| Unreal Engine | 5.4 (Epic Games Launcher üzerinden) |
| Visual Studio 2022 | "Game development with C++" iş yüküyle |
| Android Studio | Flamingo 2022.2.1 (UE 5.4 için önerilen sürüm) |
| Telefon | Android 8.0 veya üstü, 64-bit (arm64), **Vulkan** destekli, orta/üst segment |

## 2. Android araçlarını kur (tek seferlik)

1. Android Studio'yu kurup bir kez açın. **SDK Manager** bölümünde **Android SDK Platform 34**, **Build-Tools 34**, **NDK 25.1.8937393 (r25b)** ve **Command-line Tools** paketlerini kurun.
2. Unreal'ın kurulum scriptini çalıştırın:
   ```
   "C:\Program Files\Epic Games\UE_5.4\Engine\Extras\Android\SetupAndroid.bat"
   ```
   Lisansları kabul edin (`y`). Bitince **bilgisayarı yeniden başlatın**, çünkü ortam değişkenleri (`ANDROID_HOME`, `NDKROOT`, `JAVA_HOME`) ancak böyle devreye girer.

## 3. Oyunu masaüstünde hazırla

`README.md` dosyasındaki 1–4. adımları uygulayın:

1. C++ kodunu derleyin.
2. Editörü açın.
3. **Vehicle**, **Third Person** ve **Starter Content** paketlerini ekleyin.
4. Output Log'daki Python konsolunda `py "BuildHyperRealSolano.py"` komutunu çalıştırın.

Önce masaüstünde **Play** ile oyunun çalıştığından emin olun.

## 4. Android ayarlarını onayla (tek seferlik)

Editörde **Edit > Project Settings > Platforms > Android** sayfasını açın:

- Üstteki **Configure Now** düğmesine basın.
- **Accept SDK License** düğmesine basın.

Paket adı, yatay ekran, arm64, Vulkan ve "her şey tek APK içinde" ayarları zaten `Config/DefaultEngine.ini` içinde hazır. Başka bir şeyi değiştirmeniz gerekmiyor.

**Platforms > Android SDK** sayfasında SDK, NDK ve Java yolları boşsa şunlarla doldurun:
- SDK: `%LOCALAPPDATA%\Android\Sdk`
- NDK: `...\Sdk\ndk\25.1.8937393`
- Java: `C:\Program Files\Android\Android Studio\jbr`

## 5. APK'yı oluştur

**Yol A: editörden.** Üst araç çubuğunda **Platforms > Android > ASTC** seçin, ardından **Package Project** deyin. Bir çıkış klasörü seçin.

**Yol B: tek komutla.** Proje klasöründe şunu çalıştırın:
```
PackageAndroid.bat
```
Unreal farklı bir klasöre kuruluysa önce `set UE_ROOT=D:\Epic\UE_5.4` yazın. Son sürüm için `PackageAndroid.bat Shipping` kullanın.

İlk paketleme, shader'lar derlendiği için 30–90 dakika sürebilir. Sonraki paketlemeler çok daha hızlıdır. APK şurada oluşur:
```
Build\AndroidPackage\Android_ASTC\ProjectSolano-arm64.apk
```
Dosya adı sürüme göre biraz farklı olabilir. Klasördeki `.apk` dosyasını alın.

## 6. Telefona kur

- **USB ile:** Telefonda **Geliştirici seçenekleri > USB hata ayıklama** ayarını açın ve telefonu bağlayın. Aynı klasördeki `Install_ProjectSolano-arm64.bat` dosyasını çalıştırın, ya da `adb install -r ProjectSolano-arm64.apk` komutunu kullanın.
- **Dosya olarak:** APK'yı telefona kopyalayıp açın. "Bilinmeyen kaynaklardan yükleme" uyarısı çıkarsa izin verin.

## Dokunmatik kontroller

| Kontrol | Yaya | Araçta |
|---|---|---|
| Sol çubuk | Yürü / koş | Sağa-sola direksiyon, yukarı gaz, aşağı fren ve geri vites |
| Sağ çubuk | Etrafa bak | Kamerayı çevir |
| **CAR** | Araca bin / araç kaçır | Araçtan in |
| **JUMP** / **RUN** | Zıpla / basılı tutunca koş | |
| **E-BRAKE** | | El freni (drift) |
| **HORN** | | Korna |
| **CAM** | | Takip veya kokpit kamerası |
| **RADIO** | | Radyo istasyonunu değiştir |
| **LIGHTS** | | Farlar (kapalı, kısa, uzun) |

Telefona Bluetooth oyun kumandası bağlarsanız klavye/kumanda eşlemesi de çalışır.

## Masaüstünden farklar

- Telefonlarda Lumen, donanımsal ışın izleme, Virtual Shadow Maps ve volumetrik sis çalışmaz. Unreal bunların yerine mobil renderer'ı kullanır (gerçek zamanlı gökyüzü ışığı, atmosfer, bulutlar, kademeli gölgeler). Görüntü, PC sürümünden daha sade olur.
- Performans için telefonlarda trafik yaklaşık %40'a, yaya sayısı yarıya iner. Çizim mesafesi de kısalır (`Config/Android/AndroidEngine.ini`).
- Radar sol üste, hız göstergesi alt ortaya taşınır. Sol alt ve sağ alt köşeler sanal çubuklara ayrılmıştır.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| "Android SDK not found" / platform gri görünüyor | 2. adımı tekrarlayın, bilgisayarı yeniden başlatın, 4. adımdaki yolları kontrol edin |
| Lisans hatası | Project Settings > Android > **Accept SDK License** |
| Uygulama açılırken kapanıyor | Telefon Vulkan desteklemiyor olabilir. `DefaultEngine.ini` içinde `bBuildForES31=True` yapıp yeniden paketleyin |
| Takılma veya düşük FPS | Telefon ayarlarında performans modunu açın. Gerekirse `AndroidEngine.ini` içinde `r.ViewDistanceScale` değerini düşürün |
| Araçlar görünmüyor | Vehicle paketini ekleyip `py "BuildHyperRealSolano.py"` komutunu yeniden çalıştırın, sonra yeniden paketleyin |
| Paketleme hatası | Çıktıda ilk `Error` satırını bulun. Tam günlük `Saved\Logs` klasöründedir |
