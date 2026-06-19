package com.pocketpal

import com.facebook.react.bridge.*
import java.util.Locale

class NativeFirewallModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    // Base64 encoded blocklist to avoid simple string dumps on the binary
    private val obfuscatedBlocklist = listOf(
        "Y2xhc3NpZmllZA==",
        "bnVjbGVhciBjb2Rlcw==",
        "Y29uZmlkZW50aWFsIHdlYXBvbg==",
        "dG9wIHNlY3JldCBnb3Zlcm5tZW50"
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
        for (encodedWord in obfuscatedBlocklist) {
            try {
                val decodedBytes = android.util.Base64.decode(encodedWord, android.util.Base64.DEFAULT)
                val blockedWord = String(decodedBytes, Charsets.UTF_8).trim()
                if (lowerPrompt.contains(blockedWord)) {
                    response.putBoolean("allowed", false)
                    response.putString("reason", "Prompt contains restricted terminology under Public Mode policy.")
                    promise.resolve(response)
                    return
                }
            } catch (e: Exception) {
                // Ignore decoding errors
            }
        }

        // Return clean prompt
        response.putBoolean("allowed", true)
        response.putString("redactedPrompt", prompt)
        promise.resolve(response)
    }
}
