package com.jarvis.android.service

import android.Manifest
import android.app.Activity
import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Matrix
import android.media.AudioManager
import android.media.ToneGenerator
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.util.Log
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleService
import androidx.lifecycle.lifecycleScope
import com.jarvis.android.JarvisApp
import com.jarvis.android.R
import com.jarvis.android.core.AppConfig
import com.jarvis.android.core.AudioEngine
import com.jarvis.android.core.GeminiLiveClient
import com.jarvis.android.core.JarvisBus
import com.jarvis.android.core.JarvisBus.State
import com.jarvis.android.core.MemoryManager
import com.jarvis.android.core.PromptLoader
import com.jarvis.android.tools.ToolExecutor
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import java.io.ByteArrayOutputStream
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.concurrent.Executors

/**
 * JARVIS'in beyni: Gemini Live oturumu, mikrofon/hoparlor, kamera akisi ve
 * arac calistirma. main.py'deki JarvisLive sinifinin Android karsiligi.
 * Telefon ekrani kapaliyken veya baska uygulamadayken de dinlemeye devam eder.
 */
class JarvisService : LifecycleService() {

    companion object {
        const val ACTION_START = "start"
        const val ACTION_STOP = "stop"
        const val ACTION_TEXT = "text"
        const val ACTION_MUTE = "mute"
        const val ACTION_PAUSE = "pause"
        const val ACTION_WEBCAM = "webcam"
        const val ACTION_CAMERA_FLIP = "camera_flip"
        const val ACTION_SCREEN_START = "screen_start"
        const val ACTION_SCREEN_STOP = "screen_stop"
        const val ACTION_RECONNECT = "reconnect"
        const val EXTRA_TEXT = "text"
        const val EXTRA_ON = "on"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        private const val NOTIF_ID = 42
        private const val TAG = "JarvisService"
        private const val WEBCAM_SEND_INTERVAL_MS = 500L

        @Volatile var isRunning = false
            private set

        fun send(ctx: Context, action: String, block: Intent.() -> Unit = {}) {
            val i = Intent(ctx, JarvisService::class.java).setAction(action).apply(block)
            try {
                if (action == ACTION_START || !isRunning) {
                    if (action != ACTION_START && action != ACTION_STOP) {
                        // Servis kapaliysa once baslat, komutu sonra ilet
                        ContextCompat.startForegroundService(ctx, Intent(ctx, JarvisService::class.java).setAction(ACTION_START))
                    }
                    if (action == ACTION_STOP && !isRunning) return
                    ContextCompat.startForegroundService(ctx, i.also { if (action != ACTION_START) it.putExtra("deferred", true) })
                } else ctx.startService(i)
            } catch (e: Exception) {
                Log.w(TAG, "servis komutu iletilemedi ($action): $e")
            }
        }
    }

    private var client: GeminiLiveClient? = null
    @Volatile private var connected = false
    private var audio: AudioEngine? = null
    private var runJob: Job? = null
    private lateinit var tools: ToolExecutor
    private val toolExecutor = Executors.newSingleThreadExecutor()

    // speaking durumu — JARVIS konusurken mikrofon modele gonderilmez (yanki onlemi)
    @Volatile private var speaking = false
    @Volatile private var turnDone = true
    private val outBuf = StringBuilder()
    private val inBuf = StringBuilder()
    private var outputNoise = false

    // Kamera
    private var cameraProvider: ProcessCameraProvider? = null
    @Volatile private var latestJpeg: ByteArray? = null
    private var webcamJob: Job? = null
    private val cameraExecutor = Executors.newSingleThreadExecutor()
    private var lastPreviewAt = 0L

    private var tone: ToneGenerator? = null

