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
    companion object {
        const val EXTRA_REQUEST_SCREEN = "request_screen"
    }

    private lateinit var orb: OrbView
    private lateinit var status: TextView
    private lateinit var badge: TextView
    private lateinit var camWrap: FrameLayout
    private lateinit var camImage: ImageView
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
        handleIntentExtras(intent)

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
        camImage = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            // Onizlemeye dokun: on/arka kamera degistir
            setOnClickListener { JarvisService.send(this@MainActivity, JarvisService.ACTION_CAMERA_FLIP) }
        }
        camWrap.addView(camImage, FrameLayout.LayoutParams(-1, -1))
        camWrap.addView(V.text(this, "● CAM LIVE", 10f, Theme.RED).apply { setPadding(12, 8, 12, 8) },
            FrameLayout.LayoutParams(-2, -2, Gravity.TOP or Gravity.START))
        col.addView(camWrap, LinearLayout.LayoutParams(-1, V.dp(this, 200f)).apply { setMargins(p, p / 2, p, 0) })

        // ── Orb + hemen altinda durum (ekranin ortasinda). Kontroller Ayarlar'da.
        val center = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER }
        orb = OrbView(this).apply {
            // Dokun: mikrofonu sustur/ac · Uzun bas: duraklat/devam
            setOnClickListener { toggleMute() }
            setOnLongClickListener { JarvisService.send(this@MainActivity, JarvisService.ACTION_PAUSE); true }
        }
        val dm = resources.displayMetrics
        val orbSize = minOf(dm.widthPixels, (dm.heightPixels * 0.55f).toInt())
        center.addView(orb, LinearLayout.LayoutParams(-1, orbSize))
        status = V.text(this, "BAĞLANIYOR…", 15f, Theme.RED, true).apply {
            gravity = Gravity.CENTER; letterSpacing = 0.15f
            setPadding(0, V.dp(context, 8f), 0, V.dp(context, 8f))
            // Durum yazisina dokun: yazili komut
            setOnClickListener { showTextCommand() }
        }
        center.addView(status, LinearLayout.LayoutParams(-1, -2))
        col.addView(center, LinearLayout.LayoutParams(-1, 0, 1f))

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
                launch { JarvisBus.webcamActive.collect { a ->
                    camWrap.visibility = if (a) View.VISIBLE else View.GONE
                } }
                launch { JarvisBus.latestFrame.collect { jpeg ->
                    if (jpeg != null) camImage.setImageBitmap(BitmapFactory.decodeByteArray(jpeg, 0, jpeg.size))
                    else camImage.setImageDrawable(null)
                } }
                launch { JarvisBus.events.collect { ev ->
                    if (ev == "need_camera_permission") permLauncher.launch(arrayOf(Manifest.permission.CAMERA))
                    if (ev == "need_screen_share" && !JarvisBus.screenShareActive.value) toggleScreen()
                } }
            }
        }
    }

    private fun showTextCommand() {
        val box = V.input(this, "Yazılı komut gönder…").apply {
            imeOptions = EditorInfo.IME_ACTION_SEND
        }
        val dlg = androidx.appcompat.app.AlertDialog.Builder(this)
            .setTitle("Yazılı komut")
            .setView(android.widget.FrameLayout(this).apply {
                val m = V.dp(context, 20f); setPadding(m, m / 2, m, 0); addView(box)
            })
            .setPositiveButton("Gönder") { _, _ -> sendCommand(box.text.toString()) }
            .setNegativeButton("İptal", null)
            .create()
        box.setOnEditorActionListener { _, id, _ ->
            if (id == EditorInfo.IME_ACTION_SEND) { sendCommand(box.text.toString()); dlg.dismiss(); true } else false
        }
        dlg.window?.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE)
        dlg.show()
        box.requestFocus()
    }

    private fun sendCommand(text: String) {
        val t = text.trim()
        if (t.isEmpty()) return
        JarvisService.send(this, JarvisService.ACTION_TEXT) { putExtra(JarvisService.EXTRA_TEXT, t) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntentExtras(intent)
    }

    private fun handleIntentExtras(i: Intent?) {
        if (i?.getBooleanExtra(EXTRA_REQUEST_SCREEN, false) == true) {
            i.removeExtra(EXTRA_REQUEST_SCREEN)
            if (!JarvisBus.screenShareActive.value) toggleScreen()
        }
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
