package com.mrcsysofc.rotalucro.capture

import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class UberCaptureModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "UberCapture"

    @ReactMethod
    fun getStatus(promise: Promise) {
        try {
            val overlayGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Settings.canDrawOverlays(reactContext)
            } else {
                true
            }
            val accessibilityEnabled = isAccessibilityServiceEnabled()
            val captureEnabled = CapturePrefs.isEnabled(reactContext)
            val lastCaptureJson = CapturePrefs.getLastCaptureJson(reactContext)

            val map = Arguments.createMap().apply {
                putBoolean("overlayGranted", overlayGranted)
                putBoolean("accessibilityEnabled", accessibilityEnabled)
                putBoolean("captureEnabled", captureEnabled)
                if (lastCaptureJson != null) {
                    putString("lastCaptureJson", lastCaptureJson)
                } else {
                    putNull("lastCaptureJson")
                }
            }
            promise.resolve(map)
        } catch (e: Throwable) {
            promise.reject("STATUS_ERROR", e)
        }
    }

    @ReactMethod
    fun syncSettings(
        costPerKm: Double,
        evaluationMode: String,
        minPerKm: Double,
        minPerHour: Double,
        cautionTolerancePercent: Double
    ) {
        CapturePrefs.saveSettings(
            reactContext,
            costPerKm = costPerKm,
            evaluationMode = evaluationMode,
            minPerKm = minPerKm,
            minPerHour = minPerHour,
            cautionTolerancePercent = cautionTolerancePercent
        )
    }

    @ReactMethod
    fun setCaptureEnabled(enabled: Boolean) {
        CapturePrefs.setEnabled(reactContext, enabled)
        if (!enabled) {
            FloatingOverlayManager.hide(reactContext)
        }
    }

    @ReactMethod
    fun openOverlaySettings() {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:${reactContext.packageName}")
            )
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.parse("package:${reactContext.packageName}")
            }
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun openAccessibilitySettings() {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun openAppDetailsSettings() {
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:${reactContext.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun showTestOverlay(promise: Promise) {
        val canDraw = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Settings.canDrawOverlays(reactContext)
        } else {
            true
        }
        if (!canDraw) {
            promise.resolve(false)
            return
        }

        val sampleLines = listOf(
            "UberX",
            "R$ 24,50",
            "5 min (1,8 km) de distância",
            "Viagem de 18 min (8,4 km)"
        )
        val parsed = UberOfferParser.parseOfferLines(sampleLines)
        if (parsed == null) {
            promise.resolve(false)
            return
        }

        val settings = CapturePrefs.getSettings(reactContext)
        val eval = UberOfferParser.evaluateOffer(parsed, settings)
        CapturePrefs.saveLastCapture(reactContext, eval, isTest = true)
        FloatingOverlayManager.show(reactContext, eval, isTest = true)
        promise.resolve(true)
    }

    @ReactMethod
    fun hideOverlay() {
        FloatingOverlayManager.hide(reactContext)
    }

    private fun isAccessibilityServiceEnabled(): Boolean {
        val expectedComponent = ComponentName(
            reactContext.packageName,
            UberOfferAccessibilityService::class.java.name
        ).flattenToString()

        val enabledServices = Settings.Secure.getString(
            reactContext.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false

        return enabledServices
            .split(':')
            .any { it.equals(expectedComponent, ignoreCase = true) }
    }
}
