package com.pocketpal

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class NativeOCRModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String {
        return "NativeOCRModule"
    }

    @ReactMethod
    fun recognizeText(imageUri: String, promise: Promise) {
        try {
            // Mock offline native OCR text extraction
            val cleanUri = imageUri.substringAfterLast("/")
            val resultText = "[OCR Scan Result from $cleanUri]\n" +
                    "Theorem 3.1: Let G be a connected local network of SLMs.\n" +
                    "The consensus time is bounded by O(D) where D is the diameter of the network.\n" +
                    "Energy constraints limit individual node computations."
            promise.resolve(resultText)
        } catch (e: Exception) {
            promise.reject("OCR_FAILED", e.message)
        }
    }
}
