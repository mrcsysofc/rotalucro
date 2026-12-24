package com.mrcsysofc.rotalucro.capture

import android.content.Context
import org.json.JSONObject

data class CaptureSettings(
    val enabled: Boolean,
    val costPerKm: Double,
    val evaluationMode: String,
    val minPerKm: Double,
    val minPerHour: Double,
    val cautionTolerancePercent: Double
)

object CapturePrefs {
    private const val PREFS_NAME = "rotalucro_capture_prefs"
    private const val KEY_ENABLED = "capture_enabled"
    private const val KEY_COST_PER_KM = "cost_per_km"
    private const val KEY_EVAL_MODE = "eval_mode"
    private const val KEY_MIN_PER_KM = "min_per_km"
    private const val KEY_MIN_PER_HOUR = "min_per_hour"
    private const val KEY_TOLERANCE = "caution_tolerance"
    private const val KEY_LAST_CAPTURE = "last_capture_json"

    fun getSettings(context: Context): CaptureSettings {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return CaptureSettings(
            enabled = prefs.getBoolean(KEY_ENABLED, true),
            costPerKm = java.lang.Double.longBitsToDouble(
                prefs.getLong(KEY_COST_PER_KM, java.lang.Double.doubleToRawLongBits(0.80))
            ),
            evaluationMode = prefs.getString(KEY_EVAL_MODE, "net") ?: "net",
            minPerKm = java.lang.Double.longBitsToDouble(
                prefs.getLong(KEY_MIN_PER_KM, java.lang.Double.doubleToRawLongBits(1.50))
            ),
            minPerHour = java.lang.Double.longBitsToDouble(
                prefs.getLong(KEY_MIN_PER_HOUR, java.lang.Double.doubleToRawLongBits(30.0))
            ),
            cautionTolerancePercent = java.lang.Double.longBitsToDouble(
                prefs.getLong(KEY_TOLERANCE, java.lang.Double.doubleToRawLongBits(15.0))
            )
        )
    }

    fun saveSettings(
        context: Context,
        costPerKm: Double,
        evaluationMode: String,
        minPerKm: Double,
        minPerHour: Double,
        cautionTolerancePercent: Double
    ) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putLong(KEY_COST_PER_KM, java.lang.Double.doubleToRawLongBits(costPerKm.coerceAtLeast(0.0)))
            .putString(KEY_EVAL_MODE, if (evaluationMode == "gross") "gross" else "net")
            .putLong(KEY_MIN_PER_KM, java.lang.Double.doubleToRawLongBits(minPerKm.coerceAtLeast(0.0)))
            .putLong(KEY_MIN_PER_HOUR, java.lang.Double.doubleToRawLongBits(minPerHour.coerceAtLeast(0.0)))
            .putLong(KEY_TOLERANCE, java.lang.Double.doubleToRawLongBits(cautionTolerancePercent.coerceIn(0.0, 50.0)))
            .apply()
    }

    fun setEnabled(context: Context, enabled: Boolean) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putBoolean(KEY_ENABLED, enabled).apply()
    }

    fun isEnabled(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getBoolean(KEY_ENABLED, true)
    }

    fun saveLastCapture(context: Context, eval: NativeOfferEvaluation, isTest: Boolean) {
        val obj = JSONObject().apply {
            put("timestamp", System.currentTimeMillis())
            put("isTest", isTest)
            put("fare", eval.grossFare)
            put("totalDistanceKm", eval.totalDistanceKm)
            put("totalDurationMin", eval.totalDurationMin)
            put("estimatedCost", eval.estimatedCost)
            put("netProfit", eval.netProfit)
            put("grossPerKm", eval.grossPerKm)
            put("netPerKm", eval.netPerKm)
            put("grossPerHour", eval.grossPerHour)
            put("netPerHour", eval.netPerHour)
            put("evaluatedPerKm", eval.evaluatedPerKm)
            put("evaluatedPerHour", eval.evaluatedPerHour)
            put("evaluationMode", eval.evaluationMode)
            put("verdict", eval.verdict)
            put("verdictTitle", eval.verdictTitle)
            put("verdictReason", eval.verdictReason)
        }
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_LAST_CAPTURE, obj.toString()).apply()
    }

    fun getLastCaptureJson(context: Context): String? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getString(KEY_LAST_CAPTURE, null)
    }
}
