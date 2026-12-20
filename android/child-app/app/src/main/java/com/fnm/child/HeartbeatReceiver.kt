package com.fnm.child

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class HeartbeatReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val prefs = context.getSharedPreferences("fnm_session", Context.MODE_PRIVATE)
        val baseUrl = prefs.getString("apiBaseUrl", null) ?: return
        val token = prefs.getString("sessionToken", null) ?: return
        val deviceId = prefs.getString("deviceId", null) ?: return
        val consent = context.getSharedPreferences("fnm_consent", Context.MODE_PRIVATE)
            .getBoolean("sync_active", false)
        if (!consent) return

        Thread {
            try {
                val connection = URL("$baseUrl/api/devices/$deviceId/heartbeat")
                    .openConnection() as HttpURLConnection
                connection.requestMethod = "POST"
                connection.setRequestProperty("Authorization", "Bearer $token")
                connection.setRequestProperty("Content-Type", "application/json")
                connection.doOutput = true
                connection.outputStream.use {
                    it.write(JSONObject().put("syncInProgress", false).toString().toByteArray())
                }
                connection.responseCode
                connection.disconnect()
            } catch (_: Exception) {
                // The next 60-second heartbeat retries.
            }
        }.start()
    }
}
