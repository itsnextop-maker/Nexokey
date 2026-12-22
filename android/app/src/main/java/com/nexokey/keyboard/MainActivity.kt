package com.nexokey.keyboard

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val config = KeystoreConfig(this)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#07070C"))
            setPadding(48, 64, 48, 64)
        }

        root.addView(TextView(this).apply {
            text = "NEXOKEY"
            textSize = 28f
            setTextColor(Color.WHITE)
        })
        root.addView(TextView(this).apply {
            text = "Your Keyboard. Your AI. Your Language."
            textSize = 14f
            setTextColor(Color.parseColor("#A1A1AA"))
            setPadding(0, 8, 0, 32)
        })

        root.addView(Button(this).apply {
            text = "1. Enable NEXOKEY in Android Settings"
            setBackgroundColor(Color.parseColor("#5B6EF5"))
            setTextColor(Color.WHITE)
            setOnClickListener { startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS)) }
        })

        root.addView(Button(this).apply {
            text = "2. Select NEXOKEY as Active Keyboard"
            setOnClickListener {
                val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
                imm.showInputMethodPicker()
            }
        })

        root.addView(TextView(this).apply {
            text = "AI Provider Setup (Stored in Android Keystore)"
            textSize = 15f
            setTextColor(Color.WHITE)
            setPadding(0, 48, 0, 12)
        })

        val baseUrlInput = EditText(this).apply {
            hint = "OpenAI-compatible endpoint URL"
            setText(config.getBaseUrl())
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
        }
        val modelInput = EditText(this).apply {
            hint = "Model name"
            setText(config.getModel())
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
        }
        val keyInput = EditText(this).apply {
            hint = "Paste API key (encrypted via Keystore)"
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
        }

        root.addView(baseUrlInput)
        root.addView(modelInput)
        root.addView(keyInput)
        root.addView(Button(this).apply {
            text = "Save AI Settings Securely"
            setOnClickListener {
                config.saveBaseUrl(baseUrlInput.text.toString())
                config.saveModel(modelInput.text.toString())
                if (keyInput.text.isNotBlank()) config.saveApiKey(keyInput.text.toString())
                Toast.makeText(this@MainActivity, "Saved in Android Keystore", Toast.LENGTH_SHORT).show()
            }
        })

        root.addView(TextView(this).apply {
            text = "Test Typing Here"
            setTextColor(Color.parseColor("#A1A1AA"))
            setPadding(0, 40, 0, 8)
        })
        root.addView(EditText(this).apply {
            hint = "Tap to open NEXOKEY keyboard..."
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
        })

        setContentView(ScrollView(this).apply {
            setBackgroundColor(Color.parseColor("#07070C"))
            addView(root)
        })
    }
}
