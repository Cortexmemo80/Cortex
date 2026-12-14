package com.jarvis.android.ui

import android.content.Context
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.widget.Button
import android.widget.EditText
import android.widget.TextView

/** Kod ile arayuz kurmak icin kucuk yardimcilar (HUD stili). */
object V {
    val MONO: Typeface = Typeface.MONOSPACE

    fun dp(ctx: Context, v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, ctx.resources.displayMetrics).toInt()

    fun box(ctx: Context, fill: Int, stroke: Int, radius: Float = 4f) = GradientDrawable().apply {
        setColor(fill); setStroke(dp(ctx, 1f), stroke); cornerRadius = dp(ctx, radius).toFloat()
    }

    fun text(ctx: Context, s: String, size: Float = 12f, color: Int = Theme.TEXT, bold: Boolean = false) = TextView(ctx).apply {
        text = s; textSize = size; setTextColor(color); typeface = Typeface.create(MONO, if (bold) Typeface.BOLD else Typeface.NORMAL)
    }

    fun button(ctx: Context, s: String, onClick: () -> Unit) = Button(ctx).apply {
        text = s; textSize = 11f; isAllCaps = false; typeface = MONO; setTextColor(Theme.SUB)
        background = box(ctx, Theme.PANEL, Theme.DIM)
        minHeight = 0; minimumHeight = 0; minWidth = 0; minimumWidth = 0
        setPadding(dp(ctx, 8f), dp(ctx, 10f), dp(ctx, 8f), dp(ctx, 10f))
        setOnClickListener { onClick() }
    }

    fun setActive(b: Button, active: Boolean, activeColor: Int = Theme.PRI) {
        b.setTextColor(if (active) activeColor else Theme.SUB)
        b.background = box(b.context, if (active) android.graphics.Color.parseColor("#082020") else Theme.PANEL,
            if (active) activeColor else Theme.DIM)
    }

    fun input(ctx: Context, hint: String, password: Boolean = false) = EditText(ctx).apply {
        this.hint = hint; textSize = 13f; typeface = MONO; setTextColor(Theme.TEXT); setHintTextColor(Theme.SUB)
        background = box(ctx, Theme.PANEL, Theme.MID); isSingleLine = true
        setPadding(dp(ctx, 10f), dp(ctx, 10f), dp(ctx, 10f), dp(ctx, 10f))
        gravity = Gravity.CENTER_VERTICAL
        if (password) inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD
    }
}
