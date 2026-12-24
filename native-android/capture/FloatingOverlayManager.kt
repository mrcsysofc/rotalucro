package com.mrcsysofc.rotalucro.capture

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.roundToInt

object FloatingOverlayManager {
    private val mainHandler = Handler(Looper.getMainLooper())
    private var currentView: View? = null
    private var activeWindowManager: WindowManager? = null
    private var dismissRunnable: Runnable? = null
    private const val AUTO_DISMISS_MS = 16_000L

    /**
     * Exibe o card flutuante no topo da tela.
     * Quando chamado a partir do AccessibilityService (useAccessibilityOverlay = true),
     * usa TYPE_ACCESSIBILITY_OVERLAY para ficar ACIMA do card flutuante da Uber e funcionar
     * de forma confiável em segundo plano no Xiaomi (MIUI/HyperOS).
     */
    fun show(
        context: Context,
        eval: NativeOfferEvaluation,
        isTest: Boolean = false,
        useAccessibilityOverlay: Boolean = false
    ): Boolean {
        val canUseAccessibility =
            useAccessibilityOverlay && Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1
        val canUseAppOverlay =
            Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(context)

        if (!canUseAccessibility && !canUseAppOverlay) {
            return false
        }

        val windowContext = if (canUseAccessibility) context else context.applicationContext

        mainHandler.post {
            hideInternal()
            val layoutType = when {
                canUseAccessibility -> WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O -> WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                else -> @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE
            }

            if (!tryAttachOverlay(windowContext, eval, isTest, layoutType)) {
                // Fallback para TYPE_APPLICATION_OVERLAY se TYPE_ACCESSIBILITY_OVERLAY falhar por algum motivo
                if (canUseAccessibility && canUseAppOverlay && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    tryAttachOverlay(
                        context.applicationContext,
                        eval,
                        isTest,
                        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                    )
                }
            }
        }
        return true
    }

    private fun tryAttachOverlay(
        windowContext: Context,
        eval: NativeOfferEvaluation,
        isTest: Boolean,
        layoutType: Int
    ): Boolean {
        return try {
            val wm = windowContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager
            val card = buildOverlayView(windowContext, eval, isTest) {
                hideInternal()
            }

            val marginPx = dp(windowContext, 14)
            val screenWidth = windowContext.resources.displayMetrics.widthPixels
            val targetWidth = (screenWidth - marginPx * 2).coerceAtMost(dp(windowContext, 420))

            val params = WindowManager.LayoutParams(
                targetWidth,
                WindowManager.LayoutParams.WRAP_CONTENT,
                layoutType,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
                y = dp(windowContext, 44)
            }

            wm.addView(card, params)
            currentView = card
            activeWindowManager = wm

            val runnable = Runnable { hideInternal() }
            dismissRunnable = runnable
            mainHandler.postDelayed(runnable, AUTO_DISMISS_MS)
            true
        } catch (_: Throwable) {
            currentView = null
            activeWindowManager = null
            false
        }
    }

    fun hide() {
        mainHandler.post {
            hideInternal()
        }
    }

    private fun hideInternal() {
        dismissRunnable?.let { mainHandler.removeCallbacks(it) }
        dismissRunnable = null
        val view = currentView ?: return
        val wm = activeWindowManager
        currentView = null
        activeWindowManager = null
        try {
            wm?.removeView(view)
        } catch (_: Throwable) {
            // Ignore if already detached
        }
    }

