package com.pocketpal

import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.content.Context
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule

class ScreenShareModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    private val CAPTURE_PERMISSION_REQUEST_CODE = 1001
    private var pendingPromise: Promise? = null
    private var mediaProjectionManager: MediaProjectionManager? = null

    init {
        reactContext.addActivityEventListener(this)
        mediaProjectionManager = reactContext.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
    }

    override fun getName(): String {
        return "ScreenShareModule"
    }

    @ReactMethod
    fun startCapture(promise: Promise) {
        val activity = currentActivity
        if (activity == null) {
            promise.reject("E_ACTIVITY_DOES_NOT_EXIST", "Activity doesn't exist")
            return
        }
        pendingPromise = promise
        val captureIntent = mediaProjectionManager?.createScreenCaptureIntent()
        activity.startActivityForResult(captureIntent, CAPTURE_PERMISSION_REQUEST_CODE)
    }

    @ReactMethod
    fun stopCapture(promise: Promise) {
        sendEvent("onCaptureStopped", null)
        promise.resolve(true)
    }

    @ReactMethod
    fun startMic(promise: Promise) {
        promise.resolve(true)
    }

    @ReactMethod
    fun stopMic(promise: Promise) {
        promise.resolve(true)
    }

    @ReactMethod
    fun setMicMute(mute: Boolean, promise: Promise) {
        promise.resolve(true)
    }

    @ReactMethod
    fun setSpeakerVolume(level: Double, promise: Promise) {
        promise.resolve(true)
    }

    @ReactMethod
    fun setBrightness(level: Double, promise: Promise) {
        val activity = currentActivity
        if (activity != null) {
            activity.runOnUiThread {
                try {
                    val layoutParams = activity.window.attributes
                    layoutParams.screenBrightness = level.toFloat()
                    activity.window.attributes = layoutParams
                    promise.resolve(true)
                } catch (e: Exception) {
                    promise.reject("E_BRIGHTNESS_FAILED", e.message)
                }
            }
        } else {
            promise.reject("E_NO_ACTIVITY", "Activity is null")
        }
    }

    override fun onActivityResult(activity: Activity?, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == CAPTURE_PERMISSION_REQUEST_CODE) {
            if (resultCode == Activity.RESULT_OK && data != null) {
                sendEvent("onCaptureStarted", null)
                pendingPromise?.resolve(true)
            } else {
                pendingPromise?.reject("E_CAPTURE_DENIED", "Screen capture permission denied")
            }
            pendingPromise = null
        }
    }

    override fun onNewIntent(intent: Intent?) {}

    private fun sendEvent(eventName: String, params: WritableMap?) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }
}