package com.jarvis.android.service

import android.accessibilityservice.AccessibilityService
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * WhatsApp otomatik gonderim. Masaustunde Enter tusuna basilmasinin karsiligi:
 * JARVIS sohbeti hazir mesajla actiktan sonra bu servis "Gonder" dugmesine basar.
 * YALNIZCA JARVIS bir gonderim istediginde (kisa bir sure icin) devreye girer.
 */
class WhatsAppAccessibilityService : AccessibilityService() {
    companion object {
        @Volatile var isRunning = false
            private set
        @Volatile private var armedPkg: String? = null
        @Volatile private var armedUntil = 0L
        @Volatile private var latch: CountDownLatch? = null

        fun armAutoSend(pkg: String) {
            armedPkg = pkg
            armedUntil = System.currentTimeMillis() + 15_000
            latch = CountDownLatch(1)
        }

        fun disarm() { armedPkg = null; latch?.countDown() }

        fun awaitSent(timeoutMs: Long): Boolean {
            val l = latch ?: return false
            val done = l.await(timeoutMs, TimeUnit.MILLISECONDS)
            val sent = done && sentFlag
            armedPkg = null
            sentFlag = false
            return sent
        }

        @Volatile private var sentFlag = false

        // ── Genel otomasyon (Telegram, Instagram, TikTok, Gmail, YouTube) ──
        @Volatile private var job: AutoJob? = null
        @Volatile private var instance: WhatsAppAccessibilityService? = null

        /** Hedef uygulamada adimlari sirayla uygular. @return tamamlandi mi */
        fun runJob(packages: Set<String>, steps: List<AutoStep>, timeoutMs: Long): Boolean {
            if (!isRunning) return false
            val j = AutoJob(packages, steps, System.currentTimeMillis() + timeoutMs)
            job = j
            instance?.scheduleTick()
            val ok = j.latch.await(timeoutMs + 500, TimeUnit.MILLISECONDS) && j.success
            if (job === j) job = null
            return ok
        }
    }

    sealed class AutoStep {
        /** Metni/aciklamasi bu etiketlerden birini iceren dugmeye bas. */
        data class Click(val labels: List<String>, val ids: List<String> = emptyList(), val optional: Boolean = false) : AutoStep()
        /** Ilk yazilabilir alana metni yaz. */
        data class Type(val text: String) : AutoStep()
        /** Gonder dugmesine bas (tam eslesme). */
        data class Send(val labels: List<String>, val ids: List<String> = emptyList()) : AutoStep()
    }

    class AutoJob(val packages: Set<String>, val steps: List<AutoStep>, val deadline: Long) {
        var index = 0
        var lastActionAt = 0L
        var optionalSince = 0L
        @Volatile var success = false
        val latch = CountDownLatch(1)
    }

    private val handler = Handler(Looper.getMainLooper())
    private val tick = object : Runnable {
        override fun run() {
            val j = job ?: return
            if (System.currentTimeMillis() > j.deadline) { j.latch.countDown(); job = null; return }
            stepJob(j)
            if (job === j) handler.postDelayed(this, 400)
        }
    }

    fun scheduleTick() { handler.removeCallbacks(tick); handler.post(tick) }

