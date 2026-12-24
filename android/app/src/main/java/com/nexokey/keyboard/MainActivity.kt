package com.nexokey.keyboard

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

/**
 * NEXOKEY Studio companion app:
 * - Hero logo header + quick keyboard activation & live test box
 * - Live mini keyboard preview
 * - Theme presets, custom gallery photo picker, opacity/dim sliders, accents, borders, height
 * - Auto-correct, auto-capitalize, and haptic toggles
 * - Android Keystore-encrypted AI provider configuration
 */
class MainActivity : AppCompatActivity() {
    private val bgScreen = Color.parseColor("#06070B")
    private val bgCard = Color.parseColor("#11131C")
    private val borderCard = Color.parseColor("#232638")
    private val bgInput = Color.parseColor("#0B0C13")
    private val textPrimary = Color.WHITE
    private val textSecondary = Color.parseColor("#9CA3AF")
    private val accentIndigo = Color.parseColor("#5B6EF5")
    private val accentSoft = Color.parseColor("#1E223D")
    private val dangerBg = Color.parseColor("#2A1219")
    private val dangerText = Color.parseColor("#FDA4AF")

    private lateinit var previewFrame: FrameLayout
    private lateinit var previewPhoto: ImageView
    private lateinit var previewDim: View
    private lateinit var previewKeysHost: LinearLayout
    private lateinit var presetRow: LinearLayout
    private lateinit var accentRow: LinearLayout
    private lateinit var heightRow: LinearLayout
    private lateinit var autocorrectRow: LinearLayout
    private lateinit var hapticRow: LinearLayout
    private lateinit var handedRow: LinearLayout
    private lateinit var removePhotoBtn: TextView
    private lateinit var opacityLabel: TextView
    private lateinit var dimLabel: TextView
    private lateinit var opacitySeek: SeekBar
    private lateinit var dimSeek: SeekBar

    private var micPermBtn: TextView? = null

