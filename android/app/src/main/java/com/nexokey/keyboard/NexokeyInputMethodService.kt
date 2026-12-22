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
import android.util.SparseArray
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.FrameLayout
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
 * Fast typing & multi-touch architecture:
 * - Single overlay FrameLayout intercepts ALL touch events on the entire key grid.
 * - Handles ACTION_DOWN and ACTION_POINTER_DOWN across up to 10 simultaneous fingers,
 *   so fast overlapping two-thumb typing never drops a keypress.
 * - Pre-computed float hit-rects + nearest-key fallback eliminate dead zones in key gaps.
 * - Lightweight TextViews with in-place updates avoid Material Button animation lag.
 * - Handler-based repeat-delete gives responsive Gboard-style hold-to-backspace.
 */
class NexokeyInputMethodService : InputMethodService() {
    private enum class KeyboardMode { EN_US, BN_PHONETIC, BN_NATIVE }

    private class KeySlot(
        val view: TextView,
        val bg: GradientDrawable,
        var currentBaseColor: Int,
        val pressedColor: Int,
        var label: String = "",
        val isBackspace: Boolean = false,
        val action: (() -> Unit)? = null,
        var left: Float = 0f,
        var top: Float = 0f,
        var right: Float = 0f,
        var bottom: Float = 0f
    )

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val repeatHandler = Handler(Looper.getMainLooper())

    private lateinit var rootLayout: LinearLayout
    private lateinit var panelContainer: LinearLayout
    private lateinit var suggestionRow: LinearLayout
    private lateinit var keysOverlay: KeyboardTouchOverlay
    private lateinit var row2Layout: LinearLayout
    private lateinit var secureConfig: KeystoreConfig

    private val keyRows: Array<ArrayList<KeySlot>> = Array(4) { ArrayList() }
    private val allSlots = ArrayList<KeySlot>(48)
    private val activePointers = SparseArray<KeySlot>(8)
    private var hitRectsDirty = true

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
    private var density = 1f

    /**
     * Intercepts every pointer down/up on the key grid so overlapping two-thumb typing
     * (ACTION_POINTER_DOWN) and taps in the tiny gaps between keys are NEVER dropped.
     */
    private inner class KeyboardTouchOverlay(context: Context) : FrameLayout(context) {
        init {
            isMotionEventSplittingEnabled = true
        }

        override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
            super.onLayout(changed, left, top, right, bottom)
            hitRectsDirty = true
        }

        override fun onInterceptTouchEvent(ev: MotionEvent): Boolean = true

        override fun performClick(): Boolean = super.performClick()

        override fun onTouchEvent(event: MotionEvent): Boolean {
            if (hitRectsDirty) rebuildHitRects()

            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {
                    val idx = event.actionIndex
                    val pointerId = event.getPointerId(idx)
                    val x = event.getX(idx)
                    val y = event.getY(idx)
                    val hit = findKeySlot(x, y)
                    if (hit != null) {
                        activePointers.put(pointerId, hit)
                        pressSlot(hit)
                    }
                    return true
                }

                MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> {
                    val idx = event.actionIndex
                    val pointerId = event.getPointerId(idx)
                    val slot = activePointers.get(pointerId)
                    activePointers.remove(pointerId)
                    if (slot != null) {
                        releaseSlot(slot)
                    }
                    if (event.actionMasked == MotionEvent.ACTION_UP) {
                        performClick()
                    }
                    return true
                }

                MotionEvent.ACTION_CANCEL -> {
                    clearAllPointers()
                    return true
                }

                else -> return true
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        secureConfig = KeystoreConfig(this)
        density = resources.displayMetrics.density
        cornerKey = 9f * density
        cornerAccent = 10f * density
    }

    override fun onDestroy() {
        repeatHandler.removeCallbacksAndMessages(null)
        serviceScope.cancel()
        super.onDestroy()
    }

