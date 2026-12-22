package com.nexokey.keyboard

import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.inputmethodservice.InputMethodService
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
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
 * Toolbar: [Fix] [Tone] [AI] [文/A] | [😀] [📋] [•••] [🎤]
 * Modes: English (US), Bangla Phonetic (live setComposingText), Bangla Native (Unicode grid)
 *
 * Performance & responsiveness design:
 * - Uses lightweight TextViews (no Material Button stateListAnimator/ripple delay).
 * - Commits keys on ACTION_DOWN for zero-latency typing feel.
 * - Reuses key & suggestion views in-place on shift/symbol/language toggles.
 * - Uses a Handler-based repeat-delete timer for smooth Gboard-style hold-to-backspace.
 */
class NexokeyInputMethodService : InputMethodService() {
    private enum class KeyboardMode { EN_US, BN_PHONETIC, BN_NATIVE }

    private data class KeySlot(
        val view: TextView,
        val bg: GradientDrawable,
        var currentBaseColor: Int,
        val pressedColor: Int,
        var label: String = "",
        var isAccent: Boolean = false
    )

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val repeatHandler = Handler(Looper.getMainLooper())

    private lateinit var rootLayout: LinearLayout
    private lateinit var panelContainer: LinearLayout
    private lateinit var suggestionRow: LinearLayout
    private lateinit var secureConfig: KeystoreConfig

    private val keyRows: Array<ArrayList<KeySlot>> = Array(4) { ArrayList() }
    private val suggestionViews = ArrayList<TextView>(3)
    private val suggestionDividers = ArrayList<View>(2)
    private var currentSuggestions: List<String> = listOf("and", "on", "to")

    private lateinit var shiftSlot: KeySlot
    private lateinit var backspaceSlot: KeySlot
    private lateinit var symbolSlot: KeySlot
    private lateinit var commaSlot: KeySlot
    private lateinit var globeSlot: KeySlot
    private lateinit var spaceSlot: KeySlot
    private lateinit var periodSlot: KeySlot
    private lateinit var enterSlot: KeySlot
    private lateinit var row2Layout: LinearLayout

    private var mode = KeyboardMode.EN_US
    private var isShifted = false
    private var isSymbols = false
    private var isSensitiveField = false
    private val phoneticBuffer = StringBuilder()

    private var backspaceTicks = 0
    private val backspaceRunnable = object : Runnable {
        override fun run() {
            backspaceTicks++
            val deleteWord = phoneticBuffer.isEmpty() && backspaceTicks >= 20
            handleBackspace(deleteWord = deleteWord, haptic = backspaceTicks % 3 == 0)
            val nextDelay = if (deleteWord) 65L else 42L
            repeatHandler.postDelayed(this, nextDelay)
        }
    }

    // Color constants cached once
    private val colRoot = Color.parseColor("#020204")
    private val colKey = Color.parseColor("#1C1C20")
    private val colKeyFn = Color.parseColor("#16161B")
    private val colKeyPressed = Color.parseColor("#313244")
    private val colAccent = Color.parseColor("#5B6EF5")
    private val colAccentPressed = Color.parseColor("#7384FF")
    private val colDivider = Color.parseColor("#2A2A34")
    private val colText = Color.WHITE
    private val colSuggestion = Color.parseColor("#E4E4E7")
    private val colWarn = Color.parseColor("#F59E0B")
    private val colPanel = Color.parseColor("#111322")

    // Layout tables (10, 10, 10-with-slot-9-hidden-in-alpha, 7)
    private val enRow0 = arrayOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0")
    private val enRow1 = arrayOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p")
    private val enRow2 = arrayOf("a", "s", "d", "f", "g", "h", "j", "k", "l", "")
    private val enRow3 = arrayOf("z", "x", "c", "v", "b", "n", "m")

