package com.fnm.child

import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class ConsentActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_consent)

        findViewById<Button>(R.id.openNotificationAccess).setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
        findViewById<Button>(R.id.stopSync).setOnClickListener {
            getSharedPreferences("fnm_consent", MODE_PRIVATE)
                .edit()
                .putBoolean("sync_active", false)
                .apply()
            findViewById<TextView>(R.id.syncStatus).text =
                "Notification sync stopped."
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