    override fun onCreate() {
        super.onCreate()
        AppConfig.init(this)
        MemoryManager.init(this)
        tools = ToolExecutor(this) { start -> toggleWebcamBlocking(start) }
        try { tone = ToneGenerator(AudioManager.STREAM_NOTIFICATION, 35) } catch (_: Exception) {}
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        super.onStartCommand(intent, flags, startId)
        if (intent?.getBooleanExtra("deferred", false) == true) startJarvis()
        when (intent?.action ?: ACTION_START) {
            ACTION_START -> startJarvis()
            ACTION_STOP -> { stopEverything(); return START_NOT_STICKY }
            ACTION_TEXT -> onTextCommand(intent?.getStringExtra(EXTRA_TEXT) ?: "")
            ACTION_MUTE -> setMuted(intent?.getBooleanExtra(EXTRA_ON, !JarvisBus.muted.value) ?: !JarvisBus.muted.value)
            ACTION_PAUSE -> setPaused(intent?.getBooleanExtra(EXTRA_ON, !JarvisBus.paused.value) ?: !JarvisBus.paused.value)
            ACTION_WEBCAM -> { val on = intent?.getBooleanExtra(EXTRA_ON, true) ?: true; if (on) startWebcam() else stopWebcam() }
            ACTION_CAMERA_FLIP -> {
                AppConfig.set(mapOf("camera_facing" to if (AppConfig.get("camera_facing") == "back") "front" else "back"))
                if (JarvisBus.webcamActive.value) { stopWebcam(); startWebcam() }
            }
            ACTION_SCREEN_START -> startScreenShare(intent!!)
            ACTION_SCREEN_STOP -> { ScreenCapture.stop(); updateForeground() }
            ACTION_RECONNECT -> { client?.close() }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        stopEverything()
        tone?.release()
        super.onDestroy()
    }

    // ── Bildirim / on plan ────────────────────────────────────────────────
    private fun buildNotification(): Notification {
        val open = PendingIntent.getActivity(this, 0,
            Intent(this, com.jarvis.android.ui.MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE)
        fun act(action: String, code: Int) = PendingIntent.getService(this, code,
            Intent(this, JarvisService::class.java).setAction(action), PendingIntent.FLAG_IMMUTABLE)
        val stateText = when (JarvisBus.state.value) {
            State.LISTENING -> "Dinliyorum…"
            State.SPEAKING -> "Konuşuyor…"
            State.THINKING -> "Düşünüyor…"
            State.MUTED -> "Mikrofon kapalı"
            State.PAUSED -> "Duraklatıldı"
            State.ERROR -> "Bağlantı sorunu"
            State.INITIALISING -> "Bağlanıyor…"
        }
        return NotificationCompat.Builder(this, JarvisApp.CH_SERVICE)
            .setSmallIcon(R.drawable.ic_stat_jarvis)
            .setContentTitle("J.A.R.V.I.S")
            .setContentText(stateText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(open)
            .addAction(0, if (JarvisBus.muted.value) "Mikrofonu aç" else "Sustur", act(ACTION_MUTE, 1))
            .addAction(0, if (JarvisBus.paused.value) "Devam" else "Duraklat", act(ACTION_PAUSE, 2))
            .addAction(0, "Kapat", act(ACTION_STOP, 3))
            .build()
    }

    private fun has(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED

    private fun updateForeground() {
        var type = 0
        if (Build.VERSION.SDK_INT >= 30) {
            if (has(Manifest.permission.RECORD_AUDIO)) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            if (has(Manifest.permission.CAMERA)) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
            if (ScreenCapture.isActive || pendingProjection) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
        }
        try {
            ServiceCompat.startForeground(this, NOTIF_ID, buildNotification(), type)
        } catch (e: Exception) {
            Log.w(TAG, "startForeground: $e")
            // Kamera turu arka planda reddedilirse yalnizca mikrofonla dene
            if (Build.VERSION.SDK_INT >= 30) try {
                ServiceCompat.startForeground(this, NOTIF_ID, buildNotification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            } catch (_: Exception) {}
        }
    }

    private fun refreshNotification() {
        try {
            getSystemService(android.app.NotificationManager::class.java).notify(NOTIF_ID, buildNotification())
        } catch (_: Exception) {}
    }

    private fun setState(s: State) {
        val before = JarvisBus.state.value
        JarvisBus.setState(s)
        if (before != JarvisBus.state.value) refreshNotification()
    }

    // ── Yasam dongusu ─────────────────────────────────────────────────────
    private fun startJarvis() {
        updateForeground()
        if (isRunning) {
            // Mikrofon izni sonradan verildiyse sesi simdi baslat
            if (has(Manifest.permission.RECORD_AUDIO)) audio?.start()
            return
        }
        isRunning = true
        if (!has(Manifest.permission.RECORD_AUDIO)) {
            JarvisBus.log("ERR: Mikrofon izni yok. Uygulamadan mikrofon iznini ver.")
        }
        audio = AudioEngine(onMic = ::onMicChunk, onPlaybackIdle = ::onPlaybackIdle).also {
            if (has(Manifest.permission.RECORD_AUDIO)) it.start()
        }
        runJob = lifecycleScope.launch(Dispatchers.IO) { runLoop() }
        webcamJob = lifecycleScope.launch(Dispatchers.IO) { streamWebcamFrames() }
    }

    private fun stopEverything() {
        isRunning = false
        runJob?.cancel(); runJob = null
        webcamJob?.cancel(); webcamJob = null
        client?.close(); client = null
        connected = false
        JarvisBus.connected.value = false
        audio?.stop(); audio = null
        stopWebcam()
        ScreenCapture.stop()
        setState(State.INITIALISING)
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun buildSystemInstruction(): String {
        val now = LocalDateTime.now().format(DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy — HH:mm", Locale("tr", "TR")))
        val parts = mutableListOf("[ŞU ANKİ ZAMAN]\n$now\n\n")
        val mem = MemoryManager.formatForPrompt()
        if (mem.isNotEmpty()) parts.add(mem + "\n\n")
        parts.add(PromptLoader.load(this))
        return parts.joinToString("\n")
    }

    private fun loadTools(): JSONArray =
        JSONArray(assets.open("tool_defs.json").bufferedReader(Charsets.UTF_8).readText())

    private suspend fun runLoop() {
        var attempts = 0
        val toolDecls = loadTools()
        while (lifecycleScope.isActive && isRunning) {
            if (JarvisBus.paused.value) { delay(1000); continue }
            val key = AppConfig.get("gemini_api_key").trim()
            if (key.isEmpty()) {
                setState(State.ERROR)
                JarvisBus.log("ERR: Gemini API anahtari bulunamadi. Uygulamayi yeniden ac.")
                while (AppConfig.get("gemini_api_key").isBlank() && isRunning) delay(1000)
                continue
            }
            setState(State.THINKING)
            val closed = CompletableDeferred<Pair<String, Boolean>>()
            val ready = CompletableDeferred<Unit>()
            val c = GeminiLiveClient(key, object : GeminiLiveClient.Listener {
                override fun onSetupComplete() { ready.complete(Unit) }
                override fun onAudio(pcm: ByteArray) {
                    if (JarvisBus.paused.value) return
                    turnDone = false
                    setSpeaking(true)
                    audio?.play(pcm)
                }
                override fun onOutputTranscript(text: String) = onOutputText(text)
                override fun onInputTranscript(text: String) { synchronized(inBuf) { inBuf.append(text) } }
                override fun onTurnComplete() = onTurnFinished()
                override fun onInterrupted() { audio?.flush(); synchronized(outBuf) { outBuf.clear() } }
                override fun onToolCall(calls: List<GeminiLiveClient.FunctionCall>) = handleToolCalls(calls)
                override fun onClosed(reason: String, error: Boolean) { closed.complete(reason to error) }
            })
            client = c
            c.connect(buildSystemInstruction(), toolDecls, AppConfig.get("voice").ifBlank { "Charon" })

            val ok = withTimeoutOrNull(15_000) { 
                kotlinx.coroutines.selects.select<Boolean> {
                    ready.onAwait { true }
                    closed.onAwait { false }
                }
            } ?: false

            if (ok) {
                connected = true
                JarvisBus.connected.value = true
                attempts = 0
                setState(State.LISTENING)
                JarvisBus.log("SYS: JARVIS hazır. Dinliyorum...")
                val (reason, error) = closed.await()
                Log.i(TAG, "Oturum kapandi: $reason")
                if (error && isRunning) JarvisBus.log("SYS: Bağlantı yenileniyor… ($reason)".take(200))
            } else {
                val reason = if (closed.isCompleted) closed.await().first else "zaman asimi"
                c.close()
                attempts++
                if (attempts <= 3) {
                    setState(State.INITIALISING)
                    Log.i(TAG, "Baglanti tekrar deneniyor ($attempts/3): $reason")
                    delay(2000)
                } else {
                    JarvisBus.log("ERR: JARVIS baglanamiyor — API anahtarini ve internet baglantisini kontrol et. ($reason)".take(300))
                    setState(State.ERROR)
                    delay(5000)
                }
            }
            connected = false
            JarvisBus.connected.value = false
            client = null
            setSpeaking(false)
            audio?.flush()
            // Kamera akisi yeni oturumda yeniden baslar (masaustuyle ayni davranis)
            if (JarvisBus.webcamActive.value) withContext(Dispatchers.Main) { stopWebcam() }
        }
    }

    // ── Ses ───────────────────────────────────────────────────────────────
    private fun onMicChunk(buf: ByteArray, n: Int) {
        if (!connected || speaking || JarvisBus.muted.value || JarvisBus.paused.value) return
        client?.sendAudio(buf, n)
    }

    private fun setSpeaking(v: Boolean) {
        if (speaking == v) return
        speaking = v
        if (v) setState(State.SPEAKING) else if (JarvisBus.state.value == State.SPEAKING) setState(State.LISTENING)
    }

    private fun onPlaybackIdle() {
        if (turnDone) setSpeaking(false)
    }

    private val controlToken = Regex("<ctrl\\d+>", RegexOption.IGNORE_CASE)

    private fun onOutputText(raw: String) {
        var t = raw
        if (controlToken.containsMatchIn(t)) { outputNoise = true; t = controlToken.replace(t, " ") }
        val cleaned = t.filter { it == '\n' || it == '\r' || it == '\t' || it.code >= 32 }
        if (cleaned.length != t.length) outputNoise = true
        synchronized(outBuf) { outBuf.append(cleaned) }
    }

    private fun onTurnFinished() {
        turnDone = true
        if (audio?.hasPendingAudio() != true) setSpeaking(false)
        val fullIn = synchronized(inBuf) { inBuf.toString().replace(Regex("\\s+"), " ").trim().also { inBuf.clear() } }
        if (fullIn.isNotEmpty()) JarvisBus.log("Siz: $fullIn")
        val fullOut = synchronized(outBuf) { outBuf.toString().replace(Regex("\\s+"), " ").trim().also { outBuf.clear() } }
        if (fullOut.isNotEmpty()) JarvisBus.log("JARVIS: $fullOut")
        else if (outputNoise) {
            JarvisBus.log("ERR: JARVIS sesli yanıtını çözümlerken bir hata oluştu.")
            setState(State.ERROR)
        }
        outputNoise = false
    }

    private fun onTextCommand(text: String) {
        val t = text.trim()
        if (t.isEmpty() || JarvisBus.paused.value) return
        JarvisBus.log("Siz: $t")
        val c = client
        if (c == null || !connected) { JarvisBus.log("ERR: JARVIS bağlantısı henüz hazır değil."); return }
        c.sendText(t)
    }

    private fun setMuted(m: Boolean) {
        JarvisBus.muted.value = m
        setState(if (m) State.MUTED else if (speaking) State.SPEAKING else State.LISTENING)
        refreshNotification()
    }

    private fun setPaused(p: Boolean) {
        JarvisBus.paused.value = p
        if (p) {
            audio?.flush()
            setSpeaking(false)
            JarvisBus.setState(State.PAUSED)
        } else {
            JarvisBus.setState(if (connected) State.LISTENING else State.INITIALISING)
        }
        refreshNotification()
    }

    // ── Araclar ───────────────────────────────────────────────────────────
    private fun handleToolCalls(calls: List<GeminiLiveClient.FunctionCall>) {
        toolExecutor.execute {
            val responses = mutableListOf<Triple<String, String, String>>()
            for (fc in calls) {
                Log.i(TAG, "🔧 ${fc.name} ${fc.args}")
                setState(State.THINKING)
                val result = tools.execute(fc.name, fc.args)
                val failed = ToolExecutor.looksLikeError(result)
                if (failed) {
                    if (result.startsWith("Hata:")) JarvisBus.log("ERR: ${fc.name} — ${result.take(120)}")
                    setState(State.ERROR)
                } else if (ToolExecutor.shouldPlaySuccess(fc.name, fc.args, result)) {
                    try { tone?.startTone(ToneGenerator.TONE_PROP_ACK, 120) } catch (_: Exception) {}
                }
                if (!failed && !JarvisBus.muted.value) setState(State.LISTENING)
                Log.i(TAG, "📤 ${fc.name} → ${result.take(80)}")
                responses.add(Triple(fc.id, fc.name, result))
            }
            client?.sendToolResponses(responses)
        }
    }

    // ── Kamera (toggle_webcam) ────────────────────────────────────────────
    private fun toggleWebcamBlocking(start: Boolean): String {
        if (!start) {
            runOnMain { stopWebcam() }
            return "Webcam akışı durduruldu."
        }
        if (JarvisBus.webcamActive.value) return "Webcam zaten açık, görüntü alıyorum."
        if (!has(Manifest.permission.CAMERA)) {
            JarvisBus.emit("need_camera_permission")
            return "Kamera başlatılamadı: kamera izni gerekli. JARVIS uygulamasından kamera iznini ver."
        }
        val res = CompletableDeferred<Boolean>()
        runOnMain { startWebcam(res) }
        val ok = kotlinx.coroutines.runBlocking { withTimeoutOrNull(6000) { res.await() } } ?: false
        return if (ok) "Webcam akışı başlatıldı. Artık kameranı görüyorum — dilediğin zaman soru sorabilirsin."
               else "Kamera başlatılamadı. Başka bir uygulama kamerayı kullanıyor olabilir."
    }

    private fun runOnMain(block: () -> Unit) {
        android.os.Handler(mainLooper).post(block)
    }

    private fun startWebcam(result: CompletableDeferred<Boolean>? = null) {
        if (!has(Manifest.permission.CAMERA)) { result?.complete(false); JarvisBus.emit("need_camera_permission"); return }
        updateForeground()
        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
            try {
                val provider = future.get()
                cameraProvider = provider
                val front = AppConfig.get("camera_facing") != "back"
                val selector = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
                val analysis = ImageAnalysis.Builder()
                    .setResolutionSelector(ResolutionSelector.Builder()
                        .setResolutionStrategy(ResolutionStrategy(android.util.Size(640, 480),
                            ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)).build())
                    .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .build()
                analysis.setAnalyzer(cameraExecutor) { proxy ->
                    try {
                        val now = System.currentTimeMillis()
                        if (now - lastPreviewAt >= 66) { // ~15 FPS yeterli
                            lastPreviewAt = now
                            val bmp = proxy.toBitmap()
                            val m = Matrix().apply {
                                postRotate(proxy.imageInfo.rotationDegrees.toFloat())
                                if (front) postScale(-1f, 1f) // yatay ayna — UI ve AI tutarli
                            }
                            var out = Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, m, true)
                            val big = maxOf(out.width, out.height)
                            if (big > 640) {
                                val s = 640f / big
                                out = Bitmap.createScaledBitmap(out, (out.width * s).toInt(), (out.height * s).toInt(), true)
                            }
                            val bos = ByteArrayOutputStream()
                            out.compress(Bitmap.CompressFormat.JPEG, 72, bos)
                            val jpeg = bos.toByteArray()
                            latestJpeg = jpeg
                            JarvisBus.latestFrame.value = jpeg
                        }
                    } catch (e: Exception) {
                        Log.w(TAG, "kare: $e")
                    } finally {
                        proxy.close()
                    }
                }
                provider.unbindAll()
                provider.bindToLifecycle(this, selector, analysis)
                JarvisBus.webcamActive.value = true
                result?.complete(true)
            } catch (e: Exception) {
                Log.w(TAG, "Kamera açılamadı: $e")
                JarvisBus.webcamActive.value = false
                result?.complete(false)
            }
        }, ContextCompat.getMainExecutor(this))
    }

    private fun stopWebcam() {
        try { cameraProvider?.unbindAll() } catch (_: Exception) {}
        latestJpeg = null
        JarvisBus.latestFrame.value = null
        JarvisBus.webcamActive.value = false
    }

    private suspend fun streamWebcamFrames() {
        var lastSent: ByteArray? = null
        while (lifecycleScope.isActive) {
            val jpeg = latestJpeg
            if (!JarvisBus.webcamActive.value || jpeg == null || jpeg === lastSent || !connected) { delay(200); continue }
            lastSent = jpeg
            try { client?.sendImage(jpeg) } catch (e: Exception) { Log.w(TAG, "Frame gönderilemedi: $e") }
            delay(WEBCAM_SEND_INTERVAL_MS)
        }
    }

    // ── Ekran paylasimi ───────────────────────────────────────────────────
    @Volatile private var pendingProjection = false

    private fun startScreenShare(intent: Intent) {
        val code = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
        val data: Intent? = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
                            else @Suppress("DEPRECATION") intent.getParcelableExtra(EXTRA_RESULT_DATA)
        if (code != Activity.RESULT_OK || data == null) return
        // Android 14+: MediaProjection alinmadan once mediaProjection turunde on plan servisi olmali
        pendingProjection = true
        updateForeground()
        try {
            val mpm = getSystemService(MediaProjectionManager::class.java)
            val mp = mpm.getMediaProjection(code, data)
            if (mp != null) {
                ScreenCapture.start(this, mp)
                JarvisBus.log("SYS: Ekran paylaşımı açık — 'ekranda ne var?' diye sorabilirsin.")
            }
        } catch (e: Exception) {
            JarvisBus.log("ERR: Ekran paylaşımı başlatılamadı: ${e.message}")
        } finally {
            pendingProjection = false
            updateForeground()
        }
    }
}
