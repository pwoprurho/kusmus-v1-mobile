package com.pocketpal

import com.facebook.react.bridge.*
import java.util.Locale

class NativeFirewallModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    // Simple blocklist for dynamic redacting/filtering in "Public" mode
    private val blocklist = listOf(
        "classified",
        "nuclear codes",
        "confidential weapon",
        "top secret government"
    )

    override fun getName(): String = "NativeFirewallModule"

    /**
     * Intercept and evaluate prompts. Returns a map with either:
     * - allowed: true
     * - allowed: false (with error/redacted information)
     */
    @ReactMethod
    fun evaluatePrompt(prompt: String, isEnterpriseMode: Boolean, promise: Promise) {
        val response = Arguments.createMap()
        
        if (isEnterpriseMode) {
            // Enterprise/Government mode bypasses security redaction
            response.putBoolean("allowed", true)
            response.putString("redactedPrompt", prompt)
            promise.resolve(response)
            return
        }

        val lowerPrompt = prompt.lowercase(Locale.ROOT)
        for (blockedWord in blocklist) {
            if (lowerPrompt.contains(blockedWord)) {
                response.putBoolean("allowed", false)
                response.putString("reason", "Prompt contains restricted terminology under Public Mode policy.")
                promise.resolve(response)
                return
            }
        }

        // Return clean prompt
        response.putBoolean("allowed", true)
        response.putString("redactedPrompt", prompt)
        promise.resolve(response)
    }
}
