package com.nexokey.keyboard

import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.inputmethodservice.InputMethodService
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * Native system-wide NEXOKEY keyboard matching the 8-button CleverType/OLED Indigo layout:
 * Toolbar: [Fix] [Tone] [Chat] [Translate] | [Emoji] [Clipboard] [...] [Voice]
 * 3-slot suggestion bar:  and  |  on  |  to
 * Number row + QWERTY / Bangla Phonetic / Symbols + indigo Enter key.
 */
class NexokeyInputMethodService : InputMethodService() {
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private lateinit var rootLayout: LinearLayout
    private lateinit var panelContainer: LinearLayout
    private lateinit var suggestionRow: LinearLayout
    private lateinit var keysContainer: LinearLayout
    private lateinit var secureConfig: KeystoreConfig

    private var isShifted = false
    private var isSymbols = false
    private var isBanglaPhonetic = false
    private var isSensitiveField = false
    private var phoneticBuffer = StringBuilder()

    override fun onCreate() {
        super.onCreate()
        secureConfig = KeystoreConfig(this)
    }

    override fun onDestroy() {
        super.onDestroy()
        serviceScope.cancel()
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        isSensitiveField = SensitiveFieldGuard.isSensitive(info)
        phoneticBuffer.clear()
        if (::keysContainer.isInitialized) {
            panelContainer.removeAllViews()
            renderSuggestions()
            renderKeys()
        }
    }

    override fun onCreateInputView(): View {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#020204"))
            setPadding(dp(4), dp(6), dp(4), dp(8))
        }

        rootLayout.addView(buildToolbar())

        panelContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        rootLayout.addView(panelContainer)

        suggestionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8), dp(6), dp(8), dp(6))
        }
        rootLayout.addView(suggestionRow)

        keysContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        rootLayout.addView(keysContainer)

        renderSuggestions()
        renderKeys()
        return rootLayout
    }

    private fun buildToolbar(): View {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(44)
            )
            setPadding(dp(4), dp(2), dp(4), dp(2))
        }

        val items: List<Triple<String, Boolean, () -> Unit>> = listOf(
            Triple("Fix", true) { runAiAction("Fix grammar, spelling, and punctuation only. Return only corrected text.") },
            Triple("Tone", true) { showToneBar() },
            Triple("AI", true) { runAiAction("Write a short helpful reply to this message. Return only the reply.") },
            Triple("文/A", true) {
                val target = if (isBanglaPhonetic) "English" else "Bangla"
                runAiAction("Translate naturally to $target. Return only the translation.")
            },
            Triple("😀", false) { showEmojiBar() },
            Triple("📋", false) { pasteFromClipboard() },
            Triple("•••", false) { showMoreBar() },
            Triple("🎤", true) { launchVoiceHint() }
        )

        items.forEachIndexed { idx, (label, isAccent, onClick) ->
            if (idx == 4) {
                bar.addView(View(this).apply {
                    setBackgroundColor(Color.parseColor("#2A2A34"))
                    layoutParams = LinearLayout.LayoutParams(dp(1), dp(22)).apply {
                        setMargins(dp(4), 0, dp(4), 0)
                    }
                })
            }
            val btn = Button(this).apply {
                text = label
                isAllCaps = false
                setTextColor(Color.WHITE)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label.length <= 2) 14f else 12f)
                typeface = Typeface.DEFAULT_BOLD
                setPadding(0, 0, 0, 0)
                background = if (isAccent) getDrawable(R.drawable.accent_bg) else null
                layoutParams = LinearLayout.LayoutParams(0, dp(36), 1f).apply {
                    setMargins(dp(3), 0, dp(3), 0)
                }
                setOnClickListener {
                    it.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                    onClick()
                }
            }
            bar.addView(btn)
        }
        return bar
    }

    private fun renderSuggestions() {
        suggestionRow.removeAllViews()
        val words = when {
            isSensitiveField -> listOf("Protected field — AI paused")
            isBanglaPhonetic && phoneticBuffer.isNotEmpty() -> {
                val bn = BanglaPhoneticEngine.transliterate(phoneticBuffer.toString())
                listOf(bn, phoneticBuffer.toString(), "বাংলা")
            }
            isBanglaPhonetic -> listOf("আমি", "কেমন", "ধন্যবাদ")
            else -> listOf("and", "on", "to")
        }

        words.forEachIndexed { idx, word ->
            if (idx > 0 && !isSensitiveField) {
                suggestionRow.addView(View(this).apply {
                    setBackgroundColor(Color.parseColor("#2A2A34"))
                    layoutParams = LinearLayout.LayoutParams(dp(1), dp(16))
                })
            }
            val tv = TextView(this).apply {
                text = word
                gravity = Gravity.CENTER
                setTextColor(if (isSensitiveField) Color.parseColor("#F59E0B") else Color.parseColor("#E4E4E7"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                layoutParams = LinearLayout.LayoutParams(0, dp(30), 1f)
                setOnClickListener {
                    if (!isSensitiveField) {
                        if (phoneticBuffer.isNotEmpty()) phoneticBuffer.clear()
                        currentInputConnection?.commitText("$word ", 1)
                        renderSuggestions()
                    }
                }
            }
            suggestionRow.addView(tv)
        }
    }

    private fun renderKeys() {
        keysContainer.removeAllViews()
        val rows = if (isSymbols) {
            listOf(
                listOf("1","2","3","4","5","6","7","8","9","0"),
                listOf("@","#","$","_","&","-","+","(",")","/"),
                listOf("*","\"","'",":",";","!","?")
            )
        } else {
            listOf(
                listOf("1","2","3","4","5","6","7","8","9","0"),
                listOf("q","w","e","r","t","y","u","i","o","p"),
                listOf("a","s","d","f","g","h","j","k","l"),
                listOf("z","x","c","v","b","n","m")
            )
        }

        rows.forEachIndexed { rowIdx, keys ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
                ).apply { setMargins(0, dp(3), 0, dp(3)) }
            }
            if (!isSymbols && rowIdx == 2) {
                row.setPadding(dp(16), 0, dp(16), 0)
            }
            if (rowIdx == rows.lastIndex) {
                row.addView(makeKey(if (isShifted) "⇧" else "↑", 1.4f) {
                    isShifted = !isShifted
                    renderKeys()
                })
            }
            for (k in keys) {
                val label = if (!isSymbols && isShifted && k.length == 1 && k[0].isLetter()) k.uppercase() else k
                row.addView(makeKey(label, 1f) { commitKey(label) })
            }
            if (rowIdx == rows.lastIndex) {
                row.addView(makeKey("⌫", 1.4f) { handleBackspace() })
            }
            keysContainer.addView(row)
        }

        val bottom = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
            ).apply { setMargins(0, dp(3), 0, 0) }
        }
        bottom.addView(makeKey(if (isSymbols) "ABC" else "?123", 1.2f) {
            isSymbols = !isSymbols
            renderKeys()
        })
        bottom.addView(makeKey(",", 0.7f) { commitKey(",") })
        bottom.addView(makeKey("🌐", 0.9f) {
            flushPhonetic(false)
            isBanglaPhonetic = !isBanglaPhonetic
            renderSuggestions()
            Toast.makeText(this, if (isBanglaPhonetic) "Bangla Phonetic" else "English (US)", Toast.LENGTH_SHORT).show()
        })
        bottom.addView(makeKey(if (isBanglaPhonetic) "বাংলা Phonetic" else "English (United States)", 3.8f) {
            if (phoneticBuffer.isNotEmpty()) flushPhonetic(true) else currentInputConnection?.commitText(" ", 1)
        })
        bottom.addView(makeKey(if (isBanglaPhonetic) "।" else ".", 0.7f) {
            flushPhonetic(false)
            currentInputConnection?.commitText(if (isBanglaPhonetic) "।" else ".", 1)
        })
        bottom.addView(makeKey("↵", 1.4f, accent = true) {
            flushPhonetic(false)
            sendDefaultEditorAction(true)
        })
        keysContainer.addView(bottom)
    }

    private fun makeKey(label: String, weight: Float, accent: Boolean = false, onClick: () -> Unit): Button {
        return Button(this).apply {
            text = label
            isAllCaps = false
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label.length > 3) 12f else 18f)
            background = getDrawable(if (accent) R.drawable.accent_bg else R.drawable.key_bg)
            setPadding(0, 0, 0, 0)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, weight).apply {
                setMargins(dp(2), 0, dp(2), 0)
            }
            setOnClickListener {
                it.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                onClick()
            }
        }
    }

    private fun commitKey(k: String) {
        if (isBanglaPhonetic && !isSymbols && !isSensitiveField && k.length == 1 && k[0].isLetter()) {
            phoneticBuffer.append(k)
            renderSuggestions()
            return
        }
        currentInputConnection?.commitText(k, 1)
        if (isShifted) {
            isShifted = false
            renderKeys()
        }
    }

    private fun flushPhonetic(addSpace: Boolean) {
        if (phoneticBuffer.isEmpty()) return
        val converted = BanglaPhoneticEngine.transliterate(phoneticBuffer.toString())
        currentInputConnection?.commitText(if (addSpace) "$converted " else converted, 1)
        phoneticBuffer.clear()
        renderSuggestions()
    }

    private fun handleBackspace() {
        if (phoneticBuffer.isNotEmpty()) {
            phoneticBuffer.deleteCharAt(phoneticBuffer.length - 1)
            renderSuggestions()
            return
        }
        val ic = currentInputConnection ?: return
        val selected = ic.getSelectedText(0)
        if (TextUtils.isEmpty(selected)) ic.deleteSurroundingText(1, 0) else ic.commitText("", 1)
    }

    private fun runAiAction(systemPrompt: String) {
        if (isSensitiveField) {
            Toast.makeText(this, "Disabled on password fields for privacy.", Toast.LENGTH_SHORT).show()
            return
        }
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(1000, 0)?.toString().orEmpty()
        val selected = ic.getSelectedText(0)?.toString().orEmpty()
        val source = if (selected.isNotBlank()) selected else before
        if (source.isBlank()) {
            Toast.makeText(this, "Type text first, then tap an AI tool.", Toast.LENGTH_SHORT).show()
            return
        }
        showPreviewBar("Working...") { }
        serviceScope.launch {
            val res = NexokeyAiClient.transformText(secureConfig, systemPrompt, source)
            res.onSuccess { output ->
                showPreviewBar(output) {
                    if (selected.isNotBlank()) {
                        ic.commitText(output, 1)
                    } else {
                        ic.deleteSurroundingText(before.length, 0)
                        ic.commitText(output, 1)
                    }
                    panelContainer.removeAllViews()
                }
            }.onFailure { err ->
                showPreviewBar(err.message ?: "AI error. Offline typing stays active.") {
                    panelContainer.removeAllViews()
                }
            }
        }
    }

    private fun showPreviewBar(message: String, onApply: () -> Unit) {
        panelContainer.removeAllViews()
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#111322"))
            setPadding(dp(10), dp(8), dp(10), dp(8))
        }
        val tv = TextView(this).apply {
            text = message
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val applyBtn = Button(this).apply {
            text = "Apply"
            isAllCaps = false
            setTextColor(Color.WHITE)
            background = getDrawable(R.drawable.accent_bg)
            setOnClickListener { onApply() }
        }
        row.addView(tv)
        row.addView(applyBtn)
        panelContainer.addView(row)
    }

    private fun showToneBar() {
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this)
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }
        val tones = listOf("Professional", "Casual", "Formal", "Polite", "Funny", "Romantic", "Sarcastic", "Poetic", "Gen-Z")
        for (tone in tones) {
            row.addView(Button(this).apply {
                text = tone
                isAllCaps = false
                setTextColor(Color.WHITE)
                background = getDrawable(R.drawable.key_bg)
                setOnClickListener {
                    runAiAction("Rewrite the text in a $tone tone while keeping meaning and language.")
                }
            })
        }
        scroll.addView(row)
        panelContainer.addView(scroll)
    }

    private fun showEmojiBar() {
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this)
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }
        val emojis = listOf("😀","😂","🥰","😎","🙏","👍","❤️","💜","🔥","✨","🎉","☕","🌙","🇧🇩","✅","🚀")
        for (em in emojis) {
            row.addView(Button(this).apply {
                text = em
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
                background = null
                setOnClickListener { currentInputConnection?.commitText(em, 1) }
            })
        }
        scroll.addView(row)
        panelContainer.addView(scroll)
    }

    private fun showMoreBar() {
        panelContainer.removeAllViews()
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }
        row.addView(makeKey("Bangla/EN", 1f) {
            isBanglaPhonetic = !isBanglaPhonetic
            renderSuggestions()
            panelContainer.removeAllViews()
        })
        row.addView(makeKey("Settings", 1f) {
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        })
        row.addView(makeKey("Close", 0.7f) { panelContainer.removeAllViews() })
        panelContainer.addView(row)
    }

    private fun pasteFromClipboard() {
        if (isSensitiveField) {
            Toast.makeText(this, "Clipboard paused on password field.", Toast.LENGTH_SHORT).show()
            return
        }
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val clip = cm.primaryClip
        val text = if (clip != null && clip.itemCount > 0) {
            clip.getItemAt(0)?.coerceToText(this)?.toString().orEmpty()
        } else {
            ""
        }
        if (text.isNotBlank()) currentInputConnection?.commitText(text, 1)
    }

    private fun launchVoiceHint() {
        Toast.makeText(
            this,
            "Voice input requires RECORD_AUDIO permission + Android SpeechRecognizer activity.",
            Toast.LENGTH_LONG
        ).show()
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