    private val symRow0 = arrayOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0")
    private val symRow1 = arrayOf("@", "#", "$", "_", "&", "-", "+", "(", ")", "/")
    private val symRow2 = arrayOf("=", "{", "}", "[", "]", "<", ">", "\\", "|", "~")
    private val symRow3 = arrayOf("*", "\"", "'", ":", ";", "!", "?")

    // Complete Bengali Native layout (all vowels, vowel signs/kars, consonants & digits)
    private val bnRow0 = arrayOf("১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯", "০")
    private val bnRow1 = arrayOf("দ", "ু", "ি", "ে", "র", "ত", "য", "ো", "প", "া")
    private val bnRow2 = arrayOf("্", "স", "গ", "হ", "জ", "ক", "ল", "ম", "ন", "")
    private val bnRow3 = arrayOf("ড", "ব", "ভ", "চ", "খ", "ট", "শ")

    private val bnShiftRow0 = arrayOf("অ", "আ", "ই", "ঈ", "উ", "ঊ", "ঋ", "এ", "ঐ", "ও")
    private val bnShiftRow1 = arrayOf("ধ", "ূ", "ী", "ৈ", "ড়", "থ", "য়", "ৌ", "ফ", "ঔ")
    private val bnShiftRow2 = arrayOf("ৎ", "ষ", "ঘ", "ঃ", "ঝ", "ঙ", "ণ", "ঁ", "ং", "")
    private val bnShiftRow3 = arrayOf("ঢ", "ছ", "ঠ", "ৃ", "ঞ", "ক্ষ", "।")

    private var cornerKey = 9f
    private var cornerAccent = 10f

    override fun onCreate() {
        super.onCreate()
        secureConfig = KeystoreConfig(this)
        val density = resources.displayMetrics.density
        cornerKey = 9f * density
        cornerAccent = 10f * density
    }

    override fun onDestroy() {
        repeatHandler.removeCallbacksAndMessages(null)
        serviceScope.cancel()
        super.onDestroy()
    }

    override fun onFinishInputView(finishingInput: Boolean) {
        repeatHandler.removeCallbacksAndMessages(null)
        flushPhonetic(addSpace = false)
        super.onFinishInputView(finishingInput)
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        repeatHandler.removeCallbacksAndMessages(null)
        isSensitiveField = SensitiveFieldGuard.isSensitive(info)
        phoneticBuffer.setLength(0)
        if (::panelContainer.isInitialized) {
            panelContainer.removeAllViews()
            updateSuggestions()
            updateAllKeys()
        }
    }

    override fun onCreateInputView(): View {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(colRoot)
            setPadding(dp(4), dp(6), dp(4), dp(8))
        }

        rootLayout.addView(buildToolbar())

        panelContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        rootLayout.addView(panelContainer)

        rootLayout.addView(buildSuggestionRow())
        rootLayout.addView(buildKeysGrid())