    private fun stepJob(j: AutoJob) {
        val now = System.currentTimeMillis()
        if (now - j.lastActionAt < 800) return
        val root = rootInActiveWindow ?: return
        if (root.packageName?.toString() !in j.packages) return
        if (j.index >= j.steps.size) { j.success = true; j.latch.countDown(); job = null; return }
        when (val step = j.steps[j.index]) {
            is AutoStep.Click -> {
                val n = findClickable(root, step.labels, step.ids, exact = false)
                if (n != null && n.performAction(AccessibilityNodeInfo.ACTION_CLICK)) advance(j, now)
                else if (step.optional) {
                    if (j.optionalSince == 0L) j.optionalSince = now
                    if (now - j.optionalSince > 2500) advance(j, now)
                }
            }
            is AutoStep.Type -> {
                val e = findEditable(root) ?: return
                e.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
                val args = Bundle().apply {
                    putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, step.text)
                }
                if (e.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)) advance(j, now)
            }
            is AutoStep.Send -> {
                val n = findClickable(root, step.labels, step.ids, exact = true)
                if (n != null && n.isEnabled && n.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                    advance(j, now)
                    if (j.index >= j.steps.size) { j.success = true; j.latch.countDown(); job = null }
                }
            }
        }
    }

    private fun advance(j: AutoJob, now: Long) { j.index++; j.lastActionAt = now; j.optionalSince = 0L }

    private fun walk(root: AccessibilityNodeInfo, visit: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo? {
        val queue = ArrayDeque<AccessibilityNodeInfo>()
        queue.add(root)
        var seen = 0
        while (queue.isNotEmpty() && seen < 2500) {
            val n = queue.removeFirst(); seen++
            if (visit(n)) return n
            for (i in 0 until n.childCount) n.getChild(i)?.let { queue.add(it) }
        }
        return null
    }

    private fun clickableAncestor(n: AccessibilityNodeInfo): AccessibilityNodeInfo? {
        var cur: AccessibilityNodeInfo? = n
        var depth = 0
        while (cur != null && depth < 5) { if (cur.isClickable) return cur; cur = cur.parent; depth++ }
        return null
    }

    private fun findClickable(root: AccessibilityNodeInfo, labels: List<String>, ids: List<String>, exact: Boolean): AccessibilityNodeInfo? {
        for (id in ids) root.findAccessibilityNodeInfosByViewId(id).firstOrNull { it.isVisibleToUser }?.let { n ->
            clickableAncestor(n)?.let { return it }
        }
        val wanted = labels.map { it.lowercase() }
        val hit = walk(root) { n ->
            if (!n.isVisibleToUser || n.isEditable) return@walk false
            val t = listOfNotNull(n.text?.toString(), n.contentDescription?.toString()).map { it.trim().lowercase() }
            t.any { v -> wanted.any { w -> if (exact) v == w else (v == w || v.startsWith(w) || (w.length >= 5 && v.contains(w))) } }
        } ?: return null
        return clickableAncestor(hit)
    }

    private fun findEditable(root: AccessibilityNodeInfo): AccessibilityNodeInfo? =
        root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)?.takeIf { it.isEditable }
            ?: walk(root) { it.isEditable && it.isVisibleToUser }

    override fun onServiceConnected() { isRunning = true; instance = this }
    override fun onDestroy() { isRunning = false; instance = null; handler.removeCallbacks(tick); super.onDestroy() }
    override fun onUnbind(intent: android.content.Intent?): Boolean { isRunning = false; return super.onUnbind(intent) }
    override fun onInterrupt() {}

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        job?.let { j -> stepJob(j) }
        val pkg = armedPkg ?: return
        if (System.currentTimeMillis() > armedUntil) { armedPkg = null; latch?.countDown(); return }
        if (event?.packageName?.toString() != pkg) return
        val root = rootInActiveWindow ?: return
        val btn = findSend(root, pkg) ?: return
        if (btn.isEnabled && btn.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
            sentFlag = true
            armedPkg = null
            latch?.countDown()
        }
    }

    private fun findSend(root: AccessibilityNodeInfo, pkg: String): AccessibilityNodeInfo? {
        root.findAccessibilityNodeInfosByViewId("$pkg:id/send").firstOrNull()?.let { return it }
        for (label in listOf("Gönder", "Send", "Senden", "Enviar", "Envoyer")) {
            root.findAccessibilityNodeInfosByText(label).firstOrNull {
                it.isClickable && (it.contentDescription?.toString()?.equals(label, true) == true)
            }?.let { return it }
        }
        return null
    }
}
