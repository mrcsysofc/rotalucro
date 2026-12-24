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

data class CaptureDiagnostic(
    val lastUberEventAt: Long,
    val uberEventsCount: Int,
    val lastMessage: String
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
    private const val KEY_LAST_UBER_EVENT_AT = "last_uber_event_at"
    private const val KEY_UBER_EVENTS_COUNT = "uber_events_count"
    private const val KEY_LAST_DIAGNOSTIC = "last_diagnostic_msg"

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

    fun recordUberEvent(context: Context, message: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val count = prefs.getInt(KEY_UBER_EVENTS_COUNT, 0) + 1
        prefs.edit()
            .putLong(KEY_LAST_UBER_EVENT_AT, System.currentTimeMillis())
            .putInt(KEY_UBER_EVENTS_COUNT, count)
            .putString(KEY_LAST_DIAGNOSTIC, message)
            .apply()
    }

    fun getDiagnostic(context: Context): CaptureDiagnostic {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return CaptureDiagnostic(
            lastUberEventAt = prefs.getLong(KEY_LAST_UBER_EVENT_AT, 0L),
            uberEventsCount = prefs.getInt(KEY_UBER_EVENTS_COUNT, 0),
            lastMessage = prefs.getString(KEY_LAST_DIAGNOSTIC, "Aguardando eventos da Uber Driver")
                ?: "Aguardando eventos da Uber Driver"
        )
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
