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
            val serviceConnected = UberOfferAccessibilityService.activeInstance != null
            val captureEnabled = CapturePrefs.isEnabled(reactContext)
            val lastCaptureJson = CapturePrefs.getLastCaptureJson(reactContext)
            val diag = CapturePrefs.getDiagnostic(reactContext)

            val map = Arguments.createMap().apply {
                putBoolean("overlayGranted", overlayGranted)
                putBoolean("accessibilityEnabled", accessibilityEnabled)
                putBoolean("serviceConnected", serviceConnected)
                putBoolean("captureEnabled", captureEnabled)
                putDouble("lastUberEventAt", diag.lastUberEventAt.toDouble())
                putInt("uberEventsCount", diag.uberEventsCount)
                putString("lastDiagnostic", diag.lastMessage)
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
            FloatingOverlayManager.hide()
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
        val sampleLines = listOf(
            "UberX",
            "Exclusivo",
            "R$ 23,02",
            "Est. de R$1,17/km",
            "+R$ 1,75 incluído",
            "6 min (2.4 km)",
            "24 minutos (17.2 km)"
        )
        val parsed = UberOfferParser.parseOfferLines(sampleLines)
        if (parsed == null) {
            promise.resolve(false)
            return
        }

        val settings = CapturePrefs.getSettings(reactContext)
        val eval = UberOfferParser.evaluateOffer(parsed, settings)
        CapturePrefs.saveLastCapture(reactContext, eval, isTest = true)

        val activeService = UberOfferAccessibilityService.activeInstance
        val shown = if (activeService != null) {
            FloatingOverlayManager.show(
                context = activeService,
                eval = eval,
                isTest = true,
                useAccessibilityOverlay = true
            )
        } else {
            FloatingOverlayManager.show(
                context = reactContext,
                eval = eval,
                isTest = true,
                useAccessibilityOverlay = false
            )
        }

        promise.resolve(shown)
    }

    @ReactMethod
    fun hideOverlay() {
        FloatingOverlayManager.hide()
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
