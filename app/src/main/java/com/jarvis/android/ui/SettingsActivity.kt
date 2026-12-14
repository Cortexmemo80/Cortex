package com.jarvis.android.ui

import android.Manifest
import android.app.AlarmManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.widget.ArrayAdapter
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.launch
import com.jarvis.android.JarvisApp
import com.jarvis.android.core.AppConfig
import com.jarvis.android.core.JarvisBus
import com.jarvis.android.core.MemoryManager
import com.jarvis.android.service.JarvisService
import com.jarvis.android.service.WhatsAppAccessibilityService

/** Masaustu arayuzdeki ayarlar paneli (API, ses, YouTube, hava, izinler). */
class SettingsActivity : AppCompatActivity() {

    private val permLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { refresh() }
    private lateinit var permStatus: TextView
    private lateinit var btnMic: android.widget.Button
    private lateinit var btnPause: android.widget.Button
    private lateinit var btnCam: android.widget.Button
    private lateinit var btnFlip: android.widget.Button
    private lateinit var btnScreen: android.widget.Button

    private val projectionLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        if (r.resultCode == android.app.Activity.RESULT_OK && r.data != null) {
            JarvisService.send(this, JarvisService.ACTION_SCREEN_START) {
                putExtra(JarvisService.EXTRA_RESULT_CODE, r.resultCode)
                putExtra(JarvisService.EXTRA_RESULT_DATA, r.data)
            }
        }
    }

    private fun toggleCamera() {
        val on = !JarvisBus.webcamActive.value
        if (on && ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            permLauncher.launch(arrayOf(Manifest.permission.CAMERA)); return
        }
        JarvisService.send(this, JarvisService.ACTION_WEBCAM) { putExtra(JarvisService.EXTRA_ON, on) }
    }

    private fun toggleScreen() {
        if (JarvisBus.screenShareActive.value) { JarvisService.send(this, JarvisService.ACTION_SCREEN_STOP); return }
        projectionLauncher.launch(getSystemService(android.media.projection.MediaProjectionManager::class.java).createScreenCaptureIntent())
    }

    private fun observeControls() {
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                launch { JarvisBus.muted.collect { m -> V.setActive(btnMic, m, Theme.MUTED); btnMic.text = if (m) "🔇 MIC KAPALI" else "🎙 MIC" } }
                launch { JarvisBus.paused.collect { p -> V.setActive(btnPause, p, Theme.ORANGE); btnPause.text = if (p) "▶ DEVAM" else "⏸ DURAKLAT" } }
                launch { JarvisBus.webcamActive.collect { V.setActive(btnCam, it) } }
                launch { JarvisBus.screenShareActive.collect { V.setActive(btnScreen, it); refresh() } }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Theme.BG
        window.navigationBarColor = Theme.BG
        val p = V.dp(this, 16f)
        val scroll = ScrollView(this).apply { setBackgroundColor(Theme.BG) }
        ViewCompat.setOnApplyWindowInsetsListener(scroll) { v, insets ->
            val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom); insets
        }
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(p, p, p, p) }
        scroll.addView(col)

        fun section(t: String) = col.addView(V.text(this, t, 11f, Theme.PRI, true).apply {
            letterSpacing = 0.15f; setPadding(0, p, 0, p / 3)
        })
        fun label(t: String) = col.addView(V.text(this, t, 11f, Theme.SUB).apply { setPadding(0, p / 2, 0, 4) })
        fun gap() = LinearLayout.LayoutParams(-1, -2).apply { topMargin = V.dp(this@SettingsActivity, 6f) }

        col.addView(V.text(this, "⚙ AYARLAR", 18f, Theme.PRI, true))
        col.addView(V.text(this, JarvisApp.STAMP, 10f, Theme.SUB))

        section("KONTROLLER")
        val ctl1 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val ctl2 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        fun clp() = LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(V.dp(this@SettingsActivity, 3f), 0, V.dp(this@SettingsActivity, 3f), 0) }
        btnMic = V.button(this, "🎙 MIC") { JarvisService.send(this, JarvisService.ACTION_MUTE) }
        btnPause = V.button(this, "⏸ DURAKLAT") { JarvisService.send(this, JarvisService.ACTION_PAUSE) }
        btnCam = V.button(this, "📷 KAMERA") { toggleCamera() }
        btnFlip = V.button(this, "⟲ KAMERA ÇEVİR") { JarvisService.send(this, JarvisService.ACTION_CAMERA_FLIP) }
        btnScreen = V.button(this, "🖥 EKRAN") { toggleScreen() }
        listOf(btnMic, btnPause).forEach { ctl1.addView(it, clp()) }
        listOf(btnCam, btnFlip, btnScreen).forEach { ctl2.addView(it, clp()) }
        col.addView(ctl1, gap()); col.addView(ctl2, gap())
        col.addView(V.text(this, "Ana ekranda küreye dokun: mikrofonu sustur/aç · Uzun bas: duraklat/devam · " +
            "Kamera önizlemesine dokun: kamera çevir", 10f, Theme.SUB).apply { setPadding(0, 8, 0, 0) })

        label("Yazılı komut")
        val form = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val cmd = V.input(this, "Yazılı komut gönder…")
        fun sendCmd() {
            val t = cmd.text.toString().trim()
            if (t.isEmpty()) return
            cmd.setText("")
            JarvisService.send(this, JarvisService.ACTION_TEXT) { putExtra(JarvisService.EXTRA_TEXT, t) }
            Toast.makeText(this, "Gönderildi", Toast.LENGTH_SHORT).show()
        }
        cmd.imeOptions = android.view.inputmethod.EditorInfo.IME_ACTION_SEND
        cmd.setOnEditorActionListener { _, id, _ -> if (id == android.view.inputmethod.EditorInfo.IME_ACTION_SEND) { sendCmd(); true } else false }
        form.addView(cmd, LinearLayout.LayoutParams(0, -2, 1f))
        form.addView(V.button(this, "➤") { sendCmd() }.apply { setTextColor(Theme.PRI); textSize = 16f },
            LinearLayout.LayoutParams(-2, -1).apply { leftMargin = V.dp(this@SettingsActivity, 6f) })
        col.addView(form)

        section("API")
        label("Gemini API anahtarı (zorunlu) — aistudio.google.com/apikey")
        val gem = V.input(this, "Gemini API anahtarı", password = true).apply { setText(AppConfig.get("gemini_api_key")) }
        col.addView(gem)
        label("Ses")
        val voice = Spinner(this).apply {
            adapter = ArrayAdapter(this@SettingsActivity, android.R.layout.simple_spinner_dropdown_item, AppConfig.VOICES)
            setSelection(maxOf(0, AppConfig.VOICES.indexOf(AppConfig.get("voice"))))
            background = V.box(context, Theme.PANEL, Theme.MID)
        }
        col.addView(voice)

        section("YOUTUBE")
        label("YouTube Data API anahtarı (kanal raporu için, isteğe bağlı)")
        val ytKey = V.input(this, "YouTube API anahtarı", password = true).apply { setText(AppConfig.get("youtube_api_key")) }
        col.addView(ytKey)
        label("Kanal handle'ı (örn. @kanalim)")
        val ytHandle = V.input(this, "@handle").apply { setText(AppConfig.get("youtube_channel_handle")) }
        col.addView(ytHandle)

        section("HAVA DURUMU & TAKVİM")
        label("Hava durumu konumu (boş = otomatik)")
        val loc = V.input(this, "Örn. Ankara").apply { setText(AppConfig.get("weather_location")) }
        col.addView(loc)
        label("Takvim: auto = izin varsa telefon takvimi, yoksa JARVIS yerel takvimi")
        val backends = listOf("auto", "device", "local")
        val cal = Spinner(this).apply {
            adapter = ArrayAdapter(this@SettingsActivity, android.R.layout.simple_spinner_dropdown_item, backends)
            setSelection(maxOf(0, backends.indexOf(AppConfig.get("calendar_backend"))))
            background = V.box(context, Theme.PANEL, Theme.MID)
        }
        col.addView(cal)

        col.addView(V.button(this, "💾 KAYDET") {
            val oldKey = AppConfig.get("gemini_api_key"); val oldVoice = AppConfig.get("voice")
            AppConfig.set(mapOf(
                "gemini_api_key" to gem.text.toString().trim(),
                "voice" to voice.selectedItem.toString(),
                "youtube_api_key" to ytKey.text.toString().trim(),
                "youtube_channel_handle" to ytHandle.text.toString().trim(),
                "weather_location" to loc.text.toString().trim(),
                "calendar_backend" to cal.selectedItem.toString(),
            ))
            if (oldKey != AppConfig.get("gemini_api_key") || oldVoice != AppConfig.get("voice")) {
                JarvisService.send(this, JarvisService.ACTION_RECONNECT)
            }
            Toast.makeText(this, "Kaydedildi", Toast.LENGTH_SHORT).show()
        }.apply { setTextColor(Theme.PRI); textSize = 14f }, gap())

        section("İZİNLER")
        permStatus = V.text(this, "", 11f, Theme.TEXT)
        col.addView(permStatus)
        col.addView(V.button(this, "🎙📷 Mikrofon, kamera, bildirim") {
            val l = mutableListOf(Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA)
            if (Build.VERSION.SDK_INT >= 33) l.add(Manifest.permission.POST_NOTIFICATIONS)
            permLauncher.launch(l.toTypedArray())
        }, gap())
        col.addView(V.button(this, "📅👥 Takvim ve rehber (telefon takvimi, WhatsApp kişi arama)") {
            permLauncher.launch(arrayOf(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR,
                Manifest.permission.READ_CONTACTS))
        }, gap())
        col.addView(V.button(this, "🪟 Diğer uygulamaların üzerinde göster (arka plandan uygulama açabilmek için)") {
            startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
        }, gap())
        col.addView(V.button(this, "♿ Erişilebilirlik: WhatsApp otomatik gönderim") {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }, gap())
        col.addView(V.button(this, "📊 Kullanım erişimi (ekran analizinde açık uygulamanın adı)") {
            startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
        }, gap())
        if (Build.VERSION.SDK_INT >= 31) col.addView(V.button(this, "⏰ Tam zamanlı alarm (anımsatıcılar dakikasında çalsın)") {
            startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName")))
        }, gap())
        col.addView(V.button(this, "🔋 Pil optimizasyonunu kapat (arka planda kopmasın)") {
            @Suppress("BatteryLife")
            startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
        }, gap())

        section("HAFIZA")
        col.addView(V.button(this, "🧠 Hafızayı göster") {
            val t = MemoryManager.formatForPrompt().ifEmpty { "Hafıza boş." }
            androidx.appcompat.app.AlertDialog.Builder(this).setTitle("Hafıza").setMessage(t).setPositiveButton("Tamam", null).show()
        }, gap())

        section("GÜNLÜK")
        col.addView(V.button(this, "📜 Günlüğü göster") {
            val t = JarvisBus.logs.value.takeLast(60).joinToString("\n\n") { it.text }.ifEmpty { "Günlük boş." }
            androidx.appcompat.app.AlertDialog.Builder(this).setTitle("Günlük").setMessage(t)
                .setPositiveButton("Tamam", null)
                .setNeutralButton("Temizle") { _, _ -> JarvisBus.clearLogs() }.show()
        }, gap())

        section("JARVIS")
        col.addView(V.button(this, "⟳ Yeniden bağlan") { JarvisService.send(this, JarvisService.ACTION_RECONNECT) }, gap())
        col.addView(V.button(this, "⏻ JARVIS'i tamamen kapat") {
            JarvisService.send(this, JarvisService.ACTION_STOP); finishAffinity()
        }.apply { setTextColor(Theme.RED) }, gap())
        col.addView(V.text(this, "\nİpucu: Bildirimdeki düğmelerle JARVIS'i başka uygulamadayken de susturabilir veya duraklatabilirsin.",
            10f, Theme.SUB).apply { gravity = Gravity.START })

        setContentView(scroll)
        observeControls()
    }

    override fun onResume() { super.onResume(); refresh() }

    private fun refresh() {
        fun g(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED
        fun m(ok: Boolean) = if (ok) "✓" else "✗"
        val pm = getSystemService(PowerManager::class.java)
        val exact = if (Build.VERSION.SDK_INT >= 31) getSystemService(AlarmManager::class.java).canScheduleExactAlarms() else true
        permStatus.text = listOf(
            "${m(g(Manifest.permission.RECORD_AUDIO))} Mikrofon",
            "${m(g(Manifest.permission.CAMERA))} Kamera",
            "${m(Build.VERSION.SDK_INT < 33 || g(Manifest.permission.POST_NOTIFICATIONS))} Bildirim",
            "${m(g(Manifest.permission.READ_CALENDAR) && g(Manifest.permission.WRITE_CALENDAR))} Takvim",
            "${m(g(Manifest.permission.READ_CONTACTS))} Rehber",
            "${m(Settings.canDrawOverlays(this))} Diğer uygulamaların üzerinde",
            "${m(WhatsAppAccessibilityService.isRunning)} Erişilebilirlik (WhatsApp gönder)",
            "${m(exact)} Tam zamanlı alarm",
            "${m(pm.isIgnoringBatteryOptimizations(packageName))} Pil optimizasyonu kapalı",
            "${m(JarvisBus.screenShareActive.value)} Ekran paylaşımı (KONTROLLER > EKRAN)",
        ).joinToString("\n")
        permStatus.visibility = View.VISIBLE
    }
}
