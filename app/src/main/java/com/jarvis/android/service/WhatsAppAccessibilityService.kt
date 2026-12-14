package com.jarvis.android.service

import android.accessibilityservice.AccessibilityService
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
    }

    override fun onServiceConnected() { isRunning = true }
    override fun onDestroy() { isRunning = false; super.onDestroy() }
    override fun onUnbind(intent: android.content.Intent?): Boolean { isRunning = false; return super.onUnbind(intent) }
    override fun onInterrupt() {}

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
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
