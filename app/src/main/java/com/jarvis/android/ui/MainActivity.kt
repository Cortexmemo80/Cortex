package com.jarvis.android.ui

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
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
import com.jarvis.android.service.JarvisService
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var orb: OrbView
    private lateinit var status: TextView
    private lateinit var badge: TextView
    private lateinit var logView: TextView
    private lateinit var logScroll: ScrollView
    private lateinit var camWrap: FrameLayout
    private lateinit var camImage: ImageView
    private lateinit var btnMic: Button
    private lateinit var btnPause: Button
    private lateinit var btnCam: Button
    private lateinit var btnScreen: Button
    private lateinit var btnFlip: Button
    private lateinit var input: EditText
    private lateinit var keyScreen: View
    private var startServiceAfterPerms = false

    private val permLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
        if (res[Manifest.permission.RECORD_AUDIO] == false) {
            JarvisBus.log("ERR: Mikrofon izni verilmedi — JARVIS seni duyamaz. Ayarlar > Uygulamalar > JARVIS > İzinler.")
        }
        if (startServiceAfterPerms) { startServiceAfterPerms = false; startJarvis() }
    }

    private val projectionLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        if (r.resultCode == Activity.RESULT_OK && r.data != null) {
            JarvisService.send(this, JarvisService.ACTION_SCREEN_START) {
                putExtra(JarvisService.EXTRA_RESULT_CODE, r.resultCode)
                putExtra(JarvisService.EXTRA_RESULT_DATA, r.data)
            }
        } else JarvisBus.log("SYS: Ekran paylaşımı iptal edildi.")
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        AppConfig.init(this)
        window.statusBarColor = Theme.BG
        window.navigationBarColor = Theme.BG
        setContentView(buildUi())
        observe()

        if (!AppConfig.hasGeminiKey()) showKeyScreen(true) else requestPermsAndStart()
    }

    private fun buildUi(): View {
        val root = FrameLayout(this).apply { setBackgroundColor(Theme.BG) }
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        root.addView(col, FrameLayout.LayoutParams(-1, -1))
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom); insets
        }
        val p = V.dp(this, 14f)

        // ── Ust bar
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            setPadding(p, V.dp(context, 10f), p, V.dp(context, 10f)); setBackgroundColor(Theme.PANEL)
        }
        val brand = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        brand.addView(V.text(this, "J.A.R.V.I.S", 18f, Theme.PRI, true).apply { letterSpacing = 0.2f })
        brand.addView(V.text(this, "ANDROID · ${JarvisApp.STAMP}", 9f, Theme.SUB))
        header.addView(brand, LinearLayout.LayoutParams(0, -2, 1f))
        badge = V.text(this, "BAĞLANIYOR…", 10f, Theme.RED).apply {
            setPadding(V.dp(context, 8f), V.dp(context, 4f), V.dp(context, 8f), V.dp(context, 4f))
            background = V.box(context, Theme.BG, Theme.DIM, 3f)
        }
        header.addView(badge)
        header.addView(V.button(this, "⚙") { startActivity(Intent(this, SettingsActivity::class.java)) }.apply {
            textSize = 16f
        }, LinearLayout.LayoutParams(-2, -2).apply { leftMargin = V.dp(this@MainActivity, 8f) })
        col.addView(header)

        // ── Kamera onizleme
        camWrap = FrameLayout(this).apply { visibility = View.GONE; background = V.box(context, Theme.BG, Theme.MID, 6f) }
        camImage = ImageView(this).apply { scaleType = ImageView.ScaleType.CENTER_CROP }
        camWrap.addView(camImage, FrameLayout.LayoutParams(-1, -1))
        camWrap.addView(V.text(this, "● CAM LIVE", 10f, Theme.RED).apply { setPadding(12, 8, 12, 8) },
            FrameLayout.LayoutParams(-2, -2, Gravity.TOP or Gravity.START))
        col.addView(camWrap, LinearLayout.LayoutParams(-1, V.dp(this, 200f)).apply { setMargins(p, p / 2, p, 0) })

        // ── Orb + durum
        orb = OrbView(this)
        col.addView(orb, LinearLayout.LayoutParams(-1, 0, 1.1f))
        status = V.text(this, "BAĞLANIYOR…", 13f, Theme.RED, true).apply { gravity = Gravity.CENTER; letterSpacing = 0.15f }
        col.addView(status, LinearLayout.LayoutParams(-1, -2))

        // ── Gunluk
        logScroll = ScrollView(this).apply { background = V.box(context, android.graphics.Color.parseColor("#030e0e"), Theme.DIM) }
        logView = V.text(this, "", 12f, Theme.TEXT).apply { setPadding(p, p / 2, p, p / 2); setTextIsSelectable(true) }
        logScroll.addView(logView)
        col.addView(logScroll, LinearLayout.LayoutParams(-1, 0, 1f).apply { setMargins(p, p / 2, p, p / 2) })

        // ── Kontroller
        val controls = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        fun lp() = LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(V.dp(this@MainActivity, 3f), 0, V.dp(this@MainActivity, 3f), 0) }
        btnMic = V.button(this, "🎙 MIC") { toggleMute() }
        btnPause = V.button(this, "⏸ DURAKLAT") { JarvisService.send(this, JarvisService.ACTION_PAUSE) }
        btnCam = V.button(this, "📷 KAMERA") { toggleCamera() }
        btnScreen = V.button(this, "🖥 EKRAN") { toggleScreen() }
        btnFlip = V.button(this, "⟲") { JarvisService.send(this, JarvisService.ACTION_CAMERA_FLIP) }.apply { visibility = View.GONE }
        listOf(btnMic, btnPause, btnCam, btnScreen).forEach { controls.addView(it, lp()) }
        controls.addView(btnFlip, LinearLayout.LayoutParams(-2, -2))
        col.addView(controls, LinearLayout.LayoutParams(-1, -2).apply { setMargins(p - 3, 0, p - 3, p / 2) })

        // ── Yazili komut
        val form = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        input = V.input(this, "Yazılı komut gönder…").apply {
            imeOptions = EditorInfo.IME_ACTION_SEND
            setOnEditorActionListener { _, id, _ -> if (id == EditorInfo.IME_ACTION_SEND) { sendText(); true } else false }
        }
        form.addView(input, LinearLayout.LayoutParams(0, -2, 1f))
        form.addView(V.button(this, "➤") { sendText() }.apply { setTextColor(Theme.PRI); textSize = 16f },
            LinearLayout.LayoutParams(-2, -1).apply { leftMargin = V.dp(this@MainActivity, 6f) })
        col.addView(form, LinearLayout.LayoutParams(-1, -2).apply { setMargins(p, 0, p, p) })

        keyScreen = buildKeyScreen()
        root.addView(keyScreen, FrameLayout.LayoutParams(-1, -1))
        return root
    }

    /** Ilk acilis: web surumundeki anahtar ekraninin karsiligi. */
    private fun buildKeyScreen(): View {
        val wrap = FrameLayout(this).apply { setBackgroundColor(Theme.BG); visibility = View.GONE; isClickable = true }
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL
            val p = V.dp(context, 20f); setPadding(p, p, p, p); background = V.box(context, Theme.PANEL, Theme.MID, 8f)
        }
        box.addView(V.text(this, "◈ J.A.R.V.I.S", 22f, Theme.PRI, true).apply { gravity = Gravity.CENTER })
        box.addView(V.text(this, "Başlamak için ücretsiz Gemini API anahtarını gir.", 12f, Theme.SUB).apply {
            gravity = Gravity.CENTER; setPadding(0, 16, 0, 24)
        })
        val key = V.input(this, "Gemini API anahtarı", password = true)
        box.addView(key, LinearLayout.LayoutParams(-1, -2))
        box.addView(V.button(this, "BAŞLAT") {
            val v = key.text.toString().trim()
            if (v.length < 20) { key.error = "Geçerli bir anahtar gir"; return@button }
            AppConfig.set(mapOf("gemini_api_key" to v))
            showKeyScreen(false)
            requestPermsAndStart()
            JarvisService.send(this, JarvisService.ACTION_RECONNECT)
        }.apply { setTextColor(Theme.PRI); textSize = 14f }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = 24 })
        box.addView(V.text(this, "Ücretsiz anahtar al → aistudio.google.com/apikey", 12f, Theme.PRI).apply {
            gravity = Gravity.CENTER; setPadding(0, 28, 0, 8)
            setOnClickListener { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://aistudio.google.com/apikey"))) }
        })
        box.addView(V.text(this, "1) Google hesabınla giriş yap  2) \"Create API key\"  3) Kopyala, buraya yapıştır.\n" +
            "Anahtarın yalnızca bu telefonda saklanır.", 10f, Theme.SUB).apply { gravity = Gravity.CENTER })
        wrap.addView(box, FrameLayout.LayoutParams(-1, -2, Gravity.CENTER).apply {
            val m = V.dp(this@MainActivity, 20f); setMargins(m, m, m, m)
        })
        return wrap
    }

    private fun showKeyScreen(show: Boolean) { keyScreen.visibility = if (show) View.VISIBLE else View.GONE }

    private fun requestPermsAndStart() {
        val wanted = mutableListOf(Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA)
        if (Build.VERSION.SDK_INT >= 33) wanted.add(Manifest.permission.POST_NOTIFICATIONS)
        val missing = wanted.filter { ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isEmpty()) startJarvis() else { startServiceAfterPerms = true; permLauncher.launch(missing.toTypedArray()) }
    }

    private fun startJarvis() {
        JarvisService.send(this, JarvisService.ACTION_START)
    }

    private fun observe() {
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                launch { JarvisBus.state.collect { s ->
                    val c = Theme.stateColor(s)
                    orb.color = c
                    status.setTextColor(c); status.text = Theme.stateLabel(s)
                    badge.setTextColor(c); badge.text = if (JarvisBus.connected.value) "● CANLI" else "○ ÇEVRİMDIŞI"
                } }
                launch { JarvisBus.connected.collect { badge.text = if (it) "● CANLI" else "○ ÇEVRİMDIŞI" } }
                launch { JarvisBus.level.collect { orb.level = it } }
                launch { JarvisBus.logs.collect { renderLog(it) } }
                launch { JarvisBus.muted.collect { m -> V.setActive(btnMic, m, Theme.MUTED); btnMic.text = if (m) "🔇 MIC" else "🎙 MIC" } }
                launch { JarvisBus.paused.collect { p -> V.setActive(btnPause, p, Theme.ORANGE); btnPause.text = if (p) "▶ DEVAM" else "⏸ DURAKLAT" } }
                launch { JarvisBus.webcamActive.collect { a ->
                    V.setActive(btnCam, a); camWrap.visibility = if (a) View.VISIBLE else View.GONE
                    btnFlip.visibility = if (a) View.VISIBLE else View.GONE
                } }
                launch { JarvisBus.screenShareActive.collect { V.setActive(btnScreen, it) } }
                launch { JarvisBus.latestFrame.collect { jpeg ->
                    if (jpeg != null) camImage.setImageBitmap(BitmapFactory.decodeByteArray(jpeg, 0, jpeg.size))
                    else camImage.setImageDrawable(null)
                } }
                launch { JarvisBus.events.collect { ev ->
                    if (ev == "need_camera_permission") permLauncher.launch(arrayOf(Manifest.permission.CAMERA))
                } }
            }
        }
    }

    private fun renderLog(lines: List<JarvisBus.LogLine>) {
        val sb = SpannableStringBuilder()
        for (l in lines.takeLast(150)) {
            val color = when {
                l.text.startsWith("Siz:") -> Theme.YOU
                l.text.startsWith("ERR:") -> Theme.RED
                l.text.startsWith("SYS:") -> Theme.SUB
                else -> Theme.TEXT
            }
            val start = sb.length
            sb.append(l.text).append("\n\n")
            sb.setSpan(ForegroundColorSpan(color), start, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        logView.text = sb
        logScroll.post { logScroll.fullScroll(View.FOCUS_DOWN) }
    }

    private fun sendText() {
        val t = input.text.toString().trim()
        if (t.isEmpty()) return
        input.setText("")
        JarvisService.send(this, JarvisService.ACTION_TEXT) { putExtra(JarvisService.EXTRA_TEXT, t) }
    }

    private fun toggleMute() = JarvisService.send(this, JarvisService.ACTION_MUTE)

    private fun toggleCamera() {
        val on = !JarvisBus.webcamActive.value
        if (on && ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            permLauncher.launch(arrayOf(Manifest.permission.CAMERA)); return
        }
        JarvisService.send(this, JarvisService.ACTION_WEBCAM) { putExtra(JarvisService.EXTRA_ON, on) }
    }

    private fun toggleScreen() {
        if (JarvisBus.screenShareActive.value) { JarvisService.send(this, JarvisService.ACTION_SCREEN_STOP); return }
        val mpm = getSystemService(MediaProjectionManager::class.java)
        projectionLauncher.launch(mpm.createScreenCaptureIntent())
    }

    // Masaustu kisayollari: F4 mikrofon, F5 duraklat, F6 kamera (fiziksel klavye icin)
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean = when (keyCode) {
        KeyEvent.KEYCODE_F4 -> { toggleMute(); true }
        KeyEvent.KEYCODE_F5 -> { JarvisService.send(this, JarvisService.ACTION_PAUSE); true }
        KeyEvent.KEYCODE_F6 -> { toggleCamera(); true }
        else -> super.onKeyDown(keyCode, event)
    }

    override fun onResume() {
        super.onResume()
        if (AppConfig.hasGeminiKey() && !JarvisService.isRunning &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            startJarvis()
        }
    }
}