        updateSuggestions()
        updateAllKeys()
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
            Triple("Fix", true) {
                flushPhonetic(false)
                runAiAction("Fix grammar, spelling, and punctuation only. Return only corrected text.")
            },
            Triple("Tone", true) {
                flushPhonetic(false)
                showToneBar()
            },
            Triple("AI", true) {
                flushPhonetic(false)
                runAiAction("Write a short helpful reply to this message. Return only the reply.")
            },
            Triple("文/A", true) {
                flushPhonetic(false)
                val target = if (mode != KeyboardMode.EN_US) "English" else "Bangla"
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
                    setBackgroundColor(colDivider)
                    layoutParams = LinearLayout.LayoutParams(dp(1), dp(22)).apply {
                        setMargins(dp(4), 0, dp(4), 0)
                    }
                })
            }
            val bg = GradientDrawable().apply {
                setColor(if (isAccent) colAccent else Color.TRANSPARENT)
                cornerRadius = cornerAccent
            }
            val tv = TextView(this).apply {
                text = label
                gravity = Gravity.CENTER
                setTextColor(colText)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label.length <= 2) 14f else 12f)
                typeface = Typeface.DEFAULT_BOLD
                isSoundEffectsEnabled = false
                background = bg
                layoutParams = LinearLayout.LayoutParams(0, dp(36), 1f).apply {
                    setMargins(dp(3), 0, dp(3), 0)
                }
                setOnTouchListener { v, event ->
                    when (event.actionMasked) {
                        MotionEvent.ACTION_DOWN -> {
                            bg.setColor(if (isAccent) colAccentPressed else colKeyPressed)
                            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                            true
                        }
                        MotionEvent.ACTION_UP -> {
                            bg.setColor(if (isAccent) colAccent else Color.TRANSPARENT)
                            onClick()
                            true
                        }
                        MotionEvent.ACTION_CANCEL -> {
                            bg.setColor(if (isAccent) colAccent else Color.TRANSPARENT)
                            true
                        }
                        else -> true
                    }
                }
            }
            bar.addView(tv)
        }
        return bar
    }

    private fun buildSuggestionRow(): View {
        suggestionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8), dp(5), dp(8), dp(5))
        }
        suggestionViews.clear()
        suggestionDividers.clear()

        for (i in 0 until 3) {
            if (i > 0) {
                val div = View(this).apply {
                    setBackgroundColor(colDivider)
                    layoutParams = LinearLayout.LayoutParams(dp(1), dp(16))
                }
                suggestionDividers.add(div)
                suggestionRow.addView(div)
            }
            val slotIndex = i
            val tv = TextView(this).apply {
                gravity = Gravity.CENTER
                setTextColor(colSuggestion)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                isSoundEffectsEnabled = false
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                layoutParams = LinearLayout.LayoutParams(0, dp(30), 1f)
                setOnTouchListener { v, event ->
                    if (event.actionMasked == MotionEvent.ACTION_DOWN) {
                        if (!isSensitiveField && slotIndex < currentSuggestions.size) {
                            val word = currentSuggestions[slotIndex]
                            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                            phoneticBuffer.setLength(0)
                            currentInputConnection?.commitText("$word ", 1)
                            updateSuggestions()
                        }
                        true
                    } else {
                        true
                    }
                }
            }
            suggestionViews.add(tv)
            suggestionRow.addView(tv)
        }
        return suggestionRow
    }

    private fun buildKeysGrid(): View {
        val grid = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }

        val rowCounts = intArrayOf(10, 10, 10, 7)
        for (r in 0 until 4) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
                ).apply { setMargins(0, dp(3), 0, dp(3)) }
            }
            if (r == 2) row2Layout = row

            if (r == 3) {
                shiftSlot = createKeySlot("↑", 1.4f, isFn = true) { handleShiftTap() }
                row.addView(shiftSlot.view)
            }

            keyRows[r].clear()
            for (c in 0 until rowCounts[r]) {
                val slot = createCharSlot()
                keyRows[r].add(slot)
                row.addView(slot.view)
            }

            if (r == 3) {
                backspaceSlot = createBackspaceSlot()
                row.addView(backspaceSlot.view)
            }
            grid.addView(row)
        }

        val bottom = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
            ).apply { setMargins(0, dp(3), 0, 0) }
        }
        symbolSlot = createKeySlot("?123", 1.2f, isFn = true) {
            flushPhonetic(false)
            isSymbols = !isSymbols
            updateAllKeys()
        }
        commaSlot = createKeySlot(",", 0.7f) {
            flushPhonetic(false)
            currentInputConnection?.commitText(",", 1)
        }
        globeSlot = createKeySlot("🌐", 0.9f, isFn = true) { cycleLanguageMode() }
        spaceSlot = createKeySlot("English (United States)", 3.8f) {
            if (phoneticBuffer.isNotEmpty()) {
                flushPhonetic(addSpace = true)
            } else {
                currentInputConnection?.commitText(" ", 1)
            }
        }
        periodSlot = createKeySlot(".", 0.7f) {
            flushPhonetic(false)
            val ch = if (mode != KeyboardMode.EN_US && !isSymbols) "।" else "."
            currentInputConnection?.commitText(ch, 1)
        }
        enterSlot = createKeySlot("↵", 1.4f, isAccent = true) {
            flushPhonetic(false)
            sendDefaultEditorAction(true)
        }

        bottom.addView(symbolSlot.view)
        bottom.addView(commaSlot.view)
        bottom.addView(globeSlot.view)
        bottom.addView(spaceSlot.view)
        bottom.addView(periodSlot.view)
        bottom.addView(enterSlot.view)
        grid.addView(bottom)

        return grid
    }

    private fun createCharSlot(): KeySlot {
        val bg = GradientDrawable().apply {
            setColor(colKey)
            cornerRadius = cornerKey
        }
        lateinit var slot: KeySlot
        val tv = TextView(this).apply {
            gravity = Gravity.CENTER
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f)
            isSoundEffectsEnabled = false
            setPadding(0, 0, 0, 0)
            background = bg
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply {
                setMargins(dp(2), 0, dp(2), 0)
            }
            setOnTouchListener { v, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        bg.setColor(colKeyPressed)
                        v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                        if (slot.label.isNotEmpty()) {
                            commitKey(slot.label)
                        }
                        true
                    }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        bg.setColor(colKey)
                        true
                    }
                    else -> true
                }
            }
        }
        slot = KeySlot(tv, bg, colKey, colKeyPressed)
        return slot
    }

    private fun createKeySlot(
        label: String,
        weight: Float,
        isAccent: Boolean = false,
        isFn: Boolean = false,
        triggerOnUp: Boolean = false,
        onTap: () -> Unit
    ): KeySlot {
        val baseColor = when {
            isAccent -> colAccent
            isFn -> colKeyFn
            else -> colKey
        }
        val pressColor = if (isAccent) colAccentPressed else colKeyPressed
        val bg = GradientDrawable().apply {
            setColor(baseColor)
            cornerRadius = if (isAccent) cornerAccent else cornerKey
        }
        lateinit var slot: KeySlot
        val tv = TextView(this).apply {
            text = label
            gravity = Gravity.CENTER
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label.length > 3) 12f else 18f)
            isSoundEffectsEnabled = false
            setPadding(0, 0, 0, 0)
            background = bg
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, weight).apply {
                setMargins(dp(2), 0, dp(2), 0)
            }
            setOnTouchListener { v, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        bg.setColor(pressColor)
                        if (!triggerOnUp) {
                            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                            onTap()
                        }
                        true
                    }
                    MotionEvent.ACTION_UP -> {
                        bg.setColor(slot.currentBaseColor)
                        if (triggerOnUp) {
                            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                            onTap()
                        }
                        true
                    }
                    MotionEvent.ACTION_CANCEL -> {
                        bg.setColor(slot.currentBaseColor)
                        true
                    }
                    else -> true
                }
            }
        }
        slot = KeySlot(tv, bg, baseColor, pressColor, label, isAccent)
        return slot
    }

    private fun createBackspaceSlot(): KeySlot {
        val bg = GradientDrawable().apply {
            setColor(colKeyFn)
            cornerRadius = cornerKey
        }
        val tv = TextView(this).apply {
            text = "⌫"
            gravity = Gravity.CENTER
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f)
            isSoundEffectsEnabled = false
            setPadding(0, 0, 0, 0)
            background = bg
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1.4f).apply {
                setMargins(dp(2), 0, dp(2), 0)
            }
            setOnTouchListener { v, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        bg.setColor(colKeyPressed)
                        backspaceTicks = 0
                        v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                        handleBackspace(deleteWord = false, haptic = false)
                        repeatHandler.removeCallbacks(backspaceRunnable)
                        repeatHandler.postDelayed(backspaceRunnable, 260L)
                        true
                    }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        repeatHandler.removeCallbacks(backspaceRunnable)
                        bg.setColor(colKeyFn)
                        true
                    }
                    else -> true
                }
            }
        }
        return KeySlot(tv, bg, colKeyFn, colKeyPressed, "⌫", false)
    }

    private fun handleShiftTap() {
        isShifted = !isShifted
        updateAllKeys()
    }

    private fun cycleLanguageMode() {
        flushPhonetic(false)
        mode = when (mode) {
            KeyboardMode.EN_US -> KeyboardMode.BN_PHONETIC
            KeyboardMode.BN_PHONETIC -> KeyboardMode.BN_NATIVE
            KeyboardMode.BN_NATIVE -> KeyboardMode.EN_US
        }
        isSymbols = false
        isShifted = false
        updateSuggestions()
        updateAllKeys()
        val label = when (mode) {
            KeyboardMode.EN_US -> "English (United States)"
            KeyboardMode.BN_PHONETIC -> "বাংলা Phonetic (type ami → আমি)"
            KeyboardMode.BN_NATIVE -> "বাংলা Native"
        }
        Toast.makeText(this, label, Toast.LENGTH_SHORT).show()
    }

    private fun setLanguageMode(target: KeyboardMode) {
        flushPhonetic(false)
        mode = target
        isSymbols = false
        isShifted = false
        updateSuggestions()
        updateAllKeys()
        panelContainer.removeAllViews()
    }

    private fun updateAllKeys() {
        val r0: Array<String>
        val r1: Array<String>
        val r2: Array<String>
        val r3: Array<String>
        val useEnUpper: Boolean

        when {
            isSymbols -> {
                r0 = symRow0; r1 = symRow1; r2 = symRow2; r3 = symRow3
                useEnUpper = false
            }
            mode == KeyboardMode.BN_NATIVE && isShifted -> {
                r0 = bnShiftRow0; r1 = bnShiftRow1; r2 = bnShiftRow2; r3 = bnShiftRow3
                useEnUpper = false
            }
            mode == KeyboardMode.BN_NATIVE -> {
                r0 = bnRow0; r1 = bnRow1; r2 = bnRow2; r3 = bnRow3
                useEnUpper = false
            }
            else -> {
                r0 = enRow0; r1 = enRow1; r2 = enRow2; r3 = enRow3
                useEnUpper = isShifted
            }
        }

        val arrays = arrayOf(r0, r1, r2, r3)
        for (r in 0 until 4) {
            val arr = arrays[r]
            val slots = keyRows[r]
            for (c in slots.indices) {
                val raw = arr[c]
                val slot = slots[c]
                if (raw.isEmpty()) {
                    slot.view.visibility = View.GONE
                    slot.label = ""
                } else {
                    val text = if (useEnUpper && raw.length == 1 && raw[0].isLetter()) raw.uppercase() else raw
                    slot.view.visibility = View.VISIBLE
                    slot.label = text
                    slot.view.text = text
                    slot.view.setTextSize(
                        TypedValue.COMPLEX_UNIT_SP,
                        when {
                            text.length > 1 -> 15f
                            mode == KeyboardMode.BN_NATIVE && !isSymbols -> 20f
                            else -> 19f
                        }
                    )
                }
            }
        }

        row2Layout.setPadding(
            if (isSymbols) 0 else dp(16),
            0,
            if (isSymbols) 0 else dp(16),
            0
        )

        shiftSlot.view.text = if (isShifted) "⇧" else "↑"
        shiftSlot.currentBaseColor = if (isShifted) colAccent else colKeyFn
        shiftSlot.bg.setColor(shiftSlot.currentBaseColor)
        symbolSlot.view.text = if (isSymbols) "ABC" else "?123"
        periodSlot.view.text = if (mode != KeyboardMode.EN_US && !isSymbols) "।" else "."

        val spaceLabel = when (mode) {
            KeyboardMode.EN_US -> "English (United States)"
            KeyboardMode.BN_PHONETIC -> "বাংলা Phonetic"
            KeyboardMode.BN_NATIVE -> "বাংলা Native"
        }
        spaceSlot.view.text = spaceLabel
        spaceSlot.view.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
    }

    private fun updateSuggestions() {
        if (isSensitiveField) {
            currentSuggestions = emptyList()
            suggestionViews[0].text = "Protected field — AI paused"
            suggestionViews[0].setTextColor(colWarn)
            suggestionViews[0].visibility = View.VISIBLE
            for (i in 1 until 3) suggestionViews[i].visibility = View.GONE
            for (d in suggestionDividers) d.visibility = View.GONE
            return
        }

        currentSuggestions = when {
            mode == KeyboardMode.BN_PHONETIC -> BanglaPhoneticEngine.getSuggestions(phoneticBuffer.toString())
            mode == KeyboardMode.BN_NATIVE -> listOf("আমি", "তুমি", "ধন্যবাদ")
            else -> listOf("and", "on", "to")
        }

        for (i in 0 until 3) {
            val tv = suggestionViews[i]
            tv.visibility = View.VISIBLE
            tv.setTextColor(colSuggestion)
            tv.text = currentSuggestions.getOrElse(i) { "" }
        }
        for (d in suggestionDividers) d.visibility = View.VISIBLE
    }

    private fun commitKey(k: String) {
        val ic = currentInputConnection ?: return
        if (mode == KeyboardMode.BN_PHONETIC && !isSymbols && !isSensitiveField && k.length == 1 && k[0].isLetter()) {
            phoneticBuffer.append(k)
            val live = BanglaPhoneticEngine.transliterate(phoneticBuffer.toString())
            // Show converted Bangla live inside the target app (WhatsApp, Insta, Chrome, etc.)
            ic.setComposingText(live, 1)
            updateSuggestions()
            if (isShifted) {
                isShifted = false
                updateAllKeys()
            }
            return
        }

        if (phoneticBuffer.isNotEmpty()) flushPhonetic(addSpace = false)
        ic.commitText(k, 1)
        if (isShifted && mode == KeyboardMode.EN_US) {
            isShifted = false
            updateAllKeys()
        }
    }

    private fun flushPhonetic(addSpace: Boolean) {
        if (phoneticBuffer.isEmpty()) return
        val ic = currentInputConnection
        val converted = BanglaPhoneticEngine.transliterate(phoneticBuffer.toString())
        ic?.commitText(if (addSpace) "$converted " else converted, 1)
        phoneticBuffer.setLength(0)
        updateSuggestions()
    }

    private fun handleBackspace(deleteWord: Boolean, haptic: Boolean) {
        if (haptic) backspaceSlot.view.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
        val ic = currentInputConnection ?: return

        if (phoneticBuffer.isNotEmpty()) {
            phoneticBuffer.deleteCharAt(phoneticBuffer.length - 1)
            if (phoneticBuffer.isEmpty()) {
                ic.setComposingText("", 1)
                ic.finishComposingText()
            } else {
                ic.setComposingText(BanglaPhoneticEngine.transliterate(phoneticBuffer.toString()), 1)
            }
            updateSuggestions()
            return
        }

        val selected = ic.getSelectedText(0)
        if (!TextUtils.isEmpty(selected)) {
            ic.commitText("", 1)
            return
        }

        if (deleteWord) {
            val before = ic.getTextBeforeCursor(40, 0)?.toString().orEmpty()
            if (before.isNotEmpty()) {
                var cut = before.length
                while (cut > 0 && before[cut - 1].isWhitespace()) cut--
                while (cut > 0 && !before[cut - 1].isWhitespace()) cut--
                val count = (before.length - cut).coerceAtLeast(1)
                ic.deleteSurroundingText(count, 0)
                return
            }
        }

        // Delete a full Unicode character (handles surrogate pairs / emojis in 1 tap)
        val before = ic.getTextBeforeCursor(2, 0)
        if (before != null && before.length >= 2 &&
            Character.isLowSurrogate(before[before.length - 1]) &&
            Character.isHighSurrogate(before[before.length - 2])
        ) {
            ic.deleteSurroundingText(2, 0)
        } else {
            ic.deleteSurroundingText(1, 0)
        }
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
            setBackgroundColor(colPanel)
            setPadding(dp(10), dp(8), dp(10), dp(8))
        }
        val tv = TextView(this).apply {
            text = message
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val applySlot = createKeySlot("Apply", 0f, isAccent = true) { onApply() }
        applySlot.view.layoutParams = LinearLayout.LayoutParams(dp(72), dp(34)).apply {
            setMargins(dp(8), 0, 0, 0)
        }
        row.addView(tv)
        row.addView(applySlot.view)
        panelContainer.addView(row)
    }

    private fun showToneBar() {
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }
        val tones = listOf("Professional", "Casual", "Formal", "Polite", "Funny", "Romantic", "Sarcastic", "Poetic", "Gen-Z")
        for (tone in tones) {
            val slot = createKeySlot(tone, 0f, triggerOnUp = true) {
                runAiAction("Rewrite the text in a $tone tone while keeping meaning and language.")
            }
            slot.view.layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(34)
            ).apply { setMargins(dp(3), 0, dp(3), 0) }
            slot.view.setPadding(dp(12), 0, dp(12), 0)
            row.addView(slot.view)
        }
        scroll.addView(row)
        panelContainer.addView(scroll)
    }

    private fun showEmojiBar() {
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }
        val emojis = listOf("😀", "😂", "🥰", "😎", "🙏", "👍", "❤️", "💜", "🔥", "✨", "🎉", "☕", "🌙", "🇧🇩", "✅", "🚀")
        for (em in emojis) {
            val tv = TextView(this).apply {
                text = em
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
                isSoundEffectsEnabled = false
                setPadding(dp(10), dp(4), dp(10), dp(4))
                setOnTouchListener { v, event ->
                    when (event.actionMasked) {
                        MotionEvent.ACTION_DOWN -> true
                        MotionEvent.ACTION_UP -> {
                            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                            flushPhonetic(false)
                            currentInputConnection?.commitText(em, 1)
                            true
                        }
                        else -> true
                    }
                }
            }
            row.addView(tv)
        }
        scroll.addView(row)
        panelContainer.addView(scroll)
    }

    private fun showMoreBar() {
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }
        val actions: List<Pair<String, () -> Unit>> = listOf(
            "English" to { setLanguageMode(KeyboardMode.EN_US) },
            "বাংলা Phonetic" to { setLanguageMode(KeyboardMode.BN_PHONETIC) },
            "বাংলা Native" to { setLanguageMode(KeyboardMode.BN_NATIVE) },
            "Settings" to {
                startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            },
            "Close" to { panelContainer.removeAllViews() }
        )
        for ((label, fn) in actions) {
            val active = (label == "English" && mode == KeyboardMode.EN_US) ||
                (label == "বাংলা Phonetic" && mode == KeyboardMode.BN_PHONETIC) ||
                (label == "বাংলা Native" && mode == KeyboardMode.BN_NATIVE)
            val slot = createKeySlot(label, 0f, isAccent = active, triggerOnUp = true, onTap = fn)
            slot.view.layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(36)
            ).apply { setMargins(dp(3), 0, dp(3), 0) }
            slot.view.setPadding(dp(12), 0, dp(12), 0)
            row.addView(slot.view)
        }
        scroll.addView(row)
        panelContainer.addView(scroll)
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
        if (text.isNotBlank()) {
            flushPhonetic(false)
            currentInputConnection?.commitText(text, 1)
        }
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
