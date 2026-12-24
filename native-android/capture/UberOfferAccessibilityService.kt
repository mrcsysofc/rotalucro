package com.mrcsysofc.rotalucro.capture

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Serviço de acessibilidade 100% PASSIVO (somente leitura) restrito ao app Uber Driver (com.ubercab.driver).
 * Não realiza cliques, gestos ou automação de nenhuma ação na interface, e não armazena dados pessoais.
 */
class UberOfferAccessibilityService : AccessibilityService() {

    private var lastScanAtMs = 0L
    private var lastFingerprint = ""
    private var lastShownAtMs = 0L

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val pkg = event.packageName?.toString() ?: return
        if (pkg != UBER_DRIVER_PACKAGE) return
        if (!CapturePrefs.isEnabled(this)) return

        val now = System.currentTimeMillis()
        if (now - lastScanAtMs < SCAN_THROTTLE_MS) return
        lastScanAtMs = now

        val root = rootInActiveWindow ?: return
        val collected = ArrayList<String>(48)
        try {
            collectTexts(root, collected, depth = 0)
        } catch (_: Throwable) {
            return
        }

        if (collected.isEmpty()) return

        val parsed = UberOfferParser.parseOfferLines(collected) ?: return
        if (parsed.fingerprint == lastFingerprint && (now - lastShownAtMs) < DEDUP_WINDOW_MS) {
            return
        }

        val settings = CapturePrefs.getSettings(this)
        val evaluation = UberOfferParser.evaluateOffer(parsed, settings)

        lastFingerprint = parsed.fingerprint
        lastShownAtMs = now

        CapturePrefs.saveLastCapture(this, evaluation, isTest = false)
        FloatingOverlayManager.show(this, evaluation, isTest = false)
    }

    override fun onInterrupt() {
        FloatingOverlayManager.hide(this)
    }

    override fun onDestroy() {
        FloatingOverlayManager.hide(this)
        super.onDestroy()
    }

    private fun collectTexts(
        node: AccessibilityNodeInfo?,
        out: MutableList<String>,
        depth: Int
    ) {
        if (node == null || depth > MAX_DEPTH || out.size >= MAX_NODES) return

        val text = node.text?.toString()?.trim()
        if (!text.isNullOrEmpty()) {
            out.add(text)
        }
        val desc = node.contentDescription?.toString()?.trim()
        if (!desc.isNullOrEmpty() && desc != text) {
            out.add(desc)
        }

        val count = node.childCount
        for (i in 0 until count) {
            if (out.size >= MAX_NODES) break
            val child = try {
                node.getChild(i)
            } catch (_: Throwable) {
                null
            }
            if (child != null) {
                collectTexts(child, out, depth + 1)
            }
        }
    }

    companion object {
        private const val UBER_DRIVER_PACKAGE = "com.ubercab.driver"
        private const val SCAN_THROTTLE_MS = 350L
        private const val DEDUP_WINDOW_MS = 12_000L
        private const val MAX_DEPTH = 20
        private const val MAX_NODES = 120
    }
}