    private val pickPhotoLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            val saved = ThemeManager.savePhotoFromUri(this, uri)
            if (saved) {
                Toast.makeText(this, "Photo theme applied!", Toast.LENGTH_SHORT).show()
                refreshThemeUi()
            } else {
                Toast.makeText(this, "Could not read that image. Try another photo.", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private val micPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            Toast.makeText(this, "Microphone enabled for voice typing!", Toast.LENGTH_SHORT).show()
        } else {
            Toast.makeText(this, "Mic permission denied. Voice typing won't work until allowed.", Toast.LENGTH_LONG).show()
        }
        refreshMicButton()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = bgScreen
        window.navigationBarColor = bgScreen

        val secureConfig = KeystoreConfig(this)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(20), dp(16), dp(28))
        }

        // 1. Hero Header with NEXOKEY Logo
        root.addView(buildHeroHeader())

        // 2. Live Keyboard Preview Card
        root.addView(buildPreviewCard())

        // 3. Quick Setup Card
        root.addView(buildSetupCard())

        // 4. Themes & Custom Photo Background Card
        root.addView(buildThemeCard())

        // 5. Languages Menu Card (11 languages)
        root.addView(buildLanguagesCard())

        // 6. Pro Settings & Behavior Card
        root.addView(buildTypingCard())

        // 7. AI Provider Card (Android Keystore)
        root.addView(buildAiCard(secureConfig))

        val footer = TextView(this).apply {
            text = "Offline-first • Zero keystroke telemetry • Password fields locked"
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#6B7280"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(0, dp(10), 0, dp(8))
        }
        root.addView(footer)

        val scroll = ScrollView(this).apply {
            setBackgroundColor(bgScreen)
            isVerticalScrollBarEnabled = false
            addView(root)
        }
        setContentView(scroll)

        refreshThemeUi()
        refreshMicButton()
        if (intent?.getBooleanExtra("request_mic", false) == true) {
            requestMicPermissionIfNeeded()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.getBooleanExtra("request_mic", false)) {
            requestMicPermissionIfNeeded()
        }
    }

    private fun requestMicPermissionIfNeeded() {
        val granted = ContextCompat.checkSelfPermission(
            this, Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (!granted) {
            micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        } else {
            Toast.makeText(this, "Microphone permission is already active!", Toast.LENGTH_SHORT).show()
        }
    }

    private fun refreshMicButton() {
        val btn = micPermBtn ?: return
        val granted = ContextCompat.checkSelfPermission(
            this, Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        btn.text = if (granted) "Mic Permission: Granted" else "3. Allow Microphone (Voice)"
        btn.background = roundRect(
            if (granted) Color.parseColor("#0F2E22") else accentSoft,
            dp(12).toFloat(),
            null,
            0
        )
        btn.setTextColor(if (granted) Color.parseColor("#6EE7B7") else Color.parseColor("#E0E7FF"))
    }

    private fun buildHeroHeader(): View {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = roundRect(Color.parseColor("#0D0F18"), dp(20).toFloat(), Color.parseColor("#2A2E4D"), dp(1))
            setPadding(dp(16), dp(16), dp(16), dp(16))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(14) }
        }

        val logo = ImageView(this).apply {
            setImageResource(R.drawable.nexokey_logo)
            scaleType = ImageView.ScaleType.CENTER_CROP
            background = roundRect(Color.BLACK, dp(14).toFloat(), Color.parseColor("#3B4278"), dp(1))
            clipToOutline = true
            layoutParams = LinearLayout.LayoutParams(dp(58), dp(58)).apply { rightMargin = dp(14) }
        }

        val textCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        textCol.addView(TextView(this).apply {
            text = "NEXOKEY"
            setTextColor(textPrimary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
            typeface = Typeface.DEFAULT_BOLD
            letterSpacing = 0.08f
        })
        textCol.addView(TextView(this).apply {
            text = "Your Keyboard. Your AI. Your Language."
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, dp(2), 0, dp(6))
        })
        textCol.addView(TextView(this).apply {
            text = "  11 Languages • Mic • Gemini AI  "
            setTextColor(Color.parseColor("#C7D2FE"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            typeface = Typeface.DEFAULT_BOLD
            background = roundRect(accentSoft, dp(8).toFloat(), null, 0)
            setPadding(dp(4), dp(3), dp(4), dp(3))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
            )
        })

        card.addView(logo)
        card.addView(textCol)
        return card
    }

    private fun buildPreviewCard(): View {
        val card = makeSectionCard("LIVE PREVIEW")
        previewFrame = FrameLayout(this).apply {
            background = roundRect(Color.BLACK, dp(14).toFloat(), borderCard, dp(1))
            clipToOutline = true
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(174)
            )
        }
        previewPhoto = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        previewDim = View(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        previewKeysHost = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(8), dp(8), dp(8), dp(8))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        previewFrame.addView(previewPhoto)
        previewFrame.addView(previewDim)
        previewFrame.addView(previewKeysHost)
        card.addView(previewFrame)
        return card
    }

    private fun buildSetupCard(): View {
        val card = makeSectionCard("QUICK SETUP")
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(10) }
        }
        val enableBtn = makePillButton("1. Enable Keyboard", accentIndigo, Color.WHITE) {
            startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(44), 1f).apply { rightMargin = dp(6) }
        }
        val selectBtn = makePillButton("2. Select Active", Color.parseColor("#1F2335"), Color.WHITE) {
            val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
            imm.showInputMethodPicker()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(44), 1f).apply { leftMargin = dp(6) }
        }
        row.addView(enableBtn)
        row.addView(selectBtn)
        card.addView(row)

        val micBtn = makePillButton("3. Allow Microphone (Voice)", accentSoft, Color.parseColor("#E0E7FF")) {
            requestMicPermissionIfNeeded()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(42)
            ).apply { bottomMargin = dp(10) }
        }
        micPermBtn = micBtn
        card.addView(micBtn)

        val testInput = makeStyledInput("Tap here to test NEXOKEY (try 'teh', 'ami', or 'hola')...")
        card.addView(testInput)
        return card
    }

    private fun buildThemeCard(): View {
        val card = makeSectionCard("THEMES & PHOTO BACKGROUND")

        val presetScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(12) }
        }
        presetRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        presetScroll.addView(presetRow)
        card.addView(presetScroll)

        // Photo action buttons
        val photoBtns = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(12) }
        }
        val pickBtn = makePillButton("Choose Photo from Gallery", accentSoft, Color.parseColor("#E0E7FF")) {
            pickPhotoLauncher.launch(arrayOf("image/*"))
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(42), 1.6f).apply { rightMargin = dp(6) }
        }
        removePhotoBtn = makePillButton("Remove Photo", dangerBg, dangerText) {
            ThemeManager.clearPhoto(this)
            Toast.makeText(this, "Photo removed", Toast.LENGTH_SHORT).show()
            refreshThemeUi()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(42), 1f).apply { leftMargin = dp(6) }
        }
        photoBtns.addView(pickBtn)
        photoBtns.addView(removePhotoBtn)
        card.addView(photoBtns)

        // Key Opacity slider
        opacityLabel = TextView(this).apply {
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        }
        opacitySeek = SeekBar(this).apply {
            max = 80 // represents 20..100
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                    val pct = 20 + progress
                    opacityLabel.text = "Key Opacity: $pct%"
                    if (fromUser) {
                        ThemeManager.setKeyOpacity(this@MainActivity, pct)
                        renderMiniPreview()
                    }
                }
                override fun onStartTrackingTouch(sb: SeekBar?) {}
                override fun onStopTrackingTouch(sb: SeekBar?) {}
            })
        }
        card.addView(opacityLabel)
        card.addView(opacitySeek)

        // Photo Dim slider
        dimLabel = TextView(this).apply {
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, dp(8), 0, 0)
        }
        dimSeek = SeekBar(this).apply {
            max = 85 // represents 0..85
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                    dimLabel.text = "Photo Dim Overlay: $progress%"
                    if (fromUser) {
                        ThemeManager.setBgDim(this@MainActivity, progress)
                        renderMiniPreview()
                    }
                }
                override fun onStartTrackingTouch(sb: SeekBar?) {}
                override fun onStopTrackingTouch(sb: SeekBar?) {}
            })
        }
        card.addView(dimLabel)
        card.addView(dimSeek)

        // Accent Color Swatches
        card.addView(TextView(this).apply {
            text = "Accent Color"
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, dp(10), 0, dp(6))
        })
        val accentScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        accentRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        accentScroll.addView(accentRow)
        card.addView(accentScroll)

        // Keyboard Height Selector
        card.addView(TextView(this).apply {
            text = "Keyboard Height"
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, dp(12), 0, dp(6))
        })
        heightRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        card.addView(heightRow)

        // Key Borders Toggle
        val cfg = ThemeManager.load(this)
        card.addView(makeSwitchRow("Key Borders & Glow", "Adds subtle outlined edges to keys", cfg.showKeyBorders) { checked ->
            ThemeManager.setShowKeyBorders(this, checked)
            renderMiniPreview()
        })

        return card
    }

    private fun buildLanguagesCard(): View {
        val card = makeSectionCard("LANGUAGES (SWITCH VIA GLOBE KEY)")
        card.addView(TextView(this).apply {
            text = "Enable the keyboards you want on the Globe key. Changes apply instantly."
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(0, 0, 0, dp(6))
        })

        val enabledSet = ThemeManager.load(this).enabledLanguages.toMutableSet()
        for (lang in MultilingualEngine.Lang.values()) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(7), 0, dp(5))
            }
            val texts = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    rightMargin = dp(10)
                }
            }
            texts.addView(TextView(this).apply {
                text = lang.displayName
                setTextColor(textPrimary)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                typeface = Typeface.DEFAULT_BOLD
            })
            val subtitle = when {
                lang.id == "multi_alpha" -> "Type ABC for English, Bangla, Hindi & Spanish suggestions"
                lang.id == "bn_phonetic" || lang.id == "hi_phonetic" -> "Type in English letters to transliterate live"
                lang.isRtl -> "Native right-to-left script layout"
                lang.id == "bn_native" -> "Direct native Bengali script layout"
                lang.id == "en_us" -> "QWERTY with smart auto-spelling"
                else -> "QWERTY with quick accent suggestions"
            }
            texts.addView(TextView(this).apply {
                text = subtitle
                setTextColor(textSecondary)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            })
            val sw = Switch(this).apply {
                isChecked = enabledSet.contains(lang.id)
                setOnCheckedChangeListener { buttonView, isChecked ->
                    val current = ThemeManager.load(this@MainActivity).enabledLanguages
                    if (!isChecked && current.size <= 1) {
                        buttonView.isChecked = true
                        Toast.makeText(this@MainActivity, "Keep at least one language enabled", Toast.LENGTH_SHORT).show()
                        return@setOnCheckedChangeListener
                    }
                    ThemeManager.setLanguageEnabled(this@MainActivity, lang.id, isChecked)
                    renderMiniPreview()
                }
            }
            row.addView(texts)
            row.addView(sw)
            card.addView(row)
        }

        // Translation Pair Quick Presets
        card.addView(TextView(this).apply {
            text = "Default Translation Pair (also editable on the keyboard)"
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(0, dp(12), 0, dp(6))
        })
        val pairScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val pairRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val pairStatus = TextView(this).apply {
            val c = ThemeManager.load(this@MainActivity)
            text = "Active: ${c.translateFrom} → ${c.translateTo}"
            setTextColor(Color.parseColor("#C7D2FE"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(0, dp(6), 0, 0)
        }
        val presets = listOf(
            "English" to "Bangla",
            "English" to "Spanish",
            "Bangla" to "English",
            "Spanish" to "English",
            "English" to "Hindi",
            "English" to "Arabic",
            "English" to "French"
        )
        for ((from, to) in presets) {
            pairRow.addView(makePillButton(
                "${MultilingualEngine.translateShortCode(from)} → ${MultilingualEngine.translateShortCode(to)}",
                accentSoft,
                Color.parseColor("#E0E7FF")
            ) {
                ThemeManager.setTranslatePair(this, from, to)
                pairStatus.text = "Active: $from → $to"
                Toast.makeText(this, "Translate set to $from → $to", Toast.LENGTH_SHORT).show()
            }.apply {
                setPadding(dp(12), 0, dp(12), 0)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, dp(34)
                ).apply { rightMargin = dp(6) }
            })
        }
        pairScroll.addView(pairRow)
        card.addView(pairScroll)
        card.addView(pairStatus)

        return card
    }

    private fun buildTypingCard(): View {
        val card = makeSectionCard("PRO SETTINGS & BEHAVIOR")
        val cfg = ThemeManager.load(this)
        card.addView(TextView(this).apply {
            text = "Fine-tune autocorrect safety, layout density, gestures, and feedback. Changes apply instantly to your keyboard."
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(0, 0, 0, dp(10))
        })

        // Autocorrect Mode selector (Off / Safe / Smart)
        card.addView(TextView(this).apply {
            text = "Auto-Correct Mode"
            setTextColor(textPrimary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.DEFAULT_BOLD
        })
        card.addView(TextView(this).apply {
            text = "Safe fixes only clear typos & contractions. Smart adds strict 1-key typo matching for longer words."
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(0, dp(2), 0, dp(6))
        })
        autocorrectRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(10) }
        }
        card.addView(autocorrectRow)

        // Haptic Strength selector
        card.addView(TextView(this).apply {
            text = "Haptic Feedback Strength"
            setTextColor(textPrimary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(0, dp(2), 0, dp(6))
        })
        hapticRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(10) }
        }
        card.addView(hapticRow)

        // Default One-Handed layout
        card.addView(TextView(this).apply {
            text = "Default Keyboard Layout"
            setTextColor(textPrimary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(0, dp(2), 0, dp(6))
        })
        handedRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(8) }
        }
        card.addView(handedRow)

        // Clean behavior switches
        card.addView(makeSwitchRow("Show Number Row", "Dedicated 1–0 row above letters", cfg.showNumberRow) {
            ThemeManager.setShowNumberRow(this, it)
            renderMiniPreview()
        })
        card.addView(makeSwitchRow("Toolbar Labels", "Show 'Fix', 'Tone', 'AI', 'Trans' text labels", cfg.showToolbarLabels) {
            ThemeManager.setShowToolbarLabels(this, it)
            renderMiniPreview()
        })
        card.addView(makeSwitchRow("Auto-Capitalize", "Capitalize sentence starts and standalone 'I'", cfg.autoCapitalize) {
            ThemeManager.setAutoCapitalize(this, it)
        })
        card.addView(makeSwitchRow("Double-Space Period", "Tap space twice quickly to insert a period", cfg.doubleSpacePeriod) {
            ThemeManager.setDoubleSpacePeriod(this, it)
        })
        card.addView(makeSwitchRow("Key-Press Popup", "Floating letter preview bubble above tapped keys", cfg.keyPopupPreview) {
            ThemeManager.setKeyPopupPreview(this, it)
        })
        card.addView(makeSwitchRow("Auto-Space After Suggestion", "Add a space when tapping a predicted word", cfg.autoSpaceSuggestion) {
            ThemeManager.setAutoSpaceSuggestion(this, it)
        })

        // Reset visual/typing preferences while keeping API keys & photo safe
        val resetPrefsBtn = makePillButton(
            "Reset Visual & Typing Preferences",
            Color.parseColor("#181B2C"),
            Color.parseColor("#C7D2FE")
        ) {
            ThemeManager.resetPreferencesKeepKeys(this)
            Toast.makeText(this, "Preferences reset (API keys & photo preserved)", Toast.LENGTH_SHORT).show()
            recreate()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(40)
            ).apply { topMargin = dp(12) }
        }
        card.addView(resetPrefsBtn)
        return card
    }

    private fun buildAiCard(config: KeystoreConfig): View {
        val card = makeSectionCard("AI PROVIDER (ANDROID KEYSTORE)")
        card.addView(TextView(this).apply {
            text = "Optional. Built-in offline Fix/Tone, spelling, and 10 languages work with zero key. Add an API key for full AI rewriting (single clean output, zero hashtags)."
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, 0, 0, dp(10))
        })

        val baseUrlInput = makeStyledInput("OpenAI-compatible endpoint URL", config.getBaseUrl())
        val modelInput = makeStyledInput("Model name", config.getModel())
        val keyInput = makeStyledInput("Paste AI API key (encrypted via Keystore)", "").apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        val giphyInput = makeStyledInput("Optional: free GIPHY API key for GIF search", "").apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }

        card.addView(baseUrlInput)
        card.addView(modelInput)
        card.addView(keyInput)
        card.addView(TextView(this).apply {
            text = "Emojis, Kaomoji (^_^), and built-in English/Bangla Stickers work offline with zero key. Add a free GIPHY key below only if you want animated GIF search."
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(0, dp(4), 0, dp(6))
        })
        card.addView(giphyInput)

        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dp(4) }
        }
        val saveBtn = makePillButton("Save Securely", accentIndigo, Color.WHITE) {
            config.saveBaseUrl(baseUrlInput.text.toString())
            config.saveModel(modelInput.text.toString())
            if (keyInput.text.isNotBlank()) {
                config.saveApiKey(keyInput.text.toString())
                keyInput.setText("")
            }
            if (giphyInput.text.isNotBlank()) {
                config.saveGiphyApiKey(giphyInput.text.toString())
                giphyInput.setText("")
            }
            Toast.makeText(this, "Saved in Android Keystore", Toast.LENGTH_SHORT).show()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(42), 1.6f).apply { rightMargin = dp(6) }
        }
        val clearBtn = makePillButton("Clear Keys", dangerBg, dangerText) {
            config.clearKey()
            config.clearGiphyApiKey()
            Toast.makeText(this, "Keys cleared", Toast.LENGTH_SHORT).show()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(42), 1f).apply { leftMargin = dp(6) }
        }
        btnRow.addView(saveBtn)
        btnRow.addView(clearBtn)
        card.addView(btnRow)

        val resetAiBtn = makePillButton("Reset to Google AI Studio (gemini-3.5-flash-lite)", Color.parseColor("#181B2C"), Color.parseColor("#C7D2FE")) {
            config.resetAiDefaults()
            baseUrlInput.setText(KeystoreConfig.DEFAULT_BASE_URL)
            modelInput.setText(KeystoreConfig.DEFAULT_MODEL)
            Toast.makeText(this, "Reset to Google AI Studio / gemini-3.5-flash-lite", Toast.LENGTH_SHORT).show()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(38)
            ).apply { topMargin = dp(8) }
        }
        card.addView(resetAiBtn)
        return card
    }

    private fun refreshThemeUi() {
        val cfg = ThemeManager.load(this)
        opacitySeek.progress = (cfg.keyOpacityPercent - 20).coerceIn(0, 80)
        opacityLabel.text = "Key Opacity: ${cfg.keyOpacityPercent}%"
        dimSeek.progress = cfg.bgDimPercent.coerceIn(0, 85)
        dimLabel.text = "Photo Dim Overlay: ${cfg.bgDimPercent}%"
        removePhotoBtn.alpha = if (cfg.hasPhoto) 1f else 0.45f
        removePhotoBtn.isEnabled = cfg.hasPhoto

        // Presets
        presetRow.removeAllViews()
        for (preset in ThemeManager.presets) {
            val active = cfg.presetId == preset.id
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                background = roundRect(
                    preset.bgColor,
                    dp(12).toFloat(),
                    if (active) preset.accentColor else Color.parseColor("#2A2D3E"),
                    dp(if (active) 2 else 1)
                )
                setPadding(dp(12), dp(10), dp(12), dp(10))
                layoutParams = LinearLayout.LayoutParams(dp(96), dp(64)).apply { rightMargin = dp(8) }
                setOnClickListener {
                    ThemeManager.setPreset(this@MainActivity, preset.id)
                    refreshThemeUi()
                }
            }
            val dot = View(this).apply {
                background = roundRect(preset.accentColor, dp(10).toFloat(), null, 0)
                layoutParams = LinearLayout.LayoutParams(dp(18), dp(18)).apply { bottomMargin = dp(6) }
            }
            val name = TextView(this).apply {
                text = preset.name
                setTextColor(preset.textColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                typeface = Typeface.DEFAULT_BOLD
                maxLines = 1
            }
            card.addView(dot)
            card.addView(name)
            presetRow.addView(card)
        }

        // Accent Swatches
        accentRow.removeAllViews()
        val resolvedAccent = cfg.resolvedAccent()
        for ((_, col) in ThemeManager.accentSwatches) {
            val active = resolvedAccent == col
            val swatch = View(this).apply {
                background = roundRect(
                    col,
                    dp(18).toFloat(),
                    if (active) Color.WHITE else Color.TRANSPARENT,
                    dp(if (active) 2 else 0)
                )
                layoutParams = LinearLayout.LayoutParams(dp(34), dp(34)).apply { rightMargin = dp(10) }
                setOnClickListener {
                    ThemeManager.setAccentOverride(this@MainActivity, col)
                    refreshThemeUi()
                }
            }
            accentRow.addView(swatch)
        }

        // Height selector
        heightRow.removeAllViews()
        val heights = listOf("Compact", "Normal", "Tall")
        heights.forEachIndexed { idx, label ->
            val active = cfg.heightMode == idx
            val btn = makePillButton(
                label,
                if (active) resolvedAccent else bgInput,
                if (active) Color.WHITE else textSecondary
            ) {
                ThemeManager.setHeightMode(this, idx)
                refreshThemeUi()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(38), 1f).apply {
                    if (idx < 2) rightMargin = dp(6)
                }
            }
            heightRow.addView(btn)
        }

        // Autocorrect mode selector
        if (::autocorrectRow.isInitialized) {
            autocorrectRow.removeAllViews()
            listOf("Off", "Safe", "Smart").forEachIndexed { idx, label ->
                val active = cfg.autocorrectLevel == idx
                autocorrectRow.addView(makePillButton(
                    label,
                    if (active) resolvedAccent else bgInput,
                    if (active) Color.WHITE else textSecondary
                ) {
                    ThemeManager.setAutocorrectLevel(this, idx)
                    refreshThemeUi()
                }.apply {
                    layoutParams = LinearLayout.LayoutParams(0, dp(36), 1f).apply {
                        if (idx < 2) rightMargin = dp(6)
                    }
                })
            }
        }

        // Haptic strength selector
        if (::hapticRow.isInitialized) {
            hapticRow.removeAllViews()
            listOf("Off", "Light", "Crisp").forEachIndexed { idx, label ->
                val active = cfg.hapticStrength == idx
                hapticRow.addView(makePillButton(
                    label,
                    if (active) resolvedAccent else bgInput,
                    if (active) Color.WHITE else textSecondary
                ) {
                    ThemeManager.setHapticStrength(this, idx)
                    refreshThemeUi()
                }.apply {
                    layoutParams = LinearLayout.LayoutParams(0, dp(36), 1f).apply {
                        if (idx < 2) rightMargin = dp(6)
                    }
                })
            }
        }

        // Default one-handed mode selector
        if (::handedRow.isInitialized) {
            handedRow.removeAllViews()
            listOf("Full", "Left", "Right").forEachIndexed { idx, label ->
                val active = cfg.defaultOneHanded == idx
                handedRow.addView(makePillButton(
                    label,
                    if (active) resolvedAccent else bgInput,
                    if (active) Color.WHITE else textSecondary
                ) {
                    ThemeManager.setDefaultOneHanded(this, idx)
                    refreshThemeUi()
                }.apply {
                    layoutParams = LinearLayout.LayoutParams(0, dp(36), 1f).apply {
                        if (idx < 2) rightMargin = dp(6)
                    }
                })
            }
        }

        renderMiniPreview()
    }

    private fun renderMiniPreview() {
        val cfg = ThemeManager.load(this)
        val preset = cfg.resolvedPreset()
        val accent = cfg.resolvedAccent()

        val photo = if (cfg.hasPhoto) ThemeManager.loadPhotoBitmap(this) else null
        if (photo != null) {
            previewPhoto.setImageBitmap(photo)
            previewPhoto.visibility = View.VISIBLE
            previewDim.setBackgroundColor(ThemeManager.applyAlpha(Color.BLACK, cfg.bgDimPercent))
            previewDim.visibility = View.VISIBLE
        } else {
            previewPhoto.setImageBitmap(null)
            previewPhoto.visibility = View.GONE
            previewDim.visibility = View.GONE
        }
        previewFrame.background = roundRect(preset.bgColor, dp(14).toFloat(), borderCard, dp(1))

        previewKeysHost.removeAllViews()

        val keyBgColor = ThemeManager.applyAlpha(preset.keyColor, cfg.keyOpacityPercent)
        val fnBgColor = ThemeManager.applyAlpha(preset.keyFnColor, cfg.keyOpacityPercent)
        val borderCol = if (cfg.showKeyBorders) preset.borderColor else null
        val borderW = if (cfg.showKeyBorders) dp(1) else 0

        // Mini toolbar using crisp KeyboardIcons vectors + concise labels in subtle glass pills
        val tb = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(28)
            ).apply { bottomMargin = dp(5) }
        }
        val glassFill = ThemeManager.applyAlpha(if (preset.isLight) Color.BLACK else Color.WHITE, if (preset.isLight) 7 else 10)
        val glassStroke = ThemeManager.applyAlpha(if (preset.isLight) Color.BLACK else Color.WHITE, if (preset.isLight) 14 else 18)
        val tbDefs = listOf(
            KeyboardIcons.Icon.AUTO_FIX to "Fix",
            KeyboardIcons.Icon.TONE to "Tone",
            KeyboardIcons.Icon.AI_CHAT to "AI",
            KeyboardIcons.Icon.TRANSLATE to "Trans",
            KeyboardIcons.Icon.EMOJI to "Emoji",
            KeyboardIcons.Icon.CLIPBOARD to "Paste",
            KeyboardIcons.Icon.MORE to "More",
            KeyboardIcons.Icon.MIC to "Mic"
        )
        tbDefs.forEachIndexed { idx, (iconType, lblText) ->
            val isMic = idx == 7
            val iconTint = when {
                isMic -> if (KeyboardIcons.isLightColor(accent)) Color.parseColor("#0F172A") else Color.WHITE
                idx <= 3 -> accent
                else -> preset.textColor
            }
            val pill = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                background = if (isMic) {
                    roundRect(accent, dp(9).toFloat(), null, 0)
                } else {
                    roundRect(glassFill, dp(9).toFloat(), glassStroke, dp(1))
                }
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply {
                    setMargins(dp(1), 0, dp(1), 0)
                }
            }
            pill.addView(ImageView(this).apply {
                setImageDrawable(KeyboardIcons.create(iconType, iconTint, dp(11)))
                scaleType = ImageView.ScaleType.CENTER_INSIDE
                layoutParams = LinearLayout.LayoutParams(dp(11), dp(11))
            })
            if (cfg.showToolbarLabels) {
                pill.addView(TextView(this).apply {
                    text = lblText
                    gravity = Gravity.CENTER
                    maxLines = 1
                    includeFontPadding = false
                    setTextColor(iconTint)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 6.5f)
                    typeface = Typeface.DEFAULT_BOLD
                })
            }
            tb.addView(pill)
        }
        previewKeysHost.addView(tb)

        // Mini suggestion bar + dismiss chevron
        val sug = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(18)
            ).apply { bottomMargin = dp(4) }
        }
        for (w in listOf("and", "on", "to")) {
            sug.addView(TextView(this).apply {
                text = w
                gravity = Gravity.CENTER
                setTextColor(preset.suggestionColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
            })
        }
        sug.addView(ImageView(this).apply {
            setImageDrawable(KeyboardIcons.create(KeyboardIcons.Icon.HIDE_KB, preset.suggestionColor, dp(11)))
            scaleType = ImageView.ScaleType.CENTER
            layoutParams = LinearLayout.LayoutParams(dp(20), ViewGroup.LayoutParams.MATCH_PARENT)
        })
        previewKeysHost.addView(sug)

        // Mini key rows (honors showNumberRow setting)
        val rows = ArrayList<List<String>>()
        if (cfg.showNumberRow) {
            rows.add(listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0"))
        }
        rows.add(listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p"))
        rows.add(listOf("a", "s", "d", "f", "g", "h", "j", "k", "l"))
        rows.add(listOf("SHIFT", "z", "x", "c", "v", "b", "n", "m", "DEL"))
        val rowH = when {
            cfg.showNumberRow && cfg.heightMode == 2 -> dp(21)
            cfg.showNumberRow && cfg.heightMode == 0 -> dp(17)
            cfg.showNumberRow -> dp(19)
            cfg.heightMode == 0 -> dp(20)
            cfg.heightMode == 2 -> dp(26)
            else -> dp(23)
        }
        val midRowIdx = if (cfg.showNumberRow) 2 else 1
        rows.forEachIndexed { rIdx, keys ->
            val r = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                if (rIdx == midRowIdx) setPadding(dp(12), 0, dp(12), 0)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, rowH
                ).apply { bottomMargin = dp(3) }
            }
            for (k in keys) {
                val isFn = k == "SHIFT" || k == "DEL"
                if (isFn) {
                    val iconType = if (k == "SHIFT") KeyboardIcons.Icon.SHIFT else KeyboardIcons.Icon.BACKSPACE
                    val fnWrap = FrameLayout(this).apply {
                        background = roundRect(fnBgColor, dp(6).toFloat(), borderCol, borderW)
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1.35f).apply {
                            setMargins(dp(1), 0, dp(1), 0)
                        }
                    }
                    fnWrap.addView(ImageView(this).apply {
                        setImageDrawable(KeyboardIcons.create(iconType, preset.textColor, dp(12)))
                        layoutParams = FrameLayout.LayoutParams(dp(12), dp(12), Gravity.CENTER)
                    })
                    r.addView(fnWrap)
                } else {
                    r.addView(TextView(this).apply {
                        text = k
                        gravity = Gravity.CENTER
                        setTextColor(preset.textColor)
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                        background = roundRect(keyBgColor, dp(6).toFloat(), borderCol, borderW)
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply {
                            setMargins(dp(1), 0, dp(1), 0)
                        }
                    })
                }
            }
            previewKeysHost.addView(r)
        }

        // Bottom row
        val activeLang = MultilingualEngine.byId(cfg.enabledLanguages.firstOrNull() ?: "en_us")
        val btm = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, rowH)
        }
        btm.addView(TextView(this).apply {
            text = "?123"; gravity = Gravity.CENTER; setTextColor(preset.textColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
            background = roundRect(fnBgColor, dp(6).toFloat(), borderCol, borderW)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1.3f).apply { setMargins(dp(1), 0, dp(1), 0) }
        })
        btm.addView(TextView(this).apply {
            text = activeLang.spaceLabel; gravity = Gravity.CENTER; setTextColor(preset.textColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
            background = roundRect(keyBgColor, dp(6).toFloat(), borderCol, borderW)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 4.2f).apply { setMargins(dp(1), 0, dp(1), 0) }
        })
        val enterTint = if (KeyboardIcons.isLightColor(accent)) Color.parseColor("#0F172A") else Color.WHITE
        val enterWrap = FrameLayout(this).apply {
            background = roundRect(accent, dp(7).toFloat(), null, 0)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1.4f).apply { setMargins(dp(1), 0, dp(1), 0) }
        }
        enterWrap.addView(ImageView(this).apply {
            setImageDrawable(KeyboardIcons.create(KeyboardIcons.Icon.ENTER, enterTint, dp(12)))
            layoutParams = FrameLayout.LayoutParams(dp(12), dp(12), Gravity.CENTER)
        })
        btm.addView(enterWrap)
        previewKeysHost.addView(btm)
    }

    private fun makeSectionCard(title: String): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundRect(bgCard, dp(18).toFloat(), borderCard, dp(1))
            setPadding(dp(16), dp(14), dp(16), dp(14))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(14) }
            addView(TextView(this@MainActivity).apply {
                text = title
                setTextColor(Color.parseColor("#818CF8"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                typeface = Typeface.DEFAULT_BOLD
                letterSpacing = 0.08f
                setPadding(0, 0, 0, dp(10))
            })
        }
    }

    private fun makeStyledInput(hintText: String, initial: String = ""): EditText {
        return EditText(this).apply {
            hint = hintText
            setText(initial)
            setTextColor(textPrimary)
            setHintTextColor(Color.parseColor("#6B7280"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            background = roundRect(bgInput, dp(12).toFloat(), borderCard, dp(1))
            setPadding(dp(14), dp(12), dp(14), dp(12))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(8) }
        }
    }

    private fun makePillButton(label: String, bgCol: Int, txtCol: Int, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            gravity = Gravity.CENTER
            setTextColor(txtCol)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.DEFAULT_BOLD
            background = roundRect(bgCol, dp(12).toFloat(), null, 0)
            setOnClickListener { onClick() }
        }
    }

    private fun makeSwitchRow(title: String, subtitle: String, checked: Boolean, onChange: (Boolean) -> Unit): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(8), 0, dp(4))
        }
        val texts = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { rightMargin = dp(10) }
        }
        texts.addView(TextView(this).apply {
            text = title
            setTextColor(textPrimary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.DEFAULT_BOLD
        })
        texts.addView(TextView(this).apply {
            text = subtitle
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
        })
        val sw = Switch(this).apply {
            isChecked = checked
            setOnCheckedChangeListener { _, isChecked -> onChange(isChecked) }
        }
        row.addView(texts)
        row.addView(sw)
        return row
    }

    private fun roundRect(fill: Int, radius: Float, strokeColor: Int?, strokeWidth: Int): GradientDrawable {
        return GradientDrawable().apply {
            setColor(fill)
            cornerRadius = radius
            if (strokeColor != null && strokeWidth > 0) {
                setStroke(strokeWidth, strokeColor)
            }
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
