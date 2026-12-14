import java.util.Properties

// Gomulu Gemini anahtari: local.properties (git'e GITMEZ) icindeki
// gemini.api.key veya GEMINI_API_KEY ortam degiskeni. Depoya asla yazilmaz.
val localProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
val embeddedGeminiKey: String =
    (localProps.getProperty("gemini.api.key") ?: System.getenv("GEMINI_API_KEY") ?: "").trim()
// Hesap sunucusu (server/api.php'nin https adresi). Bos ise uygulamada girilir.
val accountServerUrl: String =
    (localProps.getProperty("account.server.url") ?: System.getenv("JARVIS_ACCOUNT_SERVER") ?: "").trim()

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.jarvis.android"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.jarvis.android"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "3.2-android"
        buildConfigField("String", "EMBEDDED_GEMINI_KEY", "\"$embeddedGeminiKey\"")
        buildConfigField("String", "ACCOUNT_SERVER_URL", "\"$accountServerUrl\"")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Kolay kurulum icin release de debug anahtariyla imzalanir.
            // Play Store'a yuklemek istersen kendi anahtarini tanimla.
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.lifecycle:lifecycle-service:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")

    val camerax = "1.4.1"
    implementation("androidx.camera:camera-core:$camerax")
    implementation("androidx.camera:camera-camera2:$camerax")
    implementation("androidx.camera:camera-lifecycle:$camerax")
}
