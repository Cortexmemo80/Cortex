package com.jarvis.android.ui

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.view.View
import android.view.animation.LinearInterpolator
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/** Masaustu arayuzdeki HUD orb'unun Android karsiligi. */
class OrbView(ctx: Context) : View(ctx) {
    var color: Int = Theme.RED
        set(v) { field = v; invalidate() }
    var level: Float = 0f
    private var smooth = 0f
    private var t = 0f

    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val glow = Paint(Paint.ANTI_ALIAS_FLAG).apply { maskFilter = BlurMaskFilter(40f, BlurMaskFilter.Blur.NORMAL) }
    private val rect = RectF()

    private val anim = ValueAnimator.ofFloat(0f, 1f).apply {
        duration = 1000; repeatCount = ValueAnimator.INFINITE; interpolator = LinearInterpolator()
        addUpdateListener { t += 0.016f; smooth += (level - smooth) * 0.25f; invalidate() }
    }

    init { setLayerType(LAYER_TYPE_SOFTWARE, null) }

    override fun onAttachedToWindow() { super.onAttachedToWindow(); anim.start() }
    override fun onDetachedFromWindow() { anim.cancel(); super.onDetachedFromWindow() }

    private fun alpha(c: Int, a: Int) = Color.argb(a, Color.red(c), Color.green(c), Color.blue(c))

    override fun onDraw(c: Canvas) {
        val cx = width / 2f; val cy = height / 2f
        val r = min(width, height) * 0.36f
        val breathe = 1f + 0.03f * sin(t * 2f) + smooth * 0.18f

        // dis parilti
        glow.color = alpha(color, 70)
        c.drawCircle(cx, cy, r * 0.62f * breathe, glow)

        // cekirdek
        fill.shader = RadialGradient(cx, cy, r * 0.55f * breathe,
            intArrayOf(alpha(Color.WHITE, 230), alpha(color, 220), alpha(color, 0)),
            floatArrayOf(0f, 0.35f, 1f), Shader.TileMode.CLAMP)
        c.drawCircle(cx, cy, r * 0.55f * breathe, fill)
        fill.shader = null

        // donen halkalar
        val rings = listOf(Triple(0.72f, 1.0f, 3.5f), Triple(0.86f, -0.6f, 2f), Triple(1.0f, 0.35f, 1.2f))
        for ((i, spec) in rings.withIndex()) {
            val (rf, speed, w) = spec
            val rr = r * rf * (1f + smooth * 0.05f * (i + 1))
            rect.set(cx - rr, cy - rr, cx + rr, cy + rr)
            ring.strokeWidth = w * resources.displayMetrics.density
            ring.color = alpha(color, 200 - i * 50)
            val start = (t * 60f * speed) % 360f
            val segs = 3 + i
            val sweep = 360f / segs * 0.6f
            for (s in 0 until segs) c.drawArc(rect, start + s * 360f / segs, sweep, false, ring)
        }

        // tik isaretleri
        ring.strokeWidth = 1.2f * resources.displayMetrics.density
        ring.color = alpha(Theme.PRI, 90)
        val outer = r * 1.12f
        for (k in 0 until 60) {
            val a = Math.toRadians((k * 6).toDouble() + t * 4)
            val len = if (k % 5 == 0) r * 0.07f else r * 0.03f
            c.drawLine(cx + cos(a).toFloat() * outer, cy + sin(a).toFloat() * outer,
                cx + cos(a).toFloat() * (outer + len), cy + sin(a).toFloat() * (outer + len), ring)
        }
    }
}
