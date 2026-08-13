package org.kusmus

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import android.content.Intent
import android.content.Context
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

class SystemOneObserverService : NotificationListenerService() {
    private val TAG = "SystemOneObserver"

    override fun onListenerConnected() {
        Log.d(TAG, "System 1 Observer Connected.")
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val packageName = sbn.packageName
        
        // System 1 Threshold Evaluator (Filter out noise)
        // Focus on typical messaging apps (WhatsApp, SMS, Telegram, Gmail)
        val isTargetApp = packageName.contains("whatsapp") || 
                          packageName.contains("messaging") ||
                          packageName.contains("telegram") ||
                          packageName.contains("gmail")

        if (isTargetApp) {
            val extras = sbn.notification.extras
            val title = extras.getString("android.title")
            val text = extras.getCharSequence("android.text")?.toString()

            if (text != null) {
                Log.d(TAG, "Actionable Event Detected [Threshold Met]: $packageName - $text")
                triggerSystem2(packageName, title ?: "Unknown", text)
            }
        }
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        // Handle if needed
    }

    private fun triggerSystem2(app: String, sender: String, message: String) {
        val serviceIntent = Intent(applicationContext, System2HeadlessService::class.java)
        serviceIntent.putExtra("app", app)
        serviceIntent.putExtra("sender", sender)
        serviceIntent.putExtra("message", message)
        applicationContext.startService(serviceIntent)
    }
}

class System2HeadlessService : HeadlessJsTaskService() {
    override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
        if (intent != null && intent.extras != null) {
            val extras = Arguments.createMap()
            extras.putString("app", intent.getStringExtra("app"))
            extras.putString("sender", intent.getStringExtra("sender"))
            extras.putString("message", intent.getStringExtra("message"))
            
            return HeadlessJsTaskConfig(
                "System2DispatcherTask",
                extras,
                10000, // timeout for the task
                true // allowedInForeground
            )
        }
        return null
    }
}