    private fun buildOverlayView(
        context: Context,
        eval: NativeOfferEvaluation,
        isTest: Boolean,
        onDismiss: () -> Unit
    ): View {
        val accentColor = when (eval.verdict) {
            "accept" -> Color.parseColor("#22C55E")
            "consider" -> Color.parseColor("#F59E0B")
            else -> Color.parseColor("#EF4444")
        }
        val badgeBg = when (eval.verdict) {
            "accept" -> Color.parseColor("#2922C55E")
            "consider" -> Color.parseColor("#29F59E0B")
            else -> Color.parseColor("#29EF4444")
        }

        val container = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            val padH = dp(context, 14)
            val padV = dp(context, 12)
            setPadding(padH, padV, padH, padV)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F50D131B"))
                cornerRadius = dp(context, 18).toFloat()
                setStroke(dp(context, 2), accentColor)
            }
            elevation = dp(context, 12).toFloat()
            setOnClickListener { onDismiss() }
        }

        val topRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val verdictPill = TextView(context).apply {
            text = eval.verdictTitle
            setTextColor(accentColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTypeface(null, Typeface.BOLD)
            setPadding(dp(context, 10), dp(context, 4), dp(context, 10), dp(context, 4))
            background = GradientDrawable().apply {
                setColor(badgeBg)
                cornerRadius = dp(context, 999).toFloat()
                setStroke(dp(context, 1), accentColor)
            }
        }

        val modeLabel = if (eval.evaluationMode == "net") "Líquido" else "Bruto"
        val subtitle = TextView(context).apply {
            text = if (isTest) "  RotaLucro • Teste ($modeLabel)" else "  RotaLucro • $modeLabel"
            setTextColor(Color.parseColor("#9AA8B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }

        val closeBtn = TextView(context).apply {
            text = "✕"
            setTextColor(Color.parseColor("#9AA8B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setTypeface(null, Typeface.BOLD)
            setPadding(dp(context, 8), dp(context, 2), dp(context, 4), dp(context, 2))
            setOnClickListener { onDismiss() }
        }

        topRow.addView(verdictPill)
        topRow.addView(subtitle)
        topRow.addView(closeBtn)
        container.addView(topRow)

        val kpiRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
            lp.topMargin = dp(context, 10)
            layoutParams = lp
        }

        val kmCol = buildMetricBlock(
            context,
            label = if (eval.evaluationMode == "net") "LÍQUIDO / KM" else "BRUTO / KM",
            value = UberOfferParser.formatBrl(eval.evaluatedPerKm),
            valueColor = if (eval.meetsKmGoal) Color.parseColor("#22C55E") else Color.parseColor("#F3F6FA")
        )
        val hourCol = buildMetricBlock(
            context,
            label = if (eval.evaluationMode == "net") "LÍQUIDO / HORA" else "BRUTO / HORA",
            value = UberOfferParser.formatBrl(eval.evaluatedPerHour),
            valueColor = if (eval.meetsHourGoal) Color.parseColor("#22C55E") else Color.parseColor("#F3F6FA")
        )
        val profitCol = buildMetricBlock(
            context,
            label = "LUCRO",
            value = UberOfferParser.formatBrl(eval.netProfit),
            valueColor = if (eval.netProfit > 0) Color.parseColor("#22C55E") else Color.parseColor("#EF4444")
        )

        kpiRow.addView(kmCol)
        kpiRow.addView(hourCol)
        kpiRow.addView(profitCol)
        container.addView(kpiRow)

        val footer = TextView(context).apply {
            val mins = eval.totalDurationMin.roundToInt()
            text = "Oferta ${UberOfferParser.formatBrl(eval.grossFare)} • ${UberOfferParser.formatKm(eval.totalDistanceKm)} • $mins min • Toque para fechar"
            setTextColor(Color.parseColor("#9AA8B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
            lp.topMargin = dp(context, 8)
            layoutParams = lp
        }
        container.addView(footer)

        return container
    }

    private fun buildMetricBlock(
        context: Context,
        label: String,
        value: String,
        valueColor: Int
    ): LinearLayout {
        return LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)

            addView(TextView(context).apply {
                text = label
                setTextColor(Color.parseColor("#6D7C8E"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                setTypeface(null, Typeface.BOLD)
            })
            addView(TextView(context).apply {
                text = value
                setTextColor(valueColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
                setTypeface(null, Typeface.BOLD)
            })
        }
    }

    private fun dp(context: Context, value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            context.resources.displayMetrics
        ).roundToInt()
    }
}