    override fun onFinishInputView(finishingInput: Boolean) {
        clearAllPointers()
        flushPhonetic(addSpace = false)
        super.onFinishInputView(finishingInput)
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        clearAllPointers()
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
            isMotionEventSplittingEnabled = true
            setBackgroundColor(colRoot)
            setPadding(dp(4), dp(6), dp(4), dp(8))
        }

        rootLayout.addView(buildToolbar())

        panelContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            isMotionEventSplittingEnabled = true
        }
        rootLayout.addView(panelContainer)

        rootLayout.addView(buildSuggestionRow())
        rootLayout.addView(buildKeysGrid())

        updateSuggestions()
        updateAllKeys()
        return rootLayout
    }

    private fun rebuildHitRects() {
        hitRectsDirty = false
        for (i in 0 until allSlots.size) {
            val slot = allSlots[i]
            val v = slot.view
            if (v.visibility != View.VISIBLE || v.width == 0 || v.height == 0) {
                slot.left = -1f
                slot.top = -1f
                slot.right = -1f
                slot.bottom = -1f
                continue
            }
            var lx = 0f
            var ly = 0f
            var cur: View? = v
            while (cur != null && cur !== keysOverlay) {
                lx += cur.left
                ly += cur.top
                val p = cur.parent
                cur = if (p is View) p else null
            }
            slot.left = lx
            slot.top = ly
            slot.right = lx + v.width
            slot.bottom = ly + v.height
        }
    }

    /**
     * First checks exact key rects; if a fast tap lands on the 2dp margin gap or row edge,
     * snaps to the closest visible key so zero taps are silently swallowed.
     */
    private fun findKeySlot(x: Float, y: Float): KeySlot? {
        for (i in 0 until allSlots.size) {
            val s = allSlots[i]
            if (s.right > s.left && x >= s.left && x <= s.right && y >= s.top && y <= s.bottom) {
                return s
            }
        }

        var best: KeySlot? = null
        var bestDistSq = Float.MAX_VALUE
        val maxGap = 28f * density
        val maxGapSq = maxGap * maxGap

        for (i in 0 until allSlots.size) {
            val s = allSlots[i]
            if (s.right <= s.left) continue
            val dx = when {
                x < s.left -> s.left - x
                x > s.right -> x - s.right
                else -> 0f
            }
            val dy = when {
                y < s.top -> s.top - y
                y > s.bottom -> y - s.bottom
                else -> 0f
            }
            val distSq = dx * dx + dy * dy
            if (distSq < bestDistSq && distSq <= maxGapSq) {
                bestDistSq = distSq
                best = s
            }
        }
        return best
    }

    private fun pressSlot(slot: KeySlot) {
        slot.bg.setColor(slot.pressedColor)
        slot.view.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
        if (slot.isBackspace) {
            backspaceTicks = 0
            handleBackspace(deleteWord = false, haptic = false)
            repeatHandler.removeCallbacks(backspaceRunnable)
            repeatHandler.postDelayed(backspaceRunnable, 260L)
            return
        }
        val act = slot.action
        if (act != null) {
            act()
        } else if (slot.label.isNotEmpty()) {
            commitKey(slot.label)
        }
    }

    private fun isSlotStillHeld(slot: KeySlot): Boolean {
        for (i in 0 until activePointers.size()) {
            if (activePointers.valueAt(i) === slot) return true
        }
        return false
    }

    private fun releaseSlot(slot: KeySlot) {
        if (isSlotStillHeld(slot)) return
        slot.bg.setColor(slot.currentBaseColor)
        if (slot.isBackspace) {
            repeatHandler.removeCallbacks(backspaceRunnable)
        }
    }

    private fun clearAllPointers() {
        repeatHandler.removeCallbacksAndMessages(null)
        for (i in 0 until activePointers.size()) {
            val s = activePointers.valueAt(i)
            s.bg.setColor(s.currentBaseColor)
        }
        activePointers.clear()
    }

    private fun buildToolbar(): View {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            isMotionEventSplittingEnabled = true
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
                        MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {
                            bg.setColor(if (isAccent) colAccentPressed else colKeyPressed)
                            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                            true
                        }
                        MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> {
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
            isMotionEventSplittingEnabled = true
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
                    if (event.actionMasked == MotionEvent.ACTION_DOWN ||
                        event.actionMasked == MotionEvent.ACTION_POINTER_DOWN
                    ) {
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
        allSlots.clear()
        keysOverlay = KeyboardTouchOverlay(this)

        val grid = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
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
                shiftSlot = createGridSlot("↑", 1.4f, isFn = true) { handleShiftTap() }
                allSlots.add(shiftSlot)
                row.addView(shiftSlot.view)
            }

            keyRows[r].clear()
            for (c in 0 until rowCounts[r]) {
                val slot = createGridCharSlot()
                keyRows[r].add(slot)
                allSlots.add(slot)
                row.addView(slot.view)
            }

            if (r == 3) {
                backspaceSlot = createGridSlot("⌫", 1.4f, isFn = true, isBackspace = true, action = null)
                allSlots.add(backspaceSlot)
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
        symbolSlot = createGridSlot("?123", 1.2f, isFn = true) {
            flushPhonetic(false)
            isSymbols = !isSymbols
            updateAllKeys()
        }
        commaSlot = createGridSlot(",", 0.7f) {
            flushPhonetic(false)
            currentInputConnection?.commitText(",", 1)
        }
        globeSlot = createGridSlot("🌐", 0.9f, isFn = true) { cycleLanguageMode() }
        spaceSlot = createGridSlot("English (United States)", 3.8f) {
            if (phoneticBuffer.isNotEmpty()) {
                flushPhonetic(addSpace = true)
            } else {
                currentInputConnection?.commitText(" ", 1)
            }
        }
        periodSlot = createGridSlot(".", 0.7f) {
            flushPhonetic(false)
            val ch = if (mode != KeyboardMode.EN_US && !isSymbols) "।" else "."
            currentInputConnection?.commitText(ch, 1)
        }
        enterSlot = createGridSlot("↵", 1.4f, isAccent = true) {
            flushPhonetic(false)
            sendDefaultEditorAction(true)
        }

        val bottomSlots = arrayOf(symbolSlot, commaSlot, globeSlot, spaceSlot, periodSlot, enterSlot)
        for (s in bottomSlots) {
            allSlots.add(s)
            bottom.addView(s.view)
        }
        grid.addView(bottom)

        keysOverlay.addView(grid)
        return keysOverlay
    }

    private fun createGridCharSlot(): KeySlot {
        val bg = GradientDrawable().apply {
            setColor(colKey)
            cornerRadius = cornerKey
        }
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
        }
        return KeySlot(tv, bg, colKey, colKeyPressed)
    }

    private fun createGridSlot(
        label: String,
        weight: Float,
        isAccent: Boolean = false,
        isFn: Boolean = false,
        isBackspace: Boolean = false,
        action: (() -> Unit)?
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
        }
        return KeySlot(tv, bg, baseColor, pressColor, label, isBackspace, action)
    }

    private fun createChipButton(
        label: String,
        isAccent: Boolean = false,
        onTap: () -> Unit
    ): TextView {
        val baseColor = if (isAccent) colAccent else colKey
        val pressColor = if (isAccent) colAccentPressed else colKeyPressed
        val bg = GradientDrawable().apply {
            setColor(baseColor)
            cornerRadius = if (isAccent) cornerAccent else cornerKey
        }
        return TextView(this).apply {
            text = label
            gravity = Gravity.CENTER
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            isSoundEffectsEnabled = false
            setPadding(dp(12), 0, dp(12), 0)
            background = bg
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(34)
            ).apply { setMargins(dp(3), 0, dp(3), 0) }
            setOnTouchListener { v, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        bg.setColor(pressColor)
                        true
                    }
                    MotionEvent.ACTION_UP -> {
                        bg.setColor(baseColor)
                        v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                        onTap()
                        true
                    }
                    MotionEvent.ACTION_CANCEL -> {
                        bg.setColor(baseColor)
                        true
                    }
                    else -> true
                }
            }
        }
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
        var layoutChanged = false
        for (r in 0 until 4) {
            val arr = arrays[r]
            val slots = keyRows[r]
            for (c in slots.indices) {
                val raw = arr[c]
                val slot = slots[c]
                if (raw.isEmpty()) {
                    if (slot.view.visibility != View.GONE) {
                        slot.view.visibility = View.GONE
                        layoutChanged = true
                    }
                    slot.label = ""
                } else {
                    val text = if (useEnUpper && raw.length == 1 && raw[0].isLetter()) raw.uppercase() else raw
                    if (slot.view.visibility != View.VISIBLE) {
                        slot.view.visibility = View.VISIBLE
                        layoutChanged = true
                    }
                    if (slot.label != text) {
                        slot.label = text
                        slot.view.text = text
                    }
                    val targetSp = when {
                        text.length > 1 -> 15f
                        mode == KeyboardMode.BN_NATIVE && !isSymbols -> 20f
                        else -> 19f
                    }
                    if (slot.view.textSize / density != targetSp) {
                        slot.view.setTextSize(TypedValue.COMPLEX_UNIT_SP, targetSp)
                    }
                }
            }
        }

        val pad = if (isSymbols) 0 else dp(16)
        if (row2Layout.paddingLeft != pad) {
            row2Layout.setPadding(pad, 0, pad, 0)
            layoutChanged = true
        }
        if (layoutChanged) hitRectsDirty = true

        val shiftText = if (isShifted) "⇧" else "↑"
        if (shiftSlot.label != shiftText) {
            shiftSlot.label = shiftText
            shiftSlot.view.text = shiftText
        }
        shiftSlot.currentBaseColor = if (isShifted) colAccent else colKeyFn
        if (!isSlotStillHeld(shiftSlot)) shiftSlot.bg.setColor(shiftSlot.currentBaseColor)

        val symText = if (isSymbols) "ABC" else "?123"
        if (symbolSlot.label != symText) {
            symbolSlot.label = symText
            symbolSlot.view.text = symText
        }

        val periodText = if (mode != KeyboardMode.EN_US && !isSymbols) "।" else "."
        if (periodSlot.label != periodText) {
            periodSlot.label = periodText
            periodSlot.view.text = periodText
        }

        val spaceLabel = when (mode) {
            KeyboardMode.EN_US -> "English (United States)"
            KeyboardMode.BN_PHONETIC -> "বাংলা Phonetic"
            KeyboardMode.BN_NATIVE -> "বাংলা Native"
        }
        if (spaceSlot.label != spaceLabel) {
            spaceSlot.label = spaceLabel
            spaceSlot.view.text = spaceLabel
            spaceSlot.view.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        }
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
            if (tv.visibility != View.VISIBLE) tv.visibility = View.VISIBLE
            tv.setTextColor(colSuggestion)
            val next = currentSuggestions.getOrElse(i) { "" }
            if (tv.text.toString() != next) tv.text = next
        }
        for (d in suggestionDividers) {
            if (d.visibility != View.VISIBLE) d.visibility = View.VISIBLE
        }
    }

    private fun commitKey(k: String) {
        val ic = currentInputConnection ?: return
        if (mode == KeyboardMode.BN_PHONETIC && !isSymbols && !isSensitiveField && k.length == 1 && k[0].isLetter()) {
            phoneticBuffer.append(k)
            val live = BanglaPhoneticEngine.transliterate(phoneticBuffer.toString())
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
        val applyBtn = createChipButton("Apply", isAccent = true, onTap = onApply)
        row.addView(tv)
        row.addView(applyBtn)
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
            row.addView(createChipButton(tone) {
                runAiAction("Rewrite the text in a $tone tone while keeping meaning and language.")
            })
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
            row.addView(createChipButton(label, isAccent = active, onTap = fn))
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

    private fun dp(value: Int): Int = (value * density).toInt()
}
