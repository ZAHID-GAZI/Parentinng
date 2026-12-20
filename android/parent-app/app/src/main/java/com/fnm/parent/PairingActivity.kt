package com.fnm.parent

import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class PairingActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_pairing)

        findViewById<Button>(R.id.createPairingButton).setOnClickListener {
            findViewById<TextView>(R.id.statusText).text =
                "Sign in to FNM in the browser, then open Add Device and scan the QR."
        }
    }
}
