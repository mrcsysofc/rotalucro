package com.mrcsysofc.rotalucro.capture

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Serviço de acessibilidade 100% PASSIVO (somente leitura) restrito ao app Uber Driver (com.ubercab.driver).
 * Lê todas as janelas da Uber (inclusive popups flutuantes sobre outros apps), nunca executa cliques ou gestos
 * e não armazena dados pessoais de passageiros ou endereços.
 */
class UberOfferAccessibilityService : AccessibilityService() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var lastScanAtMs = 0L
    private var pendingScanRunnable: Runnable? = null
    private var lastFingerprint = ""
    private var lastShownAtMs = 0L
    private var lastImportantDiagAtMs = 0L

    override fun onServiceConnected() {
        super.onServiceConnected()
        activeInstance = this
        CapturePrefs.recordUberEvent(this, "Serviço conectado — aguardando ofertas da Uber")
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        if (!CapturePrefs.isEnabled(this)) return

        val pkg = event.packageName?.toString()
        val isUberEvent = pkg == UBER_DRIVER_PACKAGE
        val isWindowsChanged = event.eventType == AccessibilityEvent.TYPE_WINDOWS_CHANGED
        if (!isUberEvent && !isWindowsChanged) return

        val sourceNode = try {
            event.source
        } catch (_: Throwable) {
            null
        }

        val now = System.currentTimeMillis()
        val elapsed = now - lastScanAtMs
        if (elapsed >= SCAN_MIN_INTERVAL_MS) {
            lastScanAtMs = now
            scanUberWindows(sourceNode)
        } else {
            pendingScanRunnable?.let { mainHandler.removeCallbacks(it) }
            val runnable = Runnable {
                lastScanAtMs = System.currentTimeMillis()
                scanUberWindows(null)
            }
            pendingScanRunnable = runnable
            mainHandler.postDelayed(runnable, SCAN_MIN_INTERVAL_MS - elapsed + 60L)
        }
    }

    private fun scanUberWindows(sourceNode: AccessibilityNodeInfo?) {
        val candidateRoots = mutableListOf<AccessibilityNodeInfo>()

        if (sourceNode != null) {
            val sourceRoot = findRootNode(sourceNode)
            if (sourceRoot?.packageName?.toString() == UBER_DRIVER_PACKAGE) {
                candidateRoots.add(sourceRoot)
            }
        }

        try {
            val allWindows = windows
            if (allWindows != null) {
                for (win in allWindows) {
                    val root = try {
                        win.root
                    } catch (_: Throwable) {
                        null
                    }
                    if (root != null && root.packageName?.toString() == UBER_DRIVER_PACKAGE) {
                        candidateRoots.add(root)
                    }
                }
            }
        } catch (_: Throwable) {
            // Ignore window enumeration race
        }

        try {
            val activeRoot = rootInActiveWindow
            if (activeRoot != null && activeRoot.packageName?.toString() == UBER_DRIVER_PACKAGE) {
                candidateRoots.add(activeRoot)
            }
        } catch (_: Throwable) {
            // Ignore
        }

        if (candidateRoots.isEmpty()) return

        var bestDiagnostic = "Uber ativa (0 textos)"
        var bestHadDistanceOrTime = false
        val seenWindowIds = HashSet<Int>()

        for (root in candidateRoots) {
            val winId = root.windowId
            if (winId >= 0 && !seenWindowIds.add(winId)) continue

            val collected = ArrayList<String>(96)
            try {
                collectTexts(root, collected, depth = 0)
            } catch (_: Throwable) {
                continue
            }

            if (collected.isEmpty()) continue

            val parsed = UberOfferParser.parseOfferLines(collected)
            if (parsed != null) {
                val now = System.currentTimeMillis()
                if (parsed.fingerprint == lastFingerprint && (now - lastShownAtMs) < DEDUP_WINDOW_MS) {
                    return
                }

                val settings = CapturePrefs.getSettings(this)
                val evaluation = UberOfferParser.evaluateOffer(parsed, settings)

                lastFingerprint = parsed.fingerprint
                lastShownAtMs = now
                lastImportantDiagAtMs = now

                CapturePrefs.saveLastCapture(this, evaluation, isTest = false)
                val shown = FloatingOverlayManager.show(
                    context = this,
                    eval = evaluation,
                    isTest = false,
                    useAccessibilityOverlay = true
                )
                val overlayTag = if (shown) "card exibido" else "overlay bloqueado"
                CapturePrefs.recordUberEvent(
                    this,
                    "Oferta lida ($overlayTag): ${UberOfferParser.formatBrl(evaluation.grossFare)} • ${UberOfferParser.formatKm(evaluation.totalDistanceKm)} • ${evaluation.verdictTitle}"
                )
                return
            } else {
                val (msg, distCount, durCount) = UberOfferParser.diagnoseLines(collected)
                val hasUseful = distCount > 0 || durCount > 0
                if (hasUseful || !bestHadDistanceOrTime) {
                    bestDiagnostic = "Janela Uber lida: $msg"
                    bestHadDistanceOrTime = bestHadDistanceOrTime || hasUseful
                }
            }
        }

        val now = System.currentTimeMillis()
        // Mantém o diagnóstico de uma oferta real ou janela com km/min visível sem ser sobrescrito pelo mapa vazio
        if (bestHadDistanceOrTime) {
            lastImportantDiagAtMs = now
            CapturePrefs.recordUberEvent(this, bestDiagnostic)
        } else if (now - lastImportantDiagAtMs > STICKY_DIAG_MS) {
            CapturePrefs.recordUberEvent(this, bestDiagnostic)
        }
    }

    private fun findRootNode(node: AccessibilityNodeInfo): AccessibilityNodeInfo? {
        var current: AccessibilityNodeInfo? = node
        var hops = 0
        while (current != null && hops < 40) {
            val parent = try {
                current.parent
            } catch (_: Throwable) {
                null
            }
            if (parent == null) return current
            current = parent
            hops++
        }
        return current
    }

    override fun onInterrupt() {
        FloatingOverlayManager.hide()
    }

    override fun onUnbind(intent: Intent?): Boolean {
        if (activeInstance === this) activeInstance = null
        pendingScanRunnable?.let { mainHandler.removeCallbacks(it) }
        FloatingOverlayManager.hide()
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        if (activeInstance === this) activeInstance = null
        pendingScanRunnable?.let { mainHandler.removeCallbacks(it) }
        FloatingOverlayManager.hide()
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
        @Volatile
        var activeInstance: UberOfferAccessibilityService? = null
            private set

        private const val UBER_DRIVER_PACKAGE = "com.ubercab.driver"
        private const val SCAN_MIN_INTERVAL_MS = 220L
        private const val DEDUP_WINDOW_MS = 12_000L
        private const val STICKY_DIAG_MS = 180_000L
        private const val MAX_DEPTH = 40
        private const val MAX_NODES = 500
    }
}
