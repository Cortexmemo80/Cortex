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
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.jarvis.android.JarvisApp
import com.jarvis.android.core.AppConfig
import com.jarvis.android.core.JarvisBus
import com.jarvis.android.core.MemoryManager
import com.jarvis.android.service.JarvisService
import com.jarvis.android.service.WhatsAppAccessibilityService
import kotlinx.coroutines.launch

/**
 * Kategorili ayarlar. Ana sayfa kategori listesidir; her kategori kendi
 * sayfasinda acilir (ayni aktivite, EXTRA_CAT ile).
 */
class SettingsActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_CAT = "cat"

        private data class Cat(val id: String, val icon: String, val title: String, val desc: String)

        private val CATS = listOf(
            Cat("voice", "🔊", "Ses", "JARVIS'in konuşma sesi"),
            Cat("weather", "🌤", "Hava Durumu", "Konum (boş = otomatik)"),
            Cat("calendar", "📅", "Takvim", "Telefon takvimi veya JARVIS yerel takvimi"),
            Cat("youtube", "▶", "YouTube", "Kanal raporu için API anahtarı ve kanal"),
            Cat("perms", "🔐", "İzinler", "Mikrofon, kamera, takvim, rehber, ekran paylaşımı…"),
            Cat("memory", "🧠", "Hafıza & Günlük", "JARVIS'in hatırladıkları ve geçmiş"),
            Cat("jarvis", "⏻", "JARVIS", "Yeniden bağlan, kapat, kullanım ipuçları"),
        )
    }

    private val permLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { refresh() }
    private val projectionLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        if (r.resultCode == android.app.Activity.RESULT_OK && r.data != null) {
            JarvisService.send(this, JarvisService.ACTION_SCREEN_START) {
                putExtra(JarvisService.EXTRA_RESULT_CODE, r.resultCode)
                putExtra(JarvisService.EXTRA_RESULT_DATA, r.data)
            }
        }
    }

    private var permStatus: TextView? = null
    private lateinit var col: LinearLayout
    private var pad = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        AppConfig.init(this)
        @Suppress("DEPRECATION") run { window.statusBarColor = Theme.BG; window.navigationBarColor = Theme.BG }
        pad = V.dp(this, 16f)
        val scroll = ScrollView(this).apply { setBackgroundColor(Theme.BG) }
        ViewCompat.setOnApplyWindowInsetsListener(scroll) { v, insets ->
            val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom); insets
        }
        col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(pad, pad, pad, pad) }
        scroll.addView(col)

        when (intent.getStringExtra(EXTRA_CAT)) {
            "voice" -> pageVoice()
            "weather" -> pageWeather()
            "calendar" -> pageCalendar()
            "youtube" -> pageYoutube()
            "perms" -> pagePerms()
            "memory" -> pageMemory()
            "jarvis" -> pageJarvis()
            else -> pageRoot()
        }
        setContentView(scroll)
    }

    // ── Yardimcilar ───────────────────────────────────────────────────────
    private fun title(icon: String, t: String) {
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        if (intent.getStringExtra(EXTRA_CAT) != null) {
            row.addView(V.text(this, "‹", 26f, Theme.PRI, true).apply {
                setPadding(0, 0, pad, 0); setOnClickListener { finish() }
            })
        }
        row.addView(V.text(this, "$icon  $t", 18f, Theme.PRI, true))
        col.addView(row, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = pad / 2 })
    }

    private fun label(t: String) = col.addView(V.text(this, t, 11f, Theme.SUB).apply { setPadding(0, pad / 2, 0, 4) })
    private fun gap() = LinearLayout.LayoutParams(-1, -2).apply { topMargin = V.dp(this@SettingsActivity, 8f) }
    private fun add(v: View) = col.addView(v, gap())

    private fun spinner(items: List<String>, current: String) = Spinner(this).apply {
        adapter = ArrayAdapter(this@SettingsActivity, android.R.layout.simple_spinner_dropdown_item, items)
        setSelection(maxOf(0, items.indexOf(current)))
        background = V.box(context, Theme.PANEL, Theme.MID)
    }

    private fun saveButton(onSave: () -> Unit) = add(V.button(this, "💾 KAYDET") {
        onSave(); Toast.makeText(this, "Kaydedildi", Toast.LENGTH_SHORT).show()
    }.apply { setTextColor(Theme.PRI); textSize = 14f })

    // ── Ana sayfa: kategori listesi ───────────────────────────────────────
    private fun pageRoot() {
        title("⚙", "AYARLAR")
        for (c in CATS) {
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
                background = V.box(context, Theme.PANEL, Theme.DIM, 6f)
                setPadding(pad, pad * 3 / 4, pad, pad * 3 / 4)
                isClickable = true
                setOnClickListener {
                    startActivity(Intent(this@SettingsActivity, SettingsActivity::class.java).putExtra(EXTRA_CAT, c.id))
                }
            }
            card.addView(V.text(this, c.icon, 20f, Theme.PRI).apply { setPadding(0, 0, pad, 0) })
            val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
            texts.addView(V.text(this, c.title, 14f, Theme.TEXT, true))
            texts.addView(V.text(this, c.desc, 10f, Theme.SUB))
            card.addView(texts, LinearLayout.LayoutParams(0, -2, 1f))
            card.addView(V.text(this, "›", 20f, Theme.SUB))
            add(card)
        }
        col.addView(V.text(this, "\n${JarvisApp.STAMP}", 10f, Theme.SUB).apply { gravity = Gravity.CENTER },
            LinearLayout.LayoutParams(-1, -2))
    }

    // ── Kategoriler ───────────────────────────────────────────────────────
    private fun pageVoice() {
        title("🔊", "Ses")
        label("JARVIS'in sesi")
        val voice = spinner(AppConfig.VOICES, AppConfig.get("voice"))
        col.addView(voice)
        saveButton {
            val old = AppConfig.get("voice")
            AppConfig.set(mapOf("voice" to voice.selectedItem.toString()))
            if (old != AppConfig.get("voice")) JarvisService.send(this, JarvisService.ACTION_RECONNECT)
        }
    }

    private fun pageWeather() {
        title("🌤", "Hava Durumu")
        label("Hava durumu konumu (boş = bulunduğun şehir otomatik bulunur)")
        val loc = V.input(this, "Örn. Ankara").apply { setText(AppConfig.get("weather_location")) }
        col.addView(loc)
        saveButton { AppConfig.set(mapOf("weather_location" to loc.text.toString().trim())) }
    }

    private fun pageCalendar() {
        title("📅", "Takvim")
        label("auto = takvim izni varsa telefon takvimi, yoksa JARVIS yerel takvimi\n" +
            "device = her zaman telefon takvimi · local = her zaman JARVIS yerel takvimi")
        val backends = listOf("auto", "device", "local")
        val cal = spinner(backends, AppConfig.get("calendar_backend"))
        col.addView(cal)
        saveButton { AppConfig.set(mapOf("calendar_backend" to cal.selectedItem.toString())) }
        add(V.button(this, "📅 Takvim iznini ver") {
            permLauncher.launch(arrayOf(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR))
        })
    }

    private fun pageYoutube() {
        title("▶", "YouTube")
        label("YouTube Data API anahtarı (kanal raporu için, isteğe bağlı)")
        val ytKey = V.input(this, "YouTube API anahtarı", password = true).apply { setText(AppConfig.get("youtube_api_key")) }
        col.addView(ytKey)
        label("Kanal handle'ı (örn. @kanalim)")
        val ytHandle = V.input(this, "@handle").apply { setText(AppConfig.get("youtube_channel_handle")) }
        col.addView(ytHandle)
        saveButton {
            AppConfig.set(mapOf(
                "youtube_api_key" to ytKey.text.toString().trim(),
                "youtube_channel_handle" to ytHandle.text.toString().trim(),
            ))
        }
    }

    private fun pagePerms() {
        title("🔐", "İzinler")
        permStatus = V.text(this, "", 11f, Theme.TEXT)
        col.addView(permStatus)
        add(V.button(this, "🎙📷 Mikrofon, kamera, bildirim") {
            val l = mutableListOf(Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA)
            if (Build.VERSION.SDK_INT >= 33) l.add(Manifest.permission.POST_NOTIFICATIONS)
            permLauncher.launch(l.toTypedArray())
        })
        add(V.button(this, "📅👥 Takvim ve rehber (telefon takvimi, WhatsApp kişi arama)") {
            permLauncher.launch(arrayOf(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR,
                Manifest.permission.READ_CONTACTS))
        })
        val screenBtn = V.button(this, "🖥 Ekran paylaşımı (\"ekranda ne var?\" için)") {
            if (JarvisBus.screenShareActive.value) JarvisService.send(this, JarvisService.ACTION_SCREEN_STOP)
            else projectionLauncher.launch(getSystemService(android.media.projection.MediaProjectionManager::class.java)
                .createScreenCaptureIntent())
        }
        add(screenBtn)
        add(V.button(this, "🪟 Diğer uygulamaların üzerinde göster (arka plandan uygulama açabilmek için)") {
            startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
        })
        add(V.button(this, "♿ Erişilebilirlik: WhatsApp otomatik gönderim") {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        })
        add(V.button(this, "📊 Kullanım erişimi (ekran analizinde açık uygulamanın adı)") {
            startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
        })
        if (Build.VERSION.SDK_INT >= 31) add(V.button(this, "⏰ Tam zamanlı alarm (anımsatıcılar dakikasında çalsın)") {
            startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName")))
        })
        add(V.button(this, "🔋 Pil optimizasyonunu kapat (arka planda kopmasın)") {
            @Suppress("BatteryLife")
            startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
        })
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                JarvisBus.screenShareActive.collect { on ->
                    V.setActive(screenBtn, on)
                    screenBtn.text = if (on) "🖥 Ekran paylaşımı AÇIK — durdurmak için dokun" else "🖥 Ekran paylaşımı (\"ekranda ne var?\" için)"
                    refresh()
                }
            }
        }
    }

    private fun pageMemory() {
        title("🧠", "Hafıza & Günlük")
        add(V.button(this, "🧠 Hafızayı göster") {
            val t = MemoryManager.formatForPrompt().ifEmpty { "Hafıza boş." }
            AlertDialog.Builder(this).setTitle("Hafıza").setMessage(t).setPositiveButton("Tamam", null).show()
        })
        add(V.button(this, "📜 Günlüğü göster") {
            val t = JarvisBus.logs.value.takeLast(60).joinToString("\n\n") { it.text }.ifEmpty { "Günlük boş." }
            AlertDialog.Builder(this).setTitle("Günlük").setMessage(t)
                .setPositiveButton("Tamam", null)
                .setNeutralButton("Temizle") { _, _ -> JarvisBus.clearLogs() }.show()
        })
        col.addView(V.text(this, "\nBir bilgiyi unutturmak için JARVIS'e söylemen yeterli: \"bunu hafızandan sil\".",
            10f, Theme.SUB))
    }

    private fun pageJarvis() {
        title("⏻", "JARVIS")
        add(V.button(this, "⟳ Yeniden bağlan") { JarvisService.send(this, JarvisService.ACTION_RECONNECT) })
        add(V.button(this, "⏻ JARVIS'i tamamen kapat") {
            JarvisService.send(this, JarvisService.ACTION_STOP); finishAffinity()
        }.apply { setTextColor(Theme.RED) })
        label("Kullanım")
        col.addView(V.text(this,
            "• Küreye dokun: mikrofonu sustur/aç\n" +
            "• Küreye uzun bas: duraklat/devam\n" +
            "• Durum yazısına (DİNLİYOR) dokun: yazılı komut gönder\n" +
            "• \"Kameraya bak\" / \"kamerayı kapat\": kamera\n" +
            "• Kamera önizlemesine dokun: ön/arka kamera\n" +
            "• \"Ekranda ne var?\": ekran paylaşımı kapalıysa JARVIS izin ister\n" +
            "• Bildirimdeki düğmeler: başka uygulamadayken sustur/duraklat/kapat",
            11f, Theme.TEXT))
        col.addView(V.text(this, "\n${JarvisApp.STAMP}", 10f, Theme.SUB))
    }

    override fun onResume() { super.onResume(); refresh() }

    private fun refresh() {
        val ps = permStatus ?: return
        fun g(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED
        fun m(ok: Boolean) = if (ok) "✓" else "✗"
        val pm = getSystemService(PowerManager::class.java)
        val exact = if (Build.VERSION.SDK_INT >= 31) getSystemService(AlarmManager::class.java).canScheduleExactAlarms() else true
        ps.text = listOf(
            "${m(g(Manifest.permission.RECORD_AUDIO))} Mikrofon",
            "${m(g(Manifest.permission.CAMERA))} Kamera",
            "${m(Build.VERSION.SDK_INT < 33 || g(Manifest.permission.POST_NOTIFICATIONS))} Bildirim",
            "${m(g(Manifest.permission.READ_CALENDAR) && g(Manifest.permission.WRITE_CALENDAR))} Takvim",
            "${m(g(Manifest.permission.READ_CONTACTS))} Rehber",
            "${m(JarvisBus.screenShareActive.value)} Ekran paylaşımı",
            "${m(Settings.canDrawOverlays(this))} Diğer uygulamaların üzerinde",
            "${m(WhatsAppAccessibilityService.isRunning)} Erişilebilirlik (WhatsApp gönder)",
            "${m(exact)} Tam zamanlı alarm",
            "${m(pm.isIgnoringBatteryOptimizations(packageName))} Pil optimizasyonu kapalı",
        ).joinToString("\n")
    }
}
