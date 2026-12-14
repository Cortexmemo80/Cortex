package com.jarvis.android.service

import android.annotation.SuppressLint
import android.app.usage.UsageStatsManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.os.Handler
import android.os.HandlerThread
import android.util.DisplayMetrics
import android.view.WindowManager
import com.jarvis.android.core.JarvisBus

/**
 * Ekran paylasimi (MediaProjection). Android her MediaProjection icin tek bir
 * VirtualDisplay'e izin verdigi icin paylasim acik kaldigi surece en guncel
 * kare bellekte tutulur; analyze_screen istendiginde o kare kullanilir.
 */
object ScreenCapture {
    private var projection: MediaProjection? = null
    private var display: VirtualDisplay? = null
    private var reader: ImageReader? = null
    private var thread: HandlerThread? = null
    private var latest: Image? = null
    private val lock = Any()
    private lateinit var appCtx: Context

    val isActive: Boolean get() = projection != null

    @SuppressLint("WrongConstant")
    fun start(ctx: Context, mp: MediaProjection) {
        stop()
        appCtx = ctx.applicationContext
        val wm = ctx.getSystemService(WindowManager::class.java)
        val dm = DisplayMetrics().also { @Suppress("DEPRECATION") wm.defaultDisplay.getRealMetrics(it) }
        // Yari cozunurluk yeterli (metin okunur, bellek dostu)
        val w = dm.widthPixels / 2
        val h = dm.heightPixels / 2
        val t = HandlerThread("jarvis-screen").apply { start() }
        val handler = Handler(t.looper)
        val r = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 3)
        r.setOnImageAvailableListener({ ir ->
            val img = try { ir.acquireLatestImage() } catch (_: Exception) { null } ?: return@setOnImageAvailableListener
            synchronized(lock) { latest?.close(); latest = img }
        }, handler)
        mp.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() { stop() }
        }, handler)
        projection = mp
        thread = t
        reader = r
        display = mp.createVirtualDisplay("jarvis-screen", w, h, dm.densityDpi / 2,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, r.surface, null, handler)
        JarvisBus.screenShareActive.value = true
    }

    /** En guncel ekran karesi + (izin varsa) ondeki uygulamanin adi. */
    fun grab(): Pair<Bitmap, String>? {
        val bmp = synchronized(lock) {
            val img = latest ?: return null
            val plane = img.planes[0]
            val rowPadding = plane.rowStride - plane.pixelStride * img.width
            val b = Bitmap.createBitmap(img.width + rowPadding / plane.pixelStride, img.height, Bitmap.Config.ARGB_8888)
            plane.buffer.rewind()
            b.copyPixelsFromBuffer(plane.buffer)
            Bitmap.createBitmap(b, 0, 0, img.width, img.height)
        }
        return bmp to foregroundAppLabel()
    }

    private fun foregroundAppLabel(): String = try {
        val usm = appCtx.getSystemService(UsageStatsManager::class.java)
        val now = System.currentTimeMillis()
        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, now - 60_000, now)
        val top = stats?.filter { it.packageName != appCtx.packageName }?.maxByOrNull { it.lastTimeUsed }
        if (top == null) "" else {
            val pm = appCtx.packageManager
            pm.getApplicationLabel(pm.getApplicationInfo(top.packageName, 0)).toString()
        }
    } catch (_: Exception) { "" }

    fun stop() {
        try { display?.release() } catch (_: Exception) {}
        display = null
        val p = projection
        projection = null
        try { p?.stop() } catch (_: Exception) {}
        synchronized(lock) { latest?.close(); latest = null }
        try { reader?.close() } catch (_: Exception) {}
        reader = null
        thread?.quitSafely(); thread = null
        JarvisBus.screenShareActive.value = false
    }
}
