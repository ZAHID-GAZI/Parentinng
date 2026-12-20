package com.fnm.child

import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import androidx.activity.result.contract.ActivityResultContracts
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import org.json.JSONObject

class ConsentActivity : AppCompatActivity() {
    private val qrScanner = registerForActivityResult(ScanContract()) { result ->
        val payload = result.contents ?: return@registerForActivityResult
        try {
            val json = JSONObject(payload)
            val pairingToken = json.getString("token")
            val apiBaseUrl = json.getString("apiBaseUrl")
            PairingManager.pair(this, apiBaseUrl, pairingToken) { success, message ->
                runOnUiThread {
                    findViewById<TextView>(R.id.syncStatus).text = message
                    if (success) {
                        getSharedPreferences("fnm_consent", MODE_PRIVATE)
                            .edit()
                            .putBoolean("sync_active", true)
                            .apply()
                        HeartbeatScheduler.start(this)
                    }
                }
            }
        } catch (_: Exception) {
            findViewById<TextView>(R.id.syncStatus).text =
                "Invalid pairing QR."
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_consent)

        findViewById<Button>(R.id.scanPairingQr).setOnClickListener {
            qrScanner.launch(ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE)
                .setPrompt("Scan the FNM pairing QR"))
        }
        findViewById<Button>(R.id.openNotificationAccess).setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
        findViewById<Button>(R.id.stopSync).setOnClickListener {
            getSharedPreferences("fnm_consent", MODE_PRIVATE)
                .edit()
                .putBoolean("sync_active", false)
                .apply()
            PairingManager.stop(this) { sent ->
                runOnUiThread {
                    findViewById<TextView>(R.id.syncStatus).text =
                        if (sent) "Notification sync stopped. The server audit was updated."
                        else "Notification sync stopped. The server update will retry later."
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        val active = getSharedPreferences("fnm_consent", MODE_PRIVATE)
            .getBoolean("sync_active", false)
        findViewById<TextView>(R.id.syncStatus).text =
            if (active) "Notification sync is active." else "Notification sync is stopped."
    }
}
