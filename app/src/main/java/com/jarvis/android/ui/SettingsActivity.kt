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
            Cat("general", "🎛", "Ses, Hava Durumu & Takvim", "Konuşma sesi, hava konumu, takvim seçimi"),
            Cat("perms", "🔐", "İzinler", "Tek dokunuşla tüm izinleri ver"),
            Cat("accounts", "🔗", "Hesapları bağla", "TikTok, Instagram, YouTube, WhatsApp, Telegram, Gmail"),
            Cat("memory", "🧠", "Hafıza & Günlük", "JARVIS'in hatırladıkları ve geçmiş"),
            Cat("jarvis", "⏻", "JARVIS", "Yeniden bağlan, kapat, kullanım ipuçları"),
        )
    }

    private val permLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        refresh()
        if (flowActive) continueFlow()
    }

    // ── Tek dugmeyle tum izinler ──────────────────────────────────────────
    private var flowActive = false
    private var awaitingSpecial = false
    private val attempted = mutableSetOf<String>()
    private var permsDesc: TextView? = null

    private fun g(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED

    private fun runtimePerms(): List<String> {
        val l = mutableListOf(Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA,
            Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR, Manifest.permission.READ_CONTACTS)
        if (Build.VERSION.SDK_INT >= 33) l.add(Manifest.permission.POST_NOTIFICATIONS)
        return l
    }

    private fun usageGranted(): Boolean = try {
        val ops = getSystemService(android.app.AppOpsManager::class.java)
        val mode = if (Build.VERSION.SDK_INT >= 29)
            ops.unsafeCheckOpNoThrow(android.app.AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), packageName)
        else @Suppress("DEPRECATION") ops.checkOpNoThrow(android.app.AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), packageName)
        mode == android.app.AppOpsManager.MODE_ALLOWED
    } catch (_: Exception) { false }

    private data class Special(val name: String, val hint: String, val granted: () -> Boolean, val open: () -> Unit)

    private fun specials(): List<Special> {
        val l = mutableListOf(
            Special("overlay", "\"JARVIS\" için izni aç, sonra geri dön", { Settings.canDrawOverlays(this) }) {
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            },
            Special("accessibility", "Yüklü uygulamalar > \"JARVIS — Bağlı hesaplarda benim yerime yaz\" > Aç, sonra geri dön",
                { WhatsAppAccessibilityService.isRunning }) {
                startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            },
            Special("usage", "Listeden JARVIS'i bul ve izin ver, sonra geri dön", { usageGranted() }) {
                startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
            },
        )
        if (Build.VERSION.SDK_INT >= 31) l.add(Special("alarm", "İzni aç, sonra geri dön",
            { getSystemService(AlarmManager::class.java).canScheduleExactAlarms() }) {
            startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName")))
        })
        l.add(Special("battery", "\"İzin ver\" de", { getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName) }) {
            @Suppress("BatteryLife")
            startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
        })
        return l
    }

    private fun startPermFlow() {
        flowActive = true
        attempted.clear()
        val missing = runtimePerms().filter { !g(it) }
        if (missing.isNotEmpty()) permLauncher.launch(missing.toTypedArray()) else continueFlow()
    }

    private fun continueFlow() {
        val next = specials().firstOrNull { !it.granted() && it.name !in attempted }
        if (next == null) {
            flowActive = false
            refresh()
            val (ok, total) = permCount()
            Toast.makeText(this, if (ok == total) "Tüm izinler tamam ✓" else "$ok/$total izin verildi", Toast.LENGTH_LONG).show()
            return
        }
        attempted.add(next.name)
        awaitingSpecial = true
        Toast.makeText(this, next.hint, Toast.LENGTH_LONG).show()
        try { next.open() } catch (_: Exception) { awaitingSpecial = false; continueFlow() }
    }

    private fun permCount(): Pair<Int, Int> {
        val rt = runtimePerms()
        val sp = specials()
        return (rt.count { g(it) } + sp.count { it.granted() }) to (rt.size + sp.size)
    }
    private val projectionLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        if (r.resultCode == android.app.Activity.RESULT_OK && r.data != null) {
            JarvisService.send(this, JarvisService.ACTION_SCREEN_START) {
                putExtra(JarvisService.EXTRA_RESULT_CODE, r.resultCode)
                putExtra(JarvisService.EXTRA_RESULT_DATA, r.data)
            }
        }
    }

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
            "general" -> pageGeneral()
            "accounts" -> pageAccounts()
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
                    if (c.id == "perms") startPermFlow()
                    else startActivity(Intent(this@SettingsActivity, SettingsActivity::class.java).putExtra(EXTRA_CAT, c.id))
                }
            }
            card.addView(V.text(this, c.icon, 20f, Theme.PRI).apply { setPadding(0, 0, pad, 0) })
            val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
            texts.addView(V.text(this, c.title, 14f, Theme.TEXT, true))
            val desc = V.text(this, c.desc, 10f, Theme.SUB)
            if (c.id == "perms") permsDesc = desc
            texts.addView(desc)
            card.addView(texts, LinearLayout.LayoutParams(0, -2, 1f))
            card.addView(V.text(this, "›", 20f, Theme.SUB))
            add(card)
        }
        col.addView(V.text(this, "\n${JarvisApp.STAMP}", 10f, Theme.SUB).apply { gravity = Gravity.CENTER },
            LinearLayout.LayoutParams(-1, -2))
    }

    // ── Kategoriler ───────────────────────────────────────────────────────
    private fun pageGeneral() {
        title("🎛", "Ses, Hava Durumu & Takvim")

        label("🔊 JARVIS'in sesi")
        val voice = spinner(AppConfig.VOICES, AppConfig.get("voice"))
        col.addView(voice)

        label("🌤 Hava durumu konumu (boş = bulunduğun şehir otomatik bulunur)")
        val loc = V.input(this, "Örn. Ankara").apply { setText(AppConfig.get("weather_location")) }
        col.addView(loc)

        label("📅 Takvim — auto: izin varsa telefon takvimi, yoksa JARVIS yerel takvimi · " +
            "device: her zaman telefon takvimi · local: her zaman JARVIS yerel takvimi")
        val backends = listOf("auto", "device", "local")
        val cal = spinner(backends, AppConfig.get("calendar_backend"))
        col.addView(cal)

        saveButton {
            val old = AppConfig.get("voice")
            AppConfig.set(mapOf(
                "voice" to voice.selectedItem.toString(),
                "weather_location" to loc.text.toString().trim(),
                "calendar_backend" to cal.selectedItem.toString(),
            ))
            if (old != AppConfig.get("voice")) JarvisService.send(this, JarvisService.ACTION_RECONNECT)
        }
        add(V.button(this, "📅 Takvim iznini ver") {
            permLauncher.launch(arrayOf(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR))
        })
    }

    private fun pageAccounts() {
        title("🔗", "Hesapları bağla")
        col.addView(V.text(this,
            "JARVIS bağladığın uygulamalarda senin yerine mesaj yazar ve gönderir. Şifre istemez, hiçbir " +
            "giriş bilgisini saklamaz: telefondaki uygulamayı (senin oturumunla) kullanır.\n" +
            "Örnek: \"Ahmet'e Instagram'dan 'akşam görüşelim' yaz gönder\", \"Ayşe'ye mail at: rapor hazır\".",
            11f, Theme.SUB))
        accountRows.clear()
        for (pl in com.jarvis.android.tools.Social.PLATFORMS) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
                background = V.box(context, Theme.PANEL, Theme.DIM, 6f)
                setPadding(pad, pad * 3 / 4, pad / 2, pad * 3 / 4)
            }
            row.addView(V.text(this, pl.icon, 20f, Theme.PRI).apply { setPadding(0, 0, pad, 0) })
            val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
            texts.addView(V.text(this, pl.name, 14f, Theme.TEXT, true))
            val st = V.text(this, "", 10f, Theme.SUB)
            texts.addView(st)
            row.addView(texts, LinearLayout.LayoutParams(0, -2, 1f))
            val btn = V.button(this, "") { onAccountTap(pl) }
            row.addView(btn)
            add(row)
            accountRows.add(Triple(pl, st, btn))
        }
        col.addView(V.text(this, "\nYazma/gönderme için 🔐 İzinler'deki Erişilebilirlik izni gerekir. " +
            "Uygulamaların arayüzü değişirse otomatik gönderim başarısız olabilir; o zaman JARVIS mesajı panoya " +
            "kopyalar, yapıştırıp gönderirsin.", 10f, Theme.SUB))
        refreshAccounts()
    }

    private val accountRows = mutableListOf<Triple<com.jarvis.android.tools.Social.Platform, TextView, android.widget.Button>>()

    private fun refreshAccounts() {
        for ((pl, st, btn) in accountRows) {
            val pkg = com.jarvis.android.tools.Social.installedPackage(this, pl)
            val linked = com.jarvis.android.tools.Social.isLinked(pl)
            when {
                pkg == null -> { st.text = "Yüklü değil · ${pl.what}"; btn.text = "YÜKLE"; V.setActive(btn, false) }
                linked -> {
                    st.text = "✓ Bağlı · ${pl.what}" + if (!WhatsAppAccessibilityService.isRunning) " · Erişilebilirlik kapalı!" else ""
                    btn.text = "KALDIR"; V.setActive(btn, true, Theme.GREEN)
                }
                else -> { st.text = "Bağlı değil · ${pl.what}"; btn.text = "BAĞLA"; V.setActive(btn, false) }
            }
        }
    }

    private fun onAccountTap(pl: com.jarvis.android.tools.Social.Platform) {
        val social = com.jarvis.android.tools.Social
        val pkg = social.installedPackage(this, pl)
        if (pkg == null) {
            try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=${pl.packages.first()}"))) }
            catch (_: Exception) { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=${pl.packages.first()}"))) }
            return
        }
        if (social.isLinked(pl)) {
            social.setLinked(pl, false); refreshAccounts()
            Toast.makeText(this, "${pl.name} bağlantısı kaldırıldı", Toast.LENGTH_SHORT).show()
            return
        }
        AlertDialog.Builder(this)
            .setTitle("${pl.icon} ${pl.name} bağla")
            .setMessage("JARVIS, ${pl.name} uygulamasında senin yerine yazabilecek ve gönderebilecek.\n\n" +
                "1) ${pl.name} açılacak — hesabına giriş yapılı olduğundan emin ol.\n" +
                (if (!WhatsAppAccessibilityService.isRunning) "2) Sonra 🔐 İzinler'e dokunup Erişilebilirlik iznini ver.\n" else "") +
                "\nŞifren istenmez ve saklanmaz.")
            .setPositiveButton("Bağla") { _, _ ->
                social.setLinked(pl, true)
                refreshAccounts()
                packageManager.getLaunchIntentForPackage(pkg)?.let { startActivity(it) }
            }
            .setNegativeButton("Vazgeç", null)
            .show()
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
        add(V.button(this, "🖥 Ekran paylaşımını başlat / durdur") {
            if (JarvisBus.screenShareActive.value) {
                JarvisService.send(this, JarvisService.ACTION_SCREEN_STOP)
                Toast.makeText(this, "Ekran paylaşımı durduruldu", Toast.LENGTH_SHORT).show()
            } else projectionLauncher.launch(getSystemService(android.media.projection.MediaProjectionManager::class.java)
                .createScreenCaptureIntent())
        })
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

    override fun onResume() {
        super.onResume()
        refresh()
        if (flowActive && awaitingSpecial) { awaitingSpecial = false; continueFlow() }
    }

    private fun refresh() {
        permsDesc?.let { d ->
            val (ok, total) = permCount()
            d.text = if (ok == total) "✓ Tüm izinler verildi ($ok/$total)" else "$ok/$total izin verildi — hepsini vermek için dokun"
            d.setTextColor(if (ok == total) Theme.GREEN else Theme.SUB)
        }
        if (accountRows.isNotEmpty()) refreshAccounts()
    }
}
