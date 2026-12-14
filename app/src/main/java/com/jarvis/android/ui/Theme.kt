package com.jarvis.android.ui

import android.graphics.Color
import com.jarvis.android.core.JarvisBus.State

/** ui.py renk paleti. */
object Theme {
    val BG = Color.parseColor("#020c0c")
    val PANEL = Color.parseColor("#041111")
    val PRI = Color.parseColor("#00d4c0")
    val MID = Color.parseColor("#006a62")
    val DIM = Color.parseColor("#0a2a28")
    val TEXT = Color.parseColor("#7dfff6")
    val YOU = Color.parseColor("#d0f0ee")
    val SUB = Color.parseColor("#3a8a82")
    val GREEN = Color.parseColor("#00ff88")
    val RED = Color.parseColor("#ff3344")
    val MUTED = Color.parseColor("#cc2255")
    val BLUE = Color.parseColor("#4488ff")
    val GOLD = Color.parseColor("#ffcc00")
    val ORANGE = Color.parseColor("#ff9900")

    fun stateColor(s: State): Int = when (s) {
        State.LISTENING -> GREEN
        State.SPEAKING -> BLUE
        State.THINKING -> GOLD
        State.MUTED -> MUTED
        State.PAUSED -> Color.rgb(30, 60, 55)
        State.ERROR, State.INITIALISING -> RED
    }

    fun stateLabel(s: State): String = when (s) {
        State.LISTENING -> "DİNLİYOR"
        State.SPEAKING -> "KONUŞUYOR"
        State.THINKING -> "DÜŞÜNÜYOR"
        State.MUTED -> "MİKROFON KAPALI"
        State.PAUSED -> "DURAKLATILDI"
        State.ERROR -> "HATA"
        State.INITIALISING -> "BAĞLANIYOR…"
    }
}
