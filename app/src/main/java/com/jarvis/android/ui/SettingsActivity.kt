package com.jarvis.android.ui

import android.Manifest
import android.app.AlarmManager
import android.content.Intent
import android.graphics.Color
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
import com.jarvis.android.core.Account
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
        const val EXTRA_REGISTER = "register"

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
            "login" -> pageLogin()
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
        onSave(); Account.schedulePush(); Toast.makeText(this, "Kaydedildi", Toast.LENGTH_SHORT).show()
    }.apply { setTextColor(Theme.PRI); textSize = 14f })

    // ── Ana sayfa: kategori listesi ───────────────────────────────────────
    private fun pageRoot() {
        title("⚙", "AYARLAR")
        accountBox = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        col.addView(accountBox, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = pad / 2 })
        renderAccountCard()
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                launch { Account.user.collect { renderAccountCard() } }
                launch { Account.syncStatus.collect { s -> syncLine?.text = s.ifBlank { "Bulut eşitleme açık" } } }
            }
        }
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

    // ── Hesap kutusu ──────────────────────────────────────────────────────
    private var accountBox: LinearLayout? = null
    private var syncLine: TextView? = null

    private fun openLogin(register: Boolean = false) = startActivity(
        Intent(this, SettingsActivity::class.java).putExtra(EXTRA_CAT, "login").putExtra(EXTRA_REGISTER, register))

    private fun renderAccountCard() {
        val box = accountBox ?: return
        box.removeAllViews()
        syncLine = null
        val u = Account.user.value
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = V.box(context, Color.parseColor("#051717"), if (u != null) Theme.MID else Theme.DIM, 12f)
            setPadding(pad, pad, pad, pad)
        }
        val top = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        top.addView(V.avatar(this, u?.name ?: ""))
        val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(pad * 3 / 4, 0, 0, 0) }
        if (u != null) {
            texts.addView(V.text(this, u.name.ifBlank { "JARVIS kullanıcısı" }, 16f, Theme.YOU, true))
            texts.addView(V.text(this, u.email, 11f, Theme.SUB))
            val st = V.text(this, Account.syncStatus.value.ifBlank { "Bulut eşitleme açık" }, 10f, Theme.GREEN)
                .apply { setPadding(0, V.dp(context, 4f), 0, 0) }
            syncLine = st
            texts.addView(st)
        } else {
            texts.addView(V.text(this, "JARVIS Hesabı", 16f, Theme.YOU, true))
            texts.addView(V.text(this, "Giriş yap; hafızan, günlüğün, kişilerin ve\nayarların hesabına kaydedilsin.", 10f, Theme.SUB))
        }
        top.addView(texts, LinearLayout.LayoutParams(0, -2, 1f))
        card.addView(top)

        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val lp = { w: Float -> LinearLayout.LayoutParams(0, -2, w).apply { topMargin = pad * 3 / 4 } }
        if (u != null) {
            actions.addView(V.button(this, "⟳  Şimdi eşitle") { runAccount { Account.syncNow() } }
                .apply { setTextColor(Theme.PRI) }, lp(1f).apply { marginEnd = pad / 2 })
            actions.addView(V.button(this, "Çıkış yap") {
                AlertDialog.Builder(this).setTitle("Çıkış yap")
                    .setMessage("Hesabından çıkılsın mı? Telefondaki hafıza silinmez.")
                    .setPositiveButton("Çıkış yap") { _, _ -> runAccount { Account.logout() } }
                    .setNegativeButton("Vazgeç", null).show()
            }.apply { setTextColor(Theme.RED) }, lp(1f))
            card.addView(actions)
            card.addView(V.text(this, "🔑  Kurtarma kodu", 11f, Theme.PRI).apply {
                gravity = Gravity.CENTER; setPadding(0, pad * 3 / 4, 0, 0)
                setOnClickListener { showRecoveryMenu(u.email) }
            }, LinearLayout.LayoutParams(-1, -2))
        } else {
            card.addView(V.primary(this, "GİRİŞ YAP") { openLogin() }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = pad })
            card.addView(V.text(this, "Hesabın yok mu?  Kayıt ol ›", 11f, Theme.PRI).apply {
                gravity = Gravity.CENTER; setPadding(0, pad * 3 / 4, 0, 0)
                setOnClickListener { openLogin(register = true) }
            }, LinearLayout.LayoutParams(-1, -2))
        }
        box.addView(card)
    }

    private fun showRecoveryMenu(email: String) {
        val stored = Account.storedRecovery(email)
        AlertDialog.Builder(this).setTitle("🔑 Kurtarma kodu")
            .setMessage(if (stored.isNotBlank()) "Bu telefondaki kodun:\n\n$stored\n\nŞifreni unutursan giriş ekranındaki " +
                "\"Şifremi unuttum\" ile bu kodla yeni şifre belirlersin."
                else "Bu telefonda kayıtlı kurtarma kodun yok. Yeni bir kod oluştur ve güvenli bir yere yaz.")
            .setPositiveButton("Yeni kod oluştur") { _, _ ->
                lifecycleScope.launch {
                    val r = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { Account.newRecoveryCode() }
                    if (r.ok && r.recoveryCode != null) showRecoveryCode(r.recoveryCode, null)
                    else Toast.makeText(this@SettingsActivity, r.message, Toast.LENGTH_LONG).show()
                }
            }
            .apply { if (stored.isNotBlank()) setNeutralButton("Kopyala") { _, _ -> copyText(stored) } }
            .setNegativeButton("Kapat", null).show()
    }

    private fun copyText(t: String) {
        getSystemService(android.content.ClipboardManager::class.java)
            .setPrimaryClip(android.content.ClipData.newPlainText("JARVIS kurtarma kodu", t))
        Toast.makeText(this, "Kopyalandı", Toast.LENGTH_SHORT).show()
    }

    /** Yeni kurtarma kodunu gosterir; kapatilinca [after] calisir. */
    private fun showRecoveryCode(code: String, after: (() -> Unit)?) {
        val v = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(pad, pad / 2, pad, 0) }
        v.addView(V.text(this, "Şifreni unutursan bu kodla yeni şifre belirlersin. Ekran görüntüsü al ya da bir yere yaz. " +
            "Kod tek kullanımlıktır; kullanınca yenisi verilir.", 12f, Theme.SUB))
        v.addView(V.text(this, code, 22f, Theme.PRI, true).apply {
            gravity = Gravity.CENTER; setPadding(0, pad, 0, pad); setTextIsSelectable(true)
        })
        AlertDialog.Builder(this).setTitle("🔑 Kurtarma kodun").setView(v).setCancelable(false)
            .setNeutralButton("Kopyala") { _, _ -> copyText(code); after?.invoke() }
            .setPositiveButton("Kaydettim") { _, _ -> after?.invoke() }
            .show()
    }

    private fun runAccount(block: () -> Account.Result) {
        Toast.makeText(this, "Lütfen bekle…", Toast.LENGTH_SHORT).show()
        lifecycleScope.launch {
            val r = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { block() }
            Toast.makeText(this@SettingsActivity, r.message, Toast.LENGTH_LONG).show()
            renderAccountCard()
        }
    }

    // ── Giris / Kayit sayfasi ─────────────────────────────────────────────
    private fun pageLogin() {
        var register = intent.getBooleanExtra(EXTRA_REGISTER, false)
        col.removeAllViews()
        col.addView(V.text(this, "‹", 26f, Theme.PRI, true).apply { setOnClickListener { finish() } })
        col.addView(V.avatar(this, "", 72f).apply { text = "J"; textSize = 30f },
            LinearLayout.LayoutParams(V.dp(this, 72f), V.dp(this, 72f)).apply { gravity = Gravity.CENTER_HORIZONTAL; topMargin = pad })
        col.addView(V.text(this, "JARVIS", 26f, Theme.PRI, true).apply { gravity = Gravity.CENTER; letterSpacing = 0.3f },
            LinearLayout.LayoutParams(-1, -2).apply { topMargin = pad / 2 })
        val subtitle = V.text(this, "", 12f, Theme.SUB).apply { gravity = Gravity.CENTER }
        col.addView(subtitle, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = pad })

        // Giris | Kayit sekmesi
        val tabs = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            background = V.box(context, Theme.PANEL, Theme.DIM, 10f)
            setPadding(V.dp(context, 4f), V.dp(context, 4f), V.dp(context, 4f), V.dp(context, 4f))
        }
        val tLogin = V.text(this, "Giriş yap", 13f, Theme.SUB, true).apply { gravity = Gravity.CENTER; setPadding(0, pad / 2, 0, pad / 2) }
        val tReg = V.text(this, "Kayıt ol", 13f, Theme.SUB, true).apply { gravity = Gravity.CENTER; setPadding(0, pad / 2, 0, pad / 2) }
        tabs.addView(tLogin, LinearLayout.LayoutParams(0, -2, 1f))
        tabs.addView(tReg, LinearLayout.LayoutParams(0, -2, 1f))
        add(tabs)

        val name = V.input(this, "Ad Soyad")
        val email = V.input(this, "E-posta").apply {
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
        }
        val pass = V.input(this, "Şifre", password = true)
        val pass2 = V.input(this, "Şifre (tekrar)", password = true)
        val nameLbl = V.text(this, "AD SOYAD", 10f, Theme.SUB, true)
        val pass2Lbl = V.text(this, "ŞİFRE TEKRAR", 10f, Theme.SUB, true)
        val fieldLp = { LinearLayout.LayoutParams(-1, -2).apply { topMargin = V.dp(this@SettingsActivity, 4f) } }
        val lblLp = { LinearLayout.LayoutParams(-1, -2).apply { topMargin = pad * 3 / 4 } }
        col.addView(nameLbl, lblLp()); col.addView(name, fieldLp())
        col.addView(V.text(this, "E-POSTA", 10f, Theme.SUB, true), lblLp()); col.addView(email, fieldLp())
        col.addView(V.text(this, "ŞİFRE", 10f, Theme.SUB, true), lblLp()); col.addView(pass, fieldLp())
        col.addView(pass2Lbl, lblLp()); col.addView(pass2, fieldLp())
        val showPass = android.widget.CheckBox(this).apply {
            text = "Şifreyi göster"; textSize = 11f; setTextColor(Theme.SUB); typeface = V.MONO
            buttonTintList = android.content.res.ColorStateList.valueOf(Theme.PRI)
            setOnCheckedChangeListener { _, on ->
                val t = android.text.InputType.TYPE_CLASS_TEXT or
                    (if (on) android.text.InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD else android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD)
                listOf(pass, pass2).forEach { it.inputType = t; it.typeface = V.MONO; it.setSelection(it.text.length) }
            }
        }
        col.addView(showPass)

        val err = V.text(this, "", 11f, Theme.RED).apply { visibility = View.GONE }
        col.addView(err, LinearLayout.LayoutParams(-1, -2).apply { topMargin = pad / 2 })
        val go = V.primary(this, "") {}
        col.addView(go, LinearLayout.LayoutParams(-1, -2).apply { topMargin = pad })
        val forgot = V.text(this, "Şifremi unuttum?", 12f, Theme.PRI).apply {
            gravity = Gravity.CENTER; setPadding(0, pad * 3 / 4, 0, 0)
        }
        col.addView(forgot, LinearLayout.LayoutParams(-1, -2))

        // Sunucu adresi (MySQL'e baglanan api.php)
        val serverInput = V.input(this, "https://alanadin.com/api.php").apply {
            setText(Account.serverUrl())
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_URI
        }
        forgot.setOnClickListener { showForgot(email.text.toString().trim(), serverInput) }
        val serverBox = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        serverBox.addView(V.text(this, "SUNUCU (MySQL API)", 10f, Theme.SUB, true))
        serverBox.addView(serverInput, fieldLp())
        serverBox.addView(V.text(this, "api.php dosyasını yüklediğin adres. Sadece alan adını yazman da yeter.", 10f, Theme.SUB)
            .apply { setPadding(0, V.dp(context, 4f), 0, 0) })
        val serverToggle = V.text(this, "", 11f, Theme.SUB).apply { gravity = Gravity.CENTER; setPadding(0, pad, 0, 0) }
        fun renderServer() {
            val url = Account.normalizeServer(serverInput.text.toString())
            val host = try { Uri.parse(url).host ?: "" } catch (_: Exception) { "" }
            serverToggle.text = if (host.isBlank()) "⚙ Sunucu ayarla" else "🔒 Sunucu: $host  ·  değiştir"
        }
        serverBox.visibility = if (Account.serverUrl().isBlank()) View.VISIBLE else View.GONE
        // Sunucu uygulamaya gomuluyse giris ekraninda sunucu/API ile ilgili hicbir sey gosterilmez
        if (Account.hasEmbeddedServer) { serverBox.visibility = View.GONE; serverToggle.visibility = View.GONE }
        serverToggle.setOnClickListener {
            serverBox.visibility = if (serverBox.visibility == View.VISIBLE) View.GONE else View.VISIBLE
        }
        renderServer()
        col.addView(serverToggle, LinearLayout.LayoutParams(-1, -2))
        col.addView(serverBox, LinearLayout.LayoutParams(-1, -2).apply { topMargin = pad / 2 })

        col.addView(V.text(this,
            "🔒 Şifren telefonda saklanmaz, sunucuda yalnızca şifrelenmiş özeti tutulur. Bağlantı HTTPS ile " +
            "şifrelenir.", 10f, Theme.SUB).apply {
            gravity = Gravity.CENTER; setPadding(0, pad, 0, 0)
        }, LinearLayout.LayoutParams(-1, -2))

        fun renderMode() {
            subtitle.text = if (register) "Yeni hesap oluştur" else "Hesabına giriş yap"
            go.text = if (register) "HESAP OLUŞTUR" else "GİRİŞ YAP"
            listOf(name, nameLbl, pass2, pass2Lbl).forEach { it.visibility = if (register) View.VISIBLE else View.GONE }
            forgot.visibility = if (register) View.GONE else View.VISIBLE
            for ((t, on) in listOf(tLogin to !register, tReg to register)) {
                t.setTextColor(if (on) Theme.BG else Theme.SUB)
                t.background = if (on) android.graphics.drawable.GradientDrawable().apply {
                    setColor(Theme.PRI); cornerRadius = V.dp(this@SettingsActivity, 8f).toFloat()
                } else null
            }
            err.visibility = View.GONE
        }
        tLogin.setOnClickListener { register = false; renderMode() }
        tReg.setOnClickListener { register = true; renderMode() }
        renderMode()

        go.setOnClickListener {
            fun showErr(m: String) { err.text = m; err.visibility = View.VISIBLE }
            val server = Account.normalizeServer(serverInput.text.toString())
            val e = email.text.toString().trim()
            val p1 = pass.text.toString()
            when {
                server.isBlank() -> { if (!Account.hasEmbeddedServer) serverBox.visibility = View.VISIBLE; return@setOnClickListener showErr("Sunucu adresini gir.") }
                !server.startsWith("https://") -> { if (!Account.hasEmbeddedServer) serverBox.visibility = View.VISIBLE; return@setOnClickListener showErr("Sunucu adresi https:// ile başlamalı.") }
                !android.util.Patterns.EMAIL_ADDRESS.matcher(e).matches() -> return@setOnClickListener showErr("Geçerli bir e-posta gir.")
                p1.length < 8 -> return@setOnClickListener showErr("Şifre en az 8 karakter olmalı.")
                register && name.text.isBlank() -> return@setOnClickListener showErr("Adını gir.")
                register && p1 != pass2.text.toString() -> return@setOnClickListener showErr("Şifreler aynı değil.")
            }
            AppConfig.set(mapOf("account_server" to server))
            serverInput.setText(server); renderServer()
            err.visibility = View.GONE
            go.isEnabled = false; go.alpha = 0.6f
            go.text = if (register) "Hesap oluşturuluyor…" else "Giriş yapılıyor…"
            val regNow = register
            val n = name.text.toString()
            lifecycleScope.launch {
                val r = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                    if (regNow) Account.register(n, e, p1) else Account.login(e, p1)
                }
                go.isEnabled = true; go.alpha = 1f; renderMode()
                if (r.ok) {
                    Toast.makeText(this@SettingsActivity, r.message, Toast.LENGTH_LONG).show()
                    if (regNow && r.recoveryCode != null) showRecoveryCode(r.recoveryCode) { finish() } else finish()
                } else showErr(r.message)
            }
        }
    }

    /** Sifremi unuttum: e-posta + kurtarma kodu + yeni sifre. */
    private fun showForgot(prefillEmail: String, serverInput: android.widget.EditText) {
        val v = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(pad, pad / 2, pad, 0) }
        v.addView(V.text(this, "1) E-postanı yaz ve kodu iste.\n2) E-postana (Gmail) gelen 6 haneli kodu gir, yeni şifreni belirle.\n" +
            "Kurtarma kodun varsa onu da yazabilirsin.", 11f, Theme.SUB))
        val em = V.input(this, "E-posta").apply {
            setText(prefillEmail)
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
        }
        val code = V.input(this, "E-postadaki 6 haneli kod").apply {
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS
            textSize = 16f; letterSpacing = 0.15f
        }
        val info = V.text(this, "", 11f, Theme.GREEN).apply { visibility = View.GONE }
        val send = V.primary(this, "📧  Kodu e-postama gönder") {}
        val np = V.input(this, "Yeni şifre (en az 8)", password = true)
        val np2 = V.input(this, "Yeni şifre (tekrar)", password = true)
        val err = V.text(this, "", 11f, Theme.RED).apply { visibility = View.GONE }
        for (f in listOf(em, send, info, code, np, np2, err)) v.addView(f, LinearLayout.LayoutParams(-1, -2).apply { topMargin = pad / 2 })
        val recoveryLink = V.text(this, "Kurtarma kodumu kullan", 11f, Theme.SUB).apply {
            gravity = Gravity.CENTER; setPadding(0, pad / 2, 0, 0)
            setOnClickListener {
                val rc = Account.storedRecovery(em.text.toString())
                code.hint = "Kurtarma kodu (XXXX-XXXX-XXXX)"
                if (rc.isNotBlank()) code.setText(rc)
                code.requestFocus()
            }
        }
        v.addView(recoveryLink, LinearLayout.LayoutParams(-1, -2))
        val sv = ScrollView(this).apply { addView(v) }
        var cooldown: android.os.CountDownTimer? = null
        send.setOnClickListener {
            val e = em.text.toString().trim()
            val server = Account.normalizeServer(serverInput.text.toString())
            if (!server.startsWith("https://")) { err.text = "Önce sunucu adresini gir."; err.visibility = View.VISIBLE; return@setOnClickListener }
            if (!android.util.Patterns.EMAIL_ADDRESS.matcher(e).matches()) { err.text = "Geçerli bir e-posta gir."; err.visibility = View.VISIBLE; return@setOnClickListener }
            AppConfig.set(mapOf("account_server" to server))
            err.visibility = View.GONE; info.visibility = View.GONE
            send.isEnabled = false; send.alpha = 0.6f; send.text = "Gönderiliyor…"
            lifecycleScope.launch {
                val r = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { Account.requestResetCode(e) }
                if (r.ok) {
                    info.text = "✓ Kod $e adresine gönderildi. Gelen kutusunu (ve Spam'i) kontrol et."
                    info.visibility = View.VISIBLE
                    code.hint = "E-postadaki 6 haneli kod"; code.setText(""); code.requestFocus()
                    cooldown = object : android.os.CountDownTimer(60_000, 1000) {
                        override fun onTick(ms: Long) { send.text = "Tekrar gönder (${ms / 1000} sn)" }
                        override fun onFinish() { send.isEnabled = true; send.alpha = 1f; send.text = "📧  Kodu tekrar gönder" }
                    }.start()
                } else {
                    err.text = r.message; err.visibility = View.VISIBLE
                    send.isEnabled = true; send.alpha = 1f; send.text = "📧  Kodu e-postama gönder"
                }
            }
        }
        val dlg = AlertDialog.Builder(this).setTitle("🔐 Şifremi unuttum").setView(sv)
            .setPositiveButton("Şifreyi yenile", null).setNegativeButton("Vazgeç", null).create()
        dlg.setOnDismissListener { cooldown?.cancel() }
        dlg.setOnShowListener {
            val ok = dlg.getButton(AlertDialog.BUTTON_POSITIVE)
            ok.setOnClickListener {
                fun bad(m: String) { err.text = m; err.visibility = View.VISIBLE }
                val server = Account.normalizeServer(serverInput.text.toString())
                when {
                    !server.startsWith("https://") -> return@setOnClickListener bad("Önce sunucu adresini gir.")
                    !android.util.Patterns.EMAIL_ADDRESS.matcher(em.text.toString().trim()).matches() ->
                        return@setOnClickListener bad("Geçerli bir e-posta gir.")
                    code.text.toString().replace(Regex("[^A-Za-z0-9]"), "").length !in listOf(6, 12) ->
                        return@setOnClickListener bad("E-postadaki 6 haneli kodu gir.")
                    np.text.length < 8 -> return@setOnClickListener bad("Yeni şifre en az 8 karakter olmalı.")
                    np.text.toString() != np2.text.toString() -> return@setOnClickListener bad("Şifreler aynı değil.")
                }
                AppConfig.set(mapOf("account_server" to server))
                ok.isEnabled = false; err.visibility = View.GONE
                lifecycleScope.launch {
                    val r = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                        Account.resetPassword(em.text.toString(), code.text.toString(), np.text.toString())
                    }
                    ok.isEnabled = true
                    if (r.ok) {
                        cooldown?.cancel()
                        dlg.dismiss()
                        Toast.makeText(this@SettingsActivity, r.message, Toast.LENGTH_LONG).show()
                        if (r.recoveryCode != null) showRecoveryCode(r.recoveryCode) { finish() } else finish()
                    } else bad(r.message)
                }
            }
        }
        dlg.show()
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
        val u = Account.user.value
        col.addView(V.text(this,
            if (u != null) "\n☁ Hafıza ve günlük ${u.email} hesabına otomatik kaydediliyor. ${Account.syncStatus.value}"
            else "\n☁ Giriş yaparsan hafıza ve günlük hesabına kaydedilir, tüm cihazlarında eşitlenir.",
            10f, if (u != null) Theme.GREEN else Theme.SUB))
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
