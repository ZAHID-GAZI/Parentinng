package com.fnm.child

import android.content.Context
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object PairingManager {
    fun stop(context: Context, callback: (Boolean) -> Unit = {}) {
        val prefs = context.getSharedPreferences("fnm_session", Context.MODE_PRIVATE)
        val baseUrl = prefs.getString("apiBaseUrl", null)
        val token = prefs.getString("sessionToken", null)
        val deviceId = prefs.getString("deviceId", null)
        if (baseUrl == null || token == null || deviceId == null) {
            callback(true)
            return
        }
        Thread {
            try {
                val connection = URL("$baseUrl/api/devices/$deviceId/consent/stop")
                    .openConnection() as HttpURLConnection
                connection.requestMethod = "POST"
                connection.setRequestProperty("Authorization", "Bearer $token")
                connection.responseCode
                connection.disconnect()
                callback(true)
            } catch (_: Exception) {
                callback(false)
            }
        }.start()
    }
    fun pair(
        context: Context,
        apiBaseUrl: String,
        pairingToken: String,
        callback: (Boolean, String) -> Unit
    ) {
        Thread {
            try {
                val payload = JSONObject().put("pairingToken", pairingToken)
                val connection = URL("$apiBaseUrl/api/pairings/consume")
                    .openConnection() as HttpURLConnection
                connection.requestMethod = "POST"
                connection.setRequestProperty("Content-Type", "application/json")
                connection.doOutput = true
                connection.outputStream.use { it.write(payload.toString().toByteArray()) }
                if (connection.responseCode != 201) {
                    callback(false, "Pairing failed or the QR expired.")
                    connection.disconnect()
                    return@Thread
                }
                val response = connection.inputStream.bufferedReader().use { it.readText() }
                val json = JSONObject(response)
                context.getSharedPreferences("fnm_session", Context.MODE_PRIVATE)
                    .edit()
                    .putString("apiBaseUrl", apiBaseUrl)
                    .putString("sessionToken", json.getString("sessionToken"))
                    .putString("deviceId", json.getString("deviceId"))
                    .putString("displayId", json.getString("displayId"))
                    .apply()
                callback(true, "Paired successfully. Sync is visible and active.")
                connection.disconnect()
            } catch (_: Exception) {
                callback(false, "Pairing could not reach the FNM server.")
            }
        }.start()
    }
}
