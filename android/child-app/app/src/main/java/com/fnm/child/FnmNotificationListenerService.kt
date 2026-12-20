package com.fnm.child

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

class FnmNotificationListenerService : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val active = getSharedPreferences("fnm_consent", MODE_PRIVATE)
            .getBoolean("sync_active", false)
        if (!active) return

        val packageName = sbn.packageName
        val excluded = setOf(
            "com.google.android.apps.authenticator",
            "com.microsoft.authenticator",
            "com.lastpass",
            "com.dashlane",
            "com.onepassword"
        )
        if (packageName in excluded) return

        val extras = sbn.notification.extras
        val title = extras.getCharSequence("android.title")?.toString().orEmpty()
        val text = extras.getCharSequence("android.text")?.toString().orEmpty()
        val otpPattern = Regex(
            "(otp|one[- ]time|verification|security).{0,20}(code|pin)?.{0,20}[0-9]{4,8}",
            RegexOption.IGNORE_CASE
        )
        if (otpPattern.containsMatchIn(title) || otpPattern.containsMatchIn(text)) return

        val prefs = getSharedPreferences("fnm_session", MODE_PRIVATE)
        val baseUrl = prefs.getString("apiBaseUrl", null) ?: return
        val sessionToken = prefs.getString("sessionToken", null) ?: return
        val deviceId = prefs.getString("deviceId", null) ?: return

        val payload = JSONObject()
            .put("packageName", packageName)
            .put("category", sbn.notification.category)
            .put("title", null)
            .put("content", null)
            .put("deliveredAt", java.time.Instant.ofEpochMilli(sbn.postTime).toString())

        Thread {
            try {
                val connection = URL("$baseUrl/api/notifications").openConnection() as HttpURLConnection
                connection.requestMethod = "POST"
                connection.setRequestProperty("Authorization", "Bearer $sessionToken")
                connection.setRequestProperty("Content-Type", "application/json")
                connection.doOutput = true
                connection.outputStream.use { it.write(payload.toString().toByteArray()) }
                connection.responseCode
                connection.disconnect()
            } catch (_: Exception) {
                // Sync is retried by the next accepted notification or heartbeat.
            }
        }.start()
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) = Unit
}
