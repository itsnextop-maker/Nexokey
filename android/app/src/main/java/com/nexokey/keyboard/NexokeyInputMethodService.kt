package com.nexokey.keyboard

import android.Manifest
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.inputmethodservice.InputMethodService
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.TextUtils
import android.text.method.ScrollingMovementMethod
import android.util.SparseArray
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import androidx.core.content.ContextCompat
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.PopupWindow
import android.widget.TextView
import android.widget.Toast
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlin.math.abs

/**
 * Native system-wide NEXOKEY flagship keyboard:
 * - Custom KeyboardRootFrame clips photo backgrounds strictly to the keyboard rectangle (never fullscreen).
 * - Disables Android fullscreen extract mode so games like Minecraft stay clearly visible in landscape.
 * - Crisp vector-drawn icons (KeyboardIcons), balanced rounded glass keycaps, and key-press popup bubble.
 * - Unified multi-touch overlay (ACTION_DOWN / ACTION_POINTER_DOWN) + gap-snapping hit-rects.
 * - 10 languages, offline auto-spelling + Backspace undo, double-space period, double-tap Shift Caps Lock,
 *   spacebar cursor-slide, One-Handed mode, full 1,130+ Emoji/GIF/Sticker/Kaomoji drawer.
 * - Single-rewrite zero-hashtag Tone & Fix AI with instant built-in offline fallback.
 */
class NexokeyInputMethodService : InputMethodService() {
    private enum class OneHandedMode { FULL, LEFT, RIGHT }
    private enum class PanelKind { NONE, TONE, TRANSLATE, MORE, PREVIEW, VOICE }

    private class KeySlot(
        val container: FrameLayout,
        val textView: TextView,
        val iconView: ImageView,
        val bg: GradientDrawable,
        var currentBaseColor: Int,
        var pressedColor: Int,
        var label: String = "",
        val isAccent: Boolean = false,
        val isFn: Boolean = false,
        val isBackspace: Boolean = false,
        val isShift: Boolean = false,
        val isSpace: Boolean = false,
        val isCharKey: Boolean = false,
        var icon: KeyboardIcons.Icon? = null,
        val action: (() -> Unit)? = null,
        var left: Float = 0f,
        var top: Float = 0f,
        var right: Float = 0f,
        var bottom: Float = 0f
    )

    private class ToolbarItem(
        val container: LinearLayout,
        val iconView: ImageView,
        val labelView: TextView,
        val defaultLabel: String,
        val bg: GradientDrawable,
        val icon: KeyboardIcons.Icon,
        val isAccent: Boolean,
        val isMic: Boolean = false
    )

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val repeatHandler = Handler(Looper.getMainLooper())

    private lateinit var outerRoot: KeyboardRootFrame
    private lateinit var bgPhotoView: ImageView
    private lateinit var bgDimView: View
    private lateinit var rootLayout: LinearLayout
    private lateinit var toolbarView: View
    private lateinit var panelContainer: LinearLayout
    private lateinit var suggestionRow: LinearLayout
    private lateinit var keysFrameRow: LinearLayout
    private lateinit var keysOverlay: KeyboardTouchOverlay
    private lateinit var oneHandedSidePanel: LinearLayout
    private lateinit var oneHandedToggleIcon: ImageView
    private lateinit var row2Layout: LinearLayout
    private lateinit var bottomRowLayout: LinearLayout
    private lateinit var toolbarDivider: View
    private lateinit var topAccentLine: View
    private lateinit var hideKeyboardBtn: ImageView
    private lateinit var secureConfig: KeystoreConfig

    private var emojiDrawer: EmojiDrawerView? = null
    private var emojiDrawerView: View? = null

    private var keyPopup: PopupWindow? = null
    private var keyPopupText: TextView? = null
    private val popupHideRunnable = Runnable { keyPopup?.dismiss() }

    private var speechRecognizer: SpeechRecognizer? = null
    private var isListeningVoice = false
    private var voiceStatusText: TextView? = null
    private var micToolbarItem: ToolbarItem? = null
    private var activePanelKind = PanelKind.NONE
    private var aiRequestSeq = 0

    private val keyRowLayouts = ArrayList<LinearLayout>(4)
    private val keyRows: Array<ArrayList<KeySlot>> = Array(4) { ArrayList() }
    private val allSlots = ArrayList<KeySlot>(48)
    private val toolbarItems = ArrayList<ToolbarItem>(8)
    private val activePointers = SparseArray<KeySlot>(8)
    private var hitRectsDirty = true

    private val suggestionViews = ArrayList<TextView>(3)
    private val suggestionDividers = ArrayList<View>(2)
    private var currentSuggestions: List<String> = listOf("the", "I", "you")

    private lateinit var shiftSlot: KeySlot
    private lateinit var backspaceSlot: KeySlot
    private lateinit var symbolSlot: KeySlot
    private lateinit var commaSlot: KeySlot
    private lateinit var globeSlot: KeySlot
    private lateinit var spaceSlot: KeySlot
    private lateinit var periodSlot: KeySlot
    private lateinit var enterSlot: KeySlot

    private var activeLang = MultilingualEngine.Lang.EN_US
    private var isShifted = false
    private var isCapsLock = false
    private var lastShiftTapMs = 0L
    private var lastSpaceTapMs = 0L
    private var isSymbols = false
    private var isSensitiveField = false
    private var oneHandedMode = OneHandedMode.FULL

    // Spacebar cursor drag tracking
    private var spacePointerId = -1
    private var spaceStartX = 0f
    private var spaceLastCursorX = 0f
    private var spaceDidSlide = false

    private val phoneticBuffer = StringBuilder()
    private val englishWordBuffer = StringBuilder()
    private var lastEnglishWord = ""
    private var lastAutoCorrection: Pair<String, String>? = null
    private var lastUndoneWord: String? = null
    private var lastSelfEditTimeMs = 0L

    private var themeConfig: ThemeManager.Config = ThemeManager.Config(
        presetId = "oled_indigo",
        accentOverride = 0,
        keyOpacityPercent = 100,
        bgDimPercent = 55,
        showKeyBorders = false,
        heightMode = 1,
        hasPhoto = false,
        autoCorrect = true,
        autocorrectLevel = 1,
        autoCapitalize = true,
        haptics = true,
        hapticStrength = 1,
        showNumberRow = true,
        showToolbarLabels = true,
        doubleSpacePeriod = true,
        keyPopupPreview = true,
        autoSpaceSuggestion = true,
        defaultOneHanded = 0,
        enabledLanguages = MultilingualEngine.defaultEnabledIds.toList(),
        translateFrom = "English",
        translateTo = "Bangla",
        version = 0
    )
    private var loadedThemeVersion = -1
    private var currentPhotoBitmap: Bitmap? = null

    private var backspaceTicks = 0
    private val backspaceRunnable = object : Runnable {
        override fun run() {
            backspaceTicks++
            val deleteWord = phoneticBuffer.isEmpty() && backspaceTicks >= 20
            handleBackspace(deleteWord = deleteWord, haptic = backspaceTicks % 3 == 0)
            repeatHandler.postDelayed(this, if (deleteWord) 65L else 42L)
        }
    }

    // Active resolved theme colors
    private var colRoot = Color.parseColor("#0A0A0F")
    private var colKey = Color.parseColor("#23242E")
    private var colKeyFn = Color.parseColor("#181921")
    private var colKeyPressed = Color.parseColor("#3B3D52")
    private var colAccent = Color.parseColor("#5B6EF5")
    private var colAccentPressed = Color.parseColor("#7384FF")
    private var colAccentSoft = Color.parseColor("#1F2340")
    private var colDivider = Color.parseColor("#2A2C3A")
    private var colText = Color.WHITE
    private var colSuggestion = Color.parseColor("#E4E4E7")
    private var colWarn = Color.parseColor("#F59E0B")
    private var colPanel = Color.parseColor("#12131E")
    private var colBorder = Color.parseColor("#323548")
    private var borderStrokePx = 0
    private var isLightTheme = false

    // Layout tables
    private val enRow0 = arrayOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0")
    private val enRow1 = arrayOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p")
    private val enRow2 = arrayOf("a", "s", "d", "f", "g", "h", "j", "k", "l", "")
    private val enRow3 = arrayOf("z", "x", "c", "v", "b", "n", "m")

    private val symRow0 = arrayOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0")
    private val symRow1 = arrayOf("@", "#", "$", "_", "&", "-", "+", "(", ")", "/")
    private val symRow2 = arrayOf("=", "{", "}", "[", "]", "<", ">", "\\", "|", "~")
    private val symRow3 = arrayOf("*", "\"", "'", ":", ";", "!", "?")

    private val bnRow0 = arrayOf("১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯", "০")
    private val bnRow1 = arrayOf("দ", "ু", "ি", "ে", "র", "ত", "য", "ো", "প", "া")
    private val bnRow2 = arrayOf("্", "স", "গ", "হ", "জ", "ক", "ল", "ম", "ন", "")
    private val bnRow3 = arrayOf("ড", "ব", "ভ", "চ", "খ", "ট", "শ")

    private val bnShiftRow0 = arrayOf("অ", "আ", "ই", "ঈ", "উ", "ঊ", "ঋ", "এ", "ঐ", "ও")
    private val bnShiftRow1 = arrayOf("ধ", "ূ", "ী", "ৈ", "ড়", "থ", "য়", "ৌ", "ফ", "ঔ")
    private val bnShiftRow2 = arrayOf("ৎ", "ষ", "ঘ", "ঃ", "ঝ", "ঙ", "ণ", "ঁ", "ং", "")
    private val bnShiftRow3 = arrayOf("ঢ", "ছ", "ঠ", "ৃ", "ঞ", "ক্ষ", "।")

    private var cornerKey = 10f
    private var cornerAccent = 12f
    private var density = 1f

    /**
     * Fixes the photo-background fullscreen bug: always measures the foreground keyboard
     * layout FIRST, then clips bgPhotoView and bgDimView to the EXACT keyboard height.
     */
    private inner class KeyboardRootFrame(context: Context) : FrameLayout(context) {
        override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
            val widthSize = MeasureSpec.getSize(widthMeasureSpec)
            val contentSpec = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
            rootLayout.measure(
                MeasureSpec.makeMeasureSpec(widthSize, MeasureSpec.EXACTLY),
                contentSpec
            )
            val exactH = rootLayout.measuredHeight.coerceAtLeast(1)
            val exactWSpec = MeasureSpec.makeMeasureSpec(widthSize, MeasureSpec.EXACTLY)
            val exactHSpec = MeasureSpec.makeMeasureSpec(exactH, MeasureSpec.EXACTLY)
            bgPhotoView.measure(exactWSpec, exactHSpec)
            bgDimView.measure(exactWSpec, exactHSpec)
            setMeasuredDimension(widthSize, exactH)
        }
    }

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
                        if (hit.isSpace) {
                            spacePointerId = pointerId
                            spaceStartX = x
                            spaceLastCursorX = x
                            spaceDidSlide = false
                            hit.bg.setColor(hit.pressedColor)
                            vibrate(hit.container)
                        } else {
                            pressSlot(hit)
                        }
                    }
                    return true
                }

                MotionEvent.ACTION_MOVE -> {
                    if (spacePointerId != -1) {
                        val sIdx = event.findPointerIndex(spacePointerId)
                        if (sIdx >= 0) {
                            val curX = event.getX(sIdx)
                            val threshold = 18f * density
                            if (abs(curX - spaceStartX) > threshold * 1.1f) {
                                spaceDidSlide = true
                            }
                            if (spaceDidSlide) {
                                val delta = curX - spaceLastCursorX
                                if (abs(delta) >= threshold) {
                                    val steps = (delta / threshold).toInt()
                                    moveCursor(steps)
                                    spaceLastCursorX += steps * threshold
                                    vibrate(spaceSlot.container)
                                }
                            }
                        }
                    }
                    return true
                }

                MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> {
                    val idx = event.actionIndex
                    val pointerId = event.getPointerId(idx)
                    val slot = activePointers.get(pointerId)
                    activePointers.remove(pointerId)
                    if (pointerId == spacePointerId) {
                        val shouldCommitSpace = !spaceDidSlide
                        spacePointerId = -1
                        spaceDidSlide = false
                        if (slot != null) releaseSlot(slot)
                        if (shouldCommitSpace) handleSpace()
                    } else if (slot != null) {
                        releaseSlot(slot)
                    }
                    if (event.actionMasked == MotionEvent.ACTION_UP) performClick()
                    return true
                }

                MotionEvent.ACTION_CANCEL -> {
                    spacePointerId = -1
                    spaceDidSlide = false
                    clearAllPointers()
                    return true
                }

                else -> return true
            }
        }
    }

    // Never cover full screen in Minecraft, Roblox, or any landscape game!
    override fun onEvaluateFullscreenMode(): Boolean = false

    override fun onUpdateExtractingVisibility(ei: EditorInfo?) {
        super.onUpdateExtractingVisibility(ei)
        setExtractViewShown(false)
    }

    override fun onCreate() {
        super.onCreate()
        secureConfig = KeystoreConfig(this)
        density = resources.displayMetrics.density
        cornerKey = 9f * density
        cornerAccent = 11f * density
    }

    override fun onDestroy() {
        repeatHandler.removeCallbacksAndMessages(null)
        destroyVoiceRecognizer()
        keyPopup?.dismiss()
        emojiDrawer?.stopBackspace()
        currentPhotoBitmap?.recycle()
        currentPhotoBitmap = null
        serviceScope.cancel()
        super.onDestroy()
    }

    override fun onFinishInputView(finishingInput: Boolean) {
        clearAllPointers()
        stopVoiceListening(clearPanel = false)
        keyPopup?.dismiss()
        emojiDrawer?.stopBackspace()
        flushPhonetic(addSpace = false)
        super.onFinishInputView(finishingInput)
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        setExtractViewShown(false)
        clearAllPointers()
        isSensitiveField = SensitiveFieldGuard.isSensitive(info)
        resetTypingBuffers()
        if (::outerRoot.isInitialized) {
            closeEmojiDrawer()
            clearPanel()
            applyTheme(force = true)
            oneHandedMode = when (themeConfig.defaultOneHanded) {
                1 -> OneHandedMode.LEFT
                2 -> OneHandedMode.RIGHT
                else -> OneHandedMode.FULL
            }
            applyOneHandedLayout()
            ensureActiveLangEnabled()
            isCapsLock = false
            isShifted = shouldAutoCapitalize()
            updateSuggestions()
            updateAllKeys()
        }
    }

    override fun onUpdateSelection(
        oldSelStart: Int,
        oldSelEnd: Int,
        newSelStart: Int,
        newSelEnd: Int,
        candidatesStart: Int,
        candidatesEnd: Int
    ) {
        super.onUpdateSelection(oldSelStart, oldSelEnd, newSelStart, newSelEnd, candidatesStart, candidatesEnd)
        // Ignore selection updates triggered directly by our own typing/backspace commits
        val isExternalMove = (System.currentTimeMillis() - lastSelfEditTimeMs) > 120L
        val hasSelection = newSelStart != newSelEnd
        if (hasSelection || (isExternalMove && (newSelStart != oldSelStart || newSelEnd != oldSelEnd))) {
            resetTypingBuffers()
            if (::outerRoot.isInitialized && !isSensitiveField) {
                updateSuggestions()
                if (!isCapsLock) {
                    val shouldCap = shouldAutoCapitalize()
                    if (shouldCap != isShifted) {
                        isShifted = shouldCap
                        updateAllKeys()
                    }
                }
            }
        }
    }

    private fun markSelfEdit() {
        lastSelfEditTimeMs = System.currentTimeMillis()
    }

    private fun resetTypingBuffers() {
        phoneticBuffer.setLength(0)
        englishWordBuffer.setLength(0)
        lastEnglishWord = ""
        lastAutoCorrection = null
        lastUndoneWord = null
    }

    override fun onCreateInputView(): View {
        outerRoot = KeyboardRootFrame(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        bgPhotoView = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            adjustViewBounds = false
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        bgDimView = View(this).apply {
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            isMotionEventSplittingEnabled = true
            setPadding(dp(5), dp(4), dp(5), dp(10))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        topAccentLine = View(this).apply {
            setBackgroundColor(colDivider)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(1)
            ).apply { bottomMargin = dp(3) }
        }
        rootLayout.addView(topAccentLine)

        toolbarView = buildToolbar()
        rootLayout.addView(toolbarView)

        panelContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            isMotionEventSplittingEnabled = true
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        rootLayout.addView(panelContainer)

        rootLayout.addView(buildSuggestionRow())
        rootLayout.addView(buildOneHandedKeysRow())

        emojiDrawer = EmojiDrawerView(
            context = this,
            scope = serviceScope,
            secureConfig = secureConfig,
            getInputConnection = { currentInputConnection },
            getEditorInfo = { currentInputEditorInfo },
            isHapticsEnabled = { themeConfig.haptics },
            onClose = { closeEmojiDrawer() },
            onEmojiSelected = { em ->
                flushPhonetic(false)
                englishWordBuffer.setLength(0)
                lastAutoCorrection = null
                currentInputConnection?.commitText(em, 1)
            },
            onTextSelected = { txt ->
                flushPhonetic(false)
                englishWordBuffer.setLength(0)
                lastAutoCorrection = null
                currentInputConnection?.commitText(txt, 1)
            },
            onBackspace = { handleBackspace(deleteWord = false, haptic = false) }
        )
        val dv = emojiDrawer!!.build(drawerHeightPx())
        dv.visibility = View.GONE
        emojiDrawerView = dv
        rootLayout.addView(dv)

        outerRoot.addView(bgPhotoView)
        outerRoot.addView(bgDimView)
        outerRoot.addView(rootLayout)

        setupKeyPopup()
        applyTheme(force = true)
        ensureActiveLangEnabled()
        isShifted = shouldAutoCapitalize()
        updateSuggestions()
        updateAllKeys()
        return outerRoot
    }

    private fun isLandscape(): Boolean =
        resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE

    private fun effectiveKeyHeightDp(): Int {
        return if (isLandscape()) 35 else themeConfig.keyHeightDp()
    }

    private fun drawerHeightPx(): Int =
        dp(effectiveKeyHeightDp() * 5 + if (isLandscape()) 58 else 86)

    private fun ensureActiveLangEnabled() {
        val enabled = themeConfig.enabledLanguages
        if (!enabled.contains(activeLang.id)) {
            activeLang = MultilingualEngine.byId(enabled.firstOrNull() ?: "en_us")
        }
    }

    private fun setupKeyPopup() {
        val tv = TextView(this).apply {
            gravity = Gravity.CENTER
            textSize = 24f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#323446"))
                cornerRadius = dp(10).toFloat()
                setStroke(dp(1), Color.parseColor("#5B6EF5"))
            }
        }
        keyPopupText = tv
        keyPopup = PopupWindow(tv, dp(48), dp(54), false).apply {
            isTouchable = false
            isClippingEnabled = false
        }
    }

    private fun showKeyPopup(slot: KeySlot) {
        if (!themeConfig.keyPopupPreview || isLandscape() || !slot.isCharKey || slot.label.isEmpty() || slot.label.length > 2) return
        val pop = keyPopup ?: return
        val tv = keyPopupText ?: return
        if (!outerRoot.isAttachedToWindow) return
        tv.text = slot.label
        tv.setTextColor(colText)
        tv.background = GradientDrawable().apply {
            setColor(if (isLightTheme) Color.WHITE else Color.parseColor("#2E3042"))
            cornerRadius = dp(10).toFloat()
            setStroke(dp(1), colAccent)
        }
        val loc = IntArray(2)
        slot.container.getLocationInWindow(loc)
        val x = loc[0] + (slot.container.width - dp(48)) / 2
        val y = loc[1] - dp(58)
        try {
            if (pop.isShowing) {
                pop.update(x, y, dp(48), dp(54))
            } else {
                pop.showAtLocation(outerRoot, Gravity.NO_GRAVITY, x, y)
            }
            repeatHandler.removeCallbacks(popupHideRunnable)
            repeatHandler.postDelayed(popupHideRunnable, 140L)
        } catch (_: Exception) {
        }
    }

    private fun applyTheme(force: Boolean) {
        val currentVersion = ThemeManager.getVersion(this)
        if (!force && currentVersion == loadedThemeVersion) return
        loadedThemeVersion = currentVersion
        themeConfig = ThemeManager.load(this)
        val preset = themeConfig.resolvedPreset()
        val accent = themeConfig.resolvedAccent()

        isLightTheme = preset.isLight
        colRoot = preset.bgColor
        colKey = ThemeManager.applyAlpha(preset.keyColor, if (themeConfig.hasPhoto) themeConfig.keyOpacityPercent else 100)
        colKeyFn = ThemeManager.applyAlpha(preset.keyFnColor, if (themeConfig.hasPhoto) themeConfig.keyOpacityPercent else 100)
        colKeyPressed = preset.keyPressedColor
        colAccent = accent
        colAccentPressed = ThemeManager.lightenColor(accent, 0.18f)
        colAccentSoft = ThemeManager.applyAlpha(accent, if (preset.isLight) 16 else 22)
        colDivider = preset.dividerColor
        colText = preset.textColor
        colSuggestion = preset.suggestionColor
        colPanel = preset.panelColor
        colBorder = if (themeConfig.hasPhoto) ThemeManager.applyAlpha(Color.WHITE, 22) else preset.borderColor
        borderStrokePx = if (themeConfig.showKeyBorders || themeConfig.hasPhoto) dp(1) else 0

        val newBmp = if (themeConfig.hasPhoto) ThemeManager.loadPhotoBitmap(this) else null
        if (currentPhotoBitmap !== newBmp) {
            bgPhotoView.setImageBitmap(newBmp)
            currentPhotoBitmap?.recycle()
            currentPhotoBitmap = newBmp
        }
        if (currentPhotoBitmap != null) {
            bgPhotoView.visibility = View.VISIBLE
            bgDimView.visibility = View.VISIBLE
            bgDimView.setBackgroundColor(ThemeManager.applyAlpha(Color.BLACK, themeConfig.bgDimPercent))
            outerRoot.setBackgroundColor(preset.bgColor)
            rootLayout.setBackgroundColor(Color.TRANSPARENT)
        } else {
            bgPhotoView.visibility = View.GONE
            bgDimView.visibility = View.GONE
            outerRoot.setBackgroundColor(preset.bgColor)
            rootLayout.setBackgroundColor(preset.bgColor)
        }

        // Toolbar size & cohesive styling (glass pills with vector icons + concise labels)
        val land = isLandscape()
        if (::topAccentLine.isInitialized) {
            topAccentLine.setBackgroundColor(ThemeManager.applyAlpha(accent, 75))
        }
        val showLabels = !land && themeConfig.showToolbarLabels
        toolbarView.layoutParams = toolbarView.layoutParams.apply {
            height = dp(if (land) 38 else if (showLabels) 50 else 42)
        }
        toolbarDivider.setBackgroundColor(colDivider)
        val iconSize = dp(if (land) 16 else 18)
        for (item in toolbarItems) {
            val activeMic = item.isMic && isListeningVoice
            val tint = when {
                activeMic -> Color.WHITE
                item.isAccent -> accent
                else -> colText
            }
            val bgFill = when {
                activeMic -> Color.parseColor("#E11D48")
                item.isAccent -> colAccentSoft
                else -> Color.TRANSPARENT
            }
            item.bg.setColor(bgFill)
            item.bg.setStroke(
                if (item.isAccent && !activeMic) dp(1) else 0,
                ThemeManager.applyAlpha(accent, 60)
            )
            item.iconView.setImageDrawable(KeyboardIcons.create(item.icon, tint, iconSize))
            item.labelView.text = if (activeMic) "Stop" else item.defaultLabel
            item.labelView.setTextColor(tint)
            item.labelView.visibility = if (showLabels) View.VISIBLE else View.GONE
        }

        suggestionRow.layoutParams = suggestionRow.layoutParams.apply {
            height = dp(if (land) 28 else 36)
        }
        for (d in suggestionDividers) d.setBackgroundColor(colDivider)
        for (sv in suggestionViews) {
            if (!isSensitiveField) sv.setTextColor(colSuggestion)
        }
        if (::hideKeyboardBtn.isInitialized) {
            hideKeyboardBtn.setImageDrawable(
                KeyboardIcons.create(KeyboardIcons.Icon.HIDE_KB, ThemeManager.applyAlpha(colText, 78), dp(18))
            )
        }

        val rowHeightPx = dp(effectiveKeyHeightDp())
        val vMargin = dp(if (land) 2 else 3)
        keyRowLayouts.forEachIndexed { idx, rl ->
            val showRow = idx > 0 || themeConfig.showNumberRow || isSymbols || activeLang == MultilingualEngine.Lang.BN_NATIVE
            rl.visibility = if (showRow) View.VISIBLE else View.GONE
            val lp = rl.layoutParams as LinearLayout.LayoutParams
            lp.height = rowHeightPx
            lp.topMargin = vMargin
            lp.bottomMargin = vMargin
            rl.layoutParams = lp
        }
        val btmLp = bottomRowLayout.layoutParams as LinearLayout.LayoutParams
        btmLp.height = rowHeightPx
        btmLp.topMargin = vMargin
        bottomRowLayout.layoutParams = btmLp

        for (i in 0 until allSlots.size) {
            val slot = allSlots[i]
            val isShiftActive = slot.isShift && (isShifted || isCapsLock)
            val base = when {
                slot.isAccent || isShiftActive -> colAccent
                slot.isFn -> colKeyFn
                else -> colKey
            }
            slot.currentBaseColor = base
            slot.pressedColor = if (slot.isAccent || isShiftActive) colAccentPressed else colKeyPressed
            slot.bg.setColor(base)
            slot.bg.setStroke(if (slot.isAccent || isShiftActive) 0 else borderStrokePx, colBorder)
            val fg = if (slot.isAccent || isShiftActive) {
                if (KeyboardIcons.isLightColor(colAccent)) Color.BLACK else Color.WHITE
            } else {
                colText
            }
            slot.textView.setTextColor(fg)
            slot.icon?.let { ico ->
                val sz = dp(if (land) 18 else 21)
                slot.iconView.setImageDrawable(KeyboardIcons.create(ico, fg, sz))
            }
        }

        applyOneHandedLayout()
        emojiDrawer?.applyTheme(preset, colAccent, drawerHeightPx())
        outerRoot.requestLayout()
        hitRectsDirty = true
    }

    private fun applyOneHandedLayout() {
        val showSide = oneHandedMode != OneHandedMode.FULL && !isLandscape()
        oneHandedSidePanel.visibility = if (showSide) View.VISIBLE else View.GONE
        if (showSide) {
            val parent = keysFrameRow
            parent.removeView(oneHandedSidePanel)
            if (oneHandedMode == OneHandedMode.RIGHT) {
                parent.addView(oneHandedSidePanel, 0)
            } else {
                parent.addView(oneHandedSidePanel)
            }
            oneHandedToggleIcon.setImageDrawable(
                KeyboardIcons.create(KeyboardIcons.Icon.CLOSE, colText, dp(22))
            )
        }
        hitRectsDirty = true
    }

    private fun openEmojiDrawer() {
        flushPhonetic(false)
        panelContainer.removeAllViews()
        toolbarView.visibility = View.GONE
        panelContainer.visibility = View.GONE
        suggestionRow.visibility = View.GONE
        keysFrameRow.visibility = View.GONE
        emojiDrawerView?.visibility = View.VISIBLE
        outerRoot.requestLayout()
    }

    private fun closeEmojiDrawer() {
        emojiDrawer?.stopBackspace()
        emojiDrawerView?.visibility = View.GONE
        if (::toolbarView.isInitialized) toolbarView.visibility = View.VISIBLE
        if (::panelContainer.isInitialized) panelContainer.visibility = View.VISIBLE
        if (::suggestionRow.isInitialized) suggestionRow.visibility = View.VISIBLE
        if (::keysFrameRow.isInitialized) keysFrameRow.visibility = View.VISIBLE
        outerRoot.requestLayout()
        hitRectsDirty = true
    }

    private fun vibrate(v: View) {
        when (themeConfig.hapticStrength) {
            1 -> v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
            2 -> v.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
        }
    }

    private fun moveCursor(steps: Int) {
        val ic = currentInputConnection ?: return
        resetTypingBuffers()
        markSelfEdit()
        val keyCode = if (steps > 0) KeyEvent.KEYCODE_DPAD_RIGHT else KeyEvent.KEYCODE_DPAD_LEFT
        repeat(abs(steps).coerceAtMost(8)) {
            ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, keyCode))
            ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, keyCode))
        }
    }

    private fun shouldAutoCapitalize(): Boolean {
        if (!themeConfig.autoCapitalize || activeLang != MultilingualEngine.Lang.EN_US || isSymbols || isSensitiveField) {
            return false
        }
        val ic = currentInputConnection ?: return true
        val before = ic.getTextBeforeCursor(4, 0)?.toString().orEmpty()
        if (before.isEmpty() || before.endsWith("\n")) return true
        val trimmed = before.trimEnd(' ')
        if (trimmed.isEmpty()) return true
        val last = trimmed.last()
        return (last == '.' || last == '!' || last == '?' || last == '।') && before.endsWith(" ")
    }

    private fun rebuildHitRects() {
        hitRectsDirty = false
        for (i in 0 until allSlots.size) {
            val slot = allSlots[i]
            val v = slot.container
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

    private fun findKeySlot(x: Float, y: Float): KeySlot? {
        for (i in 0 until allSlots.size) {
            val s = allSlots[i]
            if (s.right > s.left && x >= s.left && x <= s.right && y >= s.top && y <= s.bottom) return s
        }
        var best: KeySlot? = null
        var bestDistSq = Float.MAX_VALUE
        val maxGap = 28f * density
        val maxGapSq = maxGap * maxGap
        for (i in 0 until allSlots.size) {
            val s = allSlots[i]
            if (s.right <= s.left) continue
            val dx = if (x < s.left) s.left - x else if (x > s.right) x - s.right else 0f
            val dy = if (y < s.top) s.top - y else if (y > s.bottom) y - s.bottom else 0f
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
        vibrate(slot.container)
        showKeyPopup(slot)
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
        if (slot.isBackspace) repeatHandler.removeCallbacks(backspaceRunnable)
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
        toolbarItems.clear()
        micToolbarItem = null
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            isMotionEventSplittingEnabled = true
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(50)
            )
            setPadding(dp(2), dp(2), dp(2), dp(2))
        }

        data class ToolbarDef(
            val icon: KeyboardIcons.Icon,
            val label: String,
            val isAccent: Boolean,
            val isMic: Boolean = false,
            val onClick: () -> Unit
        )

        val items = listOf(
            ToolbarDef(KeyboardIcons.Icon.AUTO_FIX, "Fix", true) {
                flushPhonetic(false)
                runFixAi()
            },
            ToolbarDef(KeyboardIcons.Icon.TONE, "Tone", true) {
                flushPhonetic(false)
                showToneBar()
            },
            ToolbarDef(KeyboardIcons.Icon.AI_CHAT, "AI", true) {
                flushPhonetic(false)
                runReplyAi()
            },
            ToolbarDef(KeyboardIcons.Icon.TRANSLATE, "Trans", true) {
                flushPhonetic(false)
                showTranslateBar()
            },
            ToolbarDef(KeyboardIcons.Icon.EMOJI, "Emoji", false) { openEmojiDrawer() },
            ToolbarDef(KeyboardIcons.Icon.CLIPBOARD, "Paste", false) { pasteFromClipboard() },
            ToolbarDef(KeyboardIcons.Icon.MORE, "More", false) { showMoreBar() },
            ToolbarDef(KeyboardIcons.Icon.MIC, "Mic", true, isMic = true) { toggleVoiceTyping() }
        )

        items.forEachIndexed { idx, def ->
            if (idx == 4) {
                toolbarDivider = View(this).apply {
                    setBackgroundColor(colDivider)
                    layoutParams = LinearLayout.LayoutParams(dp(1), dp(24)).apply {
                        setMargins(dp(2), 0, dp(2), 0)
                    }
                }
                bar.addView(toolbarDivider)
            }
            val bg = GradientDrawable().apply {
                setColor(if (def.isAccent) colAccentSoft else Color.TRANSPARENT)
                cornerRadius = cornerAccent
            }
            val iv = ImageView(this).apply {
                scaleType = ImageView.ScaleType.CENTER_INSIDE
                layoutParams = LinearLayout.LayoutParams(dp(18), dp(18))
            }
            val lbl = TextView(this).apply {
                text = def.label
                gravity = Gravity.CENTER
                maxLines = 1
                includeFontPadding = false
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
                typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = dp(1) }
            }
            val cell = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                background = bg
                isSoundEffectsEnabled = false
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply {
                    setMargins(dp(2), dp(2), dp(2), dp(2))
                }
                addView(iv)
                addView(lbl)
                setOnTouchListener { v, event ->
                    val activeMic = def.isMic && isListeningVoice
                    val restColor = when {
                        activeMic -> Color.parseColor("#E11D48")
                        def.isAccent -> colAccentSoft
                        else -> Color.TRANSPARENT
                    }
                    when (event.actionMasked) {
                        MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {
                            bg.setColor(colKeyPressed)
                            vibrate(v)
                            true
                        }
                        MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> {
                            bg.setColor(restColor)
                            val inside = event.x in -dp(6).toFloat()..(v.width + dp(6)).toFloat() &&
                                event.y in -dp(6).toFloat()..(v.height + dp(6)).toFloat()
                            if (inside) def.onClick()
                            true
                        }
                        MotionEvent.ACTION_CANCEL -> {
                            bg.setColor(restColor)
                            true
                        }
                        else -> true
                    }
                }
            }
            val tItem = ToolbarItem(cell, iv, lbl, def.label, bg, def.icon, def.isAccent, def.isMic)
            if (def.isMic) micToolbarItem = tItem
            toolbarItems.add(tItem)
            bar.addView(cell)
        }
        return bar
    }

    private fun buildSuggestionRow(): View {
        suggestionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            isMotionEventSplittingEnabled = true
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(36)
            )
            setPadding(dp(8), dp(2), dp(8), dp(4))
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
                typeface = if (i == 0) Typeface.create("sans-serif-medium", Typeface.NORMAL) else Typeface.DEFAULT
                isSoundEffectsEnabled = false
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                setOnTouchListener { v, event ->
                    if (event.actionMasked == MotionEvent.ACTION_DOWN ||
                        event.actionMasked == MotionEvent.ACTION_POINTER_DOWN
                    ) {
                        if (!isSensitiveField && slotIndex < currentSuggestions.size) {
                            val word = currentSuggestions[slotIndex]
                            val ic = currentInputConnection
                            if (ic != null && word.isNotEmpty()) {
                                vibrate(v)
                                val isAccentChar = MultilingualEngine.quickAccents[activeLang]?.contains(word) == true
                                if (isAccentChar) {
                                    markSelfEdit()
                                    ic.commitText(word, 1)
                                } else if (isPhoneticMode() && phoneticBuffer.isNotEmpty()) {
                                    val tail = if (themeConfig.autoSpaceSuggestion) "$word " else word
                                    markSelfEdit()
                                    phoneticBuffer.setLength(0)
                                    ic.commitText(tail, 1)
                                } else if ((activeLang == MultilingualEngine.Lang.EN_US || activeLang == MultilingualEngine.Lang.MULTI_ALPHA) && englishWordBuffer.isNotEmpty()) {
                                    val raw = englishWordBuffer.toString()
                                    val liveBefore = ic.getTextBeforeCursor(raw.length + 2, 0)?.toString().orEmpty()
                                    val tail = if (themeConfig.autoSpaceSuggestion) "$word " else word
                                    markSelfEdit()
                                    if (liveBefore.endsWith(raw)) {
                                        ic.deleteSurroundingText(raw.length, 0)
                                        ic.commitText(tail, 1)
                                    } else {
                                        // Buffer was stale after external cut/edit; never delete wrong characters
                                        ic.commitText(tail, 1)
                                    }
                                    lastEnglishWord = word
                                    englishWordBuffer.setLength(0)
                                    lastAutoCorrection = null
                                    lastUndoneWord = null
                                } else {
                                    val tail = if (themeConfig.autoSpaceSuggestion) "$word " else word
                                    markSelfEdit()
                                    ic.commitText(tail, 1)
                                    if (activeLang == MultilingualEngine.Lang.EN_US || activeLang == MultilingualEngine.Lang.MULTI_ALPHA) {
                                        lastEnglishWord = word
                                    }
                                }
                                updateSuggestions()
                            }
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

        // Crisp hide/dismiss keyboard button on the right edge (Gboard-style)
        val hideDivider = View(this).apply {
            setBackgroundColor(colDivider)
            layoutParams = LinearLayout.LayoutParams(dp(1), dp(16)).apply {
                setMargins(dp(4), 0, dp(2), 0)
            }
        }
        suggestionRow.addView(hideDivider)
        hideKeyboardBtn = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER
            contentDescription = "Hide keyboard"
            setImageDrawable(KeyboardIcons.create(KeyboardIcons.Icon.HIDE_KB, colText, dp(18)))
            layoutParams = LinearLayout.LayoutParams(dp(34), ViewGroup.LayoutParams.MATCH_PARENT)
            setOnClickListener {
                vibrate(this)
                requestHideSelf(0)
            }
        }
        suggestionRow.addView(hideKeyboardBtn)
        return suggestionRow
    }

    private fun buildOneHandedKeysRow(): View {
        keysFrameRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        val overlay = buildKeysGrid()
        overlay.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        keysFrameRow.addView(overlay)

        oneHandedToggleIcon = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER
            layoutParams = LinearLayout.LayoutParams(dp(36), dp(36))
            setOnClickListener {
                vibrate(this)
                oneHandedMode = OneHandedMode.FULL
                applyOneHandedLayout()
            }
        }
        val flipBtn = TextView(this).apply {
            text = "⇄"
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
            setTextColor(Color.WHITE)
            setPadding(dp(4), dp(12), dp(4), dp(12))
            setOnClickListener {
                vibrate(this)
                oneHandedMode = if (oneHandedMode == OneHandedMode.LEFT) OneHandedMode.RIGHT else OneHandedMode.LEFT
                applyOneHandedLayout()
            }
        }
        oneHandedSidePanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(dp(46), ViewGroup.LayoutParams.MATCH_PARENT)
            addView(oneHandedToggleIcon)
            addView(flipBtn)
        }
        keysFrameRow.addView(oneHandedSidePanel)
        return keysFrameRow
    }

    private fun buildKeysGrid(): KeyboardTouchOverlay {
        allSlots.clear()
        keyRowLayouts.clear()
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
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(effectiveKeyHeightDp())
                ).apply { setMargins(0, dp(3), 0, dp(3)) }
            }
            keyRowLayouts.add(row)
            if (r == 2) row2Layout = row

            if (r == 3) {
                shiftSlot = createSlot(
                    label = "", weight = 1.45f, isFn = true, isShift = true,
                    icon = KeyboardIcons.Icon.SHIFT
                ) { handleShiftTap() }
                allSlots.add(shiftSlot)
                row.addView(shiftSlot.container)
            }

            keyRows[r].clear()
            for (c in 0 until rowCounts[r]) {
                val slot = createSlot(
                    label = "", weight = 1f, isCharKey = (r > 0)
                )
                keyRows[r].add(slot)
                allSlots.add(slot)
                row.addView(slot.container)
            }

            if (r == 3) {
                backspaceSlot = createSlot(
                    label = "", weight = 1.45f, isFn = true, isBackspace = true,
                    icon = KeyboardIcons.Icon.BACKSPACE
                )
                allSlots.add(backspaceSlot)
                row.addView(backspaceSlot.container)
            }
            grid.addView(row)
        }

        bottomRowLayout = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(effectiveKeyHeightDp())
            ).apply { setMargins(0, dp(3), 0, 0) }
        }
        symbolSlot = createSlot(label = "?123", weight = 1.3f, isFn = true) {
            flushPhonetic(false)
            englishWordBuffer.setLength(0)
            lastAutoCorrection = null
            isSymbols = !isSymbols
            updateAllKeys()
        }
        commaSlot = createSlot(label = ",", weight = 0.8f) { commitSeparator(",") }
        globeSlot = createSlot(
            label = "", weight = 0.95f, isFn = true,
            icon = KeyboardIcons.Icon.GLOBE
        ) { cycleLanguageMode() }
        spaceSlot = createSlot(label = "English (US)", weight = 4.0f, isSpace = true)
        periodSlot = createSlot(label = ".", weight = 0.8f) {
            val ch = if (!isSymbols) activeLang.periodChar else "."
            commitSeparator(ch)
        }
        enterSlot = createSlot(
            label = "", weight = 1.45f, isAccent = true,
            icon = KeyboardIcons.Icon.ENTER
        ) {
            flushPhonetic(false)
            applyEnglishAutoCorrectIfNeeded(separator = "")
            englishWordBuffer.setLength(0)
            lastAutoCorrection = null
            lastUndoneWord = null
            handleEnterAction()
            updateSuggestions()
        }

        val bottomSlots = arrayOf(symbolSlot, commaSlot, globeSlot, spaceSlot, periodSlot, enterSlot)
        for (s in bottomSlots) {
            allSlots.add(s)
            bottomRowLayout.addView(s.container)
        }
        grid.addView(bottomRowLayout)

        keysOverlay.addView(grid)
        return keysOverlay
    }

    private fun createSlot(
        label: String,
        weight: Float,
        isAccent: Boolean = false,
        isFn: Boolean = false,
        isBackspace: Boolean = false,
        isShift: Boolean = false,
        isSpace: Boolean = false,
        isCharKey: Boolean = false,
        icon: KeyboardIcons.Icon? = null,
        action: (() -> Unit)? = null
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
            setTextColor(if (isAccent) Color.WHITE else colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label.length > 3) 12f else 20f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            isSoundEffectsEnabled = false
            visibility = if (icon != null) View.GONE else View.VISIBLE
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        val iv = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER
            visibility = if (icon != null) View.VISIBLE else View.GONE
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        val container = FrameLayout(this).apply {
            background = bg
            isSoundEffectsEnabled = false
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, weight).apply {
                setMargins(dp(2), 0, dp(2), 0)
            }
            addView(tv)
            addView(iv)
        }
        return KeySlot(
            container = container,
            textView = tv,
            iconView = iv,
            bg = bg,
            currentBaseColor = baseColor,
            pressedColor = pressColor,
            label = label,
            isAccent = isAccent,
            isFn = isFn,
            isBackspace = isBackspace,
            isShift = isShift,
            isSpace = isSpace,
            isCharKey = isCharKey,
            icon = icon,
            action = action
        )
    }

    private fun isPhoneticMode(): Boolean =
        activeLang == MultilingualEngine.Lang.BN_PHONETIC || activeLang == MultilingualEngine.Lang.HI_PHONETIC

    private fun transliterateBuffer(): String {
        val raw = phoneticBuffer.toString()
        return when (activeLang) {
            MultilingualEngine.Lang.HI_PHONETIC -> MultilingualEngine.transliterateHindi(raw)
            else -> BanglaPhoneticEngine.transliterate(raw)
        }
    }

    private fun handleEnterAction() {
        val ic = currentInputConnection ?: return
        markSelfEdit()
        val ei = currentInputEditorInfo
        if (ei != null) {
            val action = ei.imeOptions and EditorInfo.IME_MASK_ACTION
            val noEnterAction = (ei.imeOptions and EditorInfo.IME_FLAG_NO_ENTER_ACTION) != 0
            val isMultiLine = (ei.inputType and android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0
            val isExplicitAction = action == EditorInfo.IME_ACTION_GO ||
                action == EditorInfo.IME_ACTION_SEARCH ||
                action == EditorInfo.IME_ACTION_SEND ||
                action == EditorInfo.IME_ACTION_NEXT ||
                action == EditorInfo.IME_ACTION_DONE
            if (isMultiLine && (noEnterAction || !isExplicitAction)) {
                ic.commitText("\n", 1)
                if (!isCapsLock && themeConfig.autoCapitalize) {
                    isShifted = true
                    updateAllKeys()
                }
                return
            }
            if (isExplicitAction && !noEnterAction) {
                val handled = sendDefaultEditorAction(true)
                if (!handled) {
                    ic.commitText("\n", 1)
                }
                return
            }
        }
        if (!sendDefaultEditorAction(true)) {
            ic.commitText("\n", 1)
        }
    }

    private fun handleSpace() {
        val ic = currentInputConnection ?: return
        if (phoneticBuffer.isNotEmpty()) {
            flushPhonetic(addSpace = true)
            lastSpaceTapMs = System.currentTimeMillis()
            return
        }

        // Gboard-style double-space to insert period (configurable in Settings)
        val now = System.currentTimeMillis()
        if (themeConfig.doubleSpacePeriod && now - lastSpaceTapMs < 320L && englishWordBuffer.isEmpty() && !isSensitiveField) {
            val before = ic.getTextBeforeCursor(2, 0)?.toString().orEmpty()
            if (before.endsWith(" ") && before.length >= 2 && before[before.length - 2].isLetterOrDigit()) {
                markSelfEdit()
                ic.deleteSurroundingText(1, 0)
                ic.commitText("${activeLang.periodChar} ", 1)
                lastSpaceTapMs = 0L
                isShifted = shouldAutoCapitalize()
                updateAllKeys()
                return
            }
        }
        lastSpaceTapMs = now

        val isLatinSmart = activeLang == MultilingualEngine.Lang.EN_US || activeLang == MultilingualEngine.Lang.MULTI_ALPHA
        if (isLatinSmart && !isSensitiveField && englishWordBuffer.isNotEmpty()) {
            val didCorrect = applyEnglishAutoCorrectIfNeeded(separator = " ")
            if (!didCorrect) {
                markSelfEdit()
                ic.commitText(" ", 1)
                lastEnglishWord = englishWordBuffer.toString()
                lastAutoCorrection = null
            }
            englishWordBuffer.setLength(0)
            lastUndoneWord = null
            if (!isCapsLock) isShifted = shouldAutoCapitalize()
            updateSuggestions()
            updateAllKeys()
            return
        }
        markSelfEdit()
        ic.commitText(" ", 1)
        englishWordBuffer.setLength(0)
        lastAutoCorrection = null
        lastUndoneWord = null
        if (!isCapsLock && shouldAutoCapitalize()) {
            isShifted = true
            updateAllKeys()
        }
        updateSuggestions()
    }

    private fun commitSeparator(sep: String) {
        val ic = currentInputConnection ?: return
        if (phoneticBuffer.isNotEmpty()) flushPhonetic(addSpace = false)
        val isLatinSmart = activeLang == MultilingualEngine.Lang.EN_US || activeLang == MultilingualEngine.Lang.MULTI_ALPHA
        if (isLatinSmart && !isSensitiveField && englishWordBuffer.isNotEmpty()) {
            val didCorrect = applyEnglishAutoCorrectIfNeeded(separator = sep)
            if (!didCorrect) {
                markSelfEdit()
                ic.commitText(sep, 1)
                lastEnglishWord = englishWordBuffer.toString()
            }
            englishWordBuffer.setLength(0)
            lastAutoCorrection = null
            lastUndoneWord = null
            updateSuggestions()
            return
        }
        markSelfEdit()
        ic.commitText(sep, 1)
        englishWordBuffer.setLength(0)
        lastAutoCorrection = null
        lastUndoneWord = null
    }

    private fun applyEnglishAutoCorrectIfNeeded(separator: String): Boolean {
        val isLatinSmart = activeLang == MultilingualEngine.Lang.EN_US || activeLang == MultilingualEngine.Lang.MULTI_ALPHA
        if (themeConfig.autocorrectLevel <= 0 || !isLatinSmart || isSensitiveField) return false
        val raw = englishWordBuffer.toString()
        if (raw.isEmpty()) return false
        // If user just pressed Backspace to undo an autocorrection on this exact word, never re-correct it!
        if (lastUndoneWord != null && lastUndoneWord.equals(raw, ignoreCase = true)) {
            return false
        }
        // In Multi-Alphabet mode, leave Banglish/Hinglish/Spanish words untouched on Space
        if (activeLang == MultilingualEngine.Lang.MULTI_ALPHA && MultilingualEngine.isKnownMultiForeignWord(raw)) {
            return false
        }
        val ic = currentInputConnection ?: return false
        // Abort if text is currently selected (e.g. user is about to cut/replace)
        if (!TextUtils.isEmpty(ic.getSelectedText(0))) {
            englishWordBuffer.setLength(0)
            return false
        }
        // Abort if cursor is positioned mid-word (letter/digit immediately after cursor)
        val after = ic.getTextAfterCursor(1, 0)?.toString().orEmpty()
        if (after.isNotEmpty() && after[0].isLetterOrDigit()) {
            englishWordBuffer.setLength(0)
            return false
        }
        // CRITICAL LOOP FIX: Verify live text immediately before the cursor EXACTLY matches raw
        val liveBefore = ic.getTextBeforeCursor(raw.length + 2, 0)?.toString().orEmpty()
        val exactMatch = liveBefore.endsWith(raw) &&
            (liveBefore.length == raw.length || !liveBefore[liveBefore.length - raw.length - 1].isLetterOrDigit())
        if (!exactMatch) {
            englishWordBuffer.setLength(0)
            lastAutoCorrection = null
            return false
        }
        val corrected = AutoCorrectEngine.autoCorrectWord(raw, themeConfig.autocorrectLevel) ?: return false
        markSelfEdit()
        ic.beginBatchEdit()
        ic.deleteSurroundingText(raw.length, 0)
        ic.commitText("$corrected$separator", 1)
        ic.endBatchEdit()
        lastEnglishWord = corrected
        lastAutoCorrection = if (separator == " ") Pair(raw, corrected) else null
        return true
    }

    private fun handleShiftTap() {
        val now = System.currentTimeMillis()
        val isLatin = activeLang == MultilingualEngine.Lang.EN_US || activeLang == MultilingualEngine.Lang.MULTI_ALPHA
        if (isLatin && now - lastShiftTapMs < 350L) {
            isCapsLock = !isCapsLock
            isShifted = isCapsLock
        } else if (isCapsLock) {
            isCapsLock = false
            isShifted = false
        } else {
            isShifted = !isShifted
        }
        lastShiftTapMs = now
        updateAllKeys()
    }

    private fun cycleLanguageMode() {
        flushPhonetic(false)
        englishWordBuffer.setLength(0)
        lastAutoCorrection = null
        val enabled = themeConfig.enabledLanguages.ifEmpty { listOf("en_us") }
        val curIdx = enabled.indexOf(activeLang.id)
        val nextId = enabled[(curIdx + 1) % enabled.size]
        activeLang = MultilingualEngine.byId(nextId)
        isSymbols = false
        isCapsLock = false
        isShifted = shouldAutoCapitalize()
        updateSuggestions()
        updateAllKeys()
        Toast.makeText(this, activeLang.displayName, Toast.LENGTH_SHORT).show()
    }

    private fun setLanguageMode(lang: MultilingualEngine.Lang) {
        flushPhonetic(false)
        englishWordBuffer.setLength(0)
        lastAutoCorrection = null
        activeLang = lang
        isSymbols = false
        isCapsLock = false
        isShifted = shouldAutoCapitalize()
        updateSuggestions()
        updateAllKeys()
        panelContainer.removeAllViews()
    }

    private fun updateAllKeys() {
        val r0: Array<String>
        val r1: Array<String>
        val r2: Array<String>
        val r3: Array<String>
        val useLatinUpper: Boolean
        val full10Row2: Boolean

        when {
            isSymbols -> {
                r0 = symRow0; r1 = symRow1; r2 = symRow2; r3 = symRow3
                useLatinUpper = false; full10Row2 = true
            }
            activeLang == MultilingualEngine.Lang.BN_NATIVE && isShifted -> {
                r0 = bnShiftRow0; r1 = bnShiftRow1; r2 = bnShiftRow2; r3 = bnShiftRow3
                useLatinUpper = false; full10Row2 = false
            }
            activeLang == MultilingualEngine.Lang.BN_NATIVE -> {
                r0 = bnRow0; r1 = bnRow1; r2 = bnRow2; r3 = bnRow3
                useLatinUpper = false; full10Row2 = false
            }
            activeLang == MultilingualEngine.Lang.AR && isShifted -> {
                r0 = MultilingualEngine.arRow0; r1 = MultilingualEngine.arShiftRow1
                r2 = MultilingualEngine.arShiftRow2; r3 = MultilingualEngine.arShiftRow3
                useLatinUpper = false; full10Row2 = true
            }
            activeLang == MultilingualEngine.Lang.AR -> {
                r0 = MultilingualEngine.arRow0; r1 = MultilingualEngine.arRow1
                r2 = MultilingualEngine.arRow2; r3 = MultilingualEngine.arRow3
                useLatinUpper = false; full10Row2 = true
            }
            activeLang == MultilingualEngine.Lang.UR && isShifted -> {
                r0 = MultilingualEngine.urRow0; r1 = MultilingualEngine.urShiftRow1
                r2 = MultilingualEngine.urShiftRow2; r3 = MultilingualEngine.urShiftRow3
                useLatinUpper = false; full10Row2 = true
            }
            activeLang == MultilingualEngine.Lang.UR -> {
                r0 = MultilingualEngine.urRow0; r1 = MultilingualEngine.urRow1
                r2 = MultilingualEngine.urRow2; r3 = MultilingualEngine.urRow3
                useLatinUpper = false; full10Row2 = true
            }
            else -> {
                r0 = enRow0; r1 = enRow1; r2 = enRow2; r3 = enRow3
                useLatinUpper = isShifted || isCapsLock
                full10Row2 = false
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
                    if (slot.container.visibility != View.GONE) {
                        slot.container.visibility = View.GONE
                        layoutChanged = true
                    }
                    slot.label = ""
                } else {
                    val text = if (useLatinUpper && raw.length == 1 && raw[0].isLetter()) raw.uppercase() else raw
                    if (slot.container.visibility != View.VISIBLE) {
                        slot.container.visibility = View.VISIBLE
                        layoutChanged = true
                    }
                    if (slot.label != text) {
                        slot.label = text
                        slot.textView.text = text
                    }
                    val targetSp = when {
                        r == 0 && !isSymbols && activeLang != MultilingualEngine.Lang.BN_NATIVE -> 16f
                        text.length > 1 -> 15f
                        else -> 20f
                    }
                    slot.textView.setTextSize(TypedValue.COMPLEX_UNIT_SP, targetSp)
                }
            }
        }

        val pad = if (full10Row2) 0 else dp(15)
        if (row2Layout.paddingLeft != pad) {
            row2Layout.setPadding(pad, 0, pad, 0)
            layoutChanged = true
        }
        if (layoutChanged) hitRectsDirty = true

        // Update shift vector icon & highlight
        val shiftActive = isShifted || isCapsLock
        val desiredShiftIcon = if (isCapsLock) KeyboardIcons.Icon.SHIFT_LOCK else KeyboardIcons.Icon.SHIFT
        shiftSlot.icon = desiredShiftIcon
        shiftSlot.currentBaseColor = if (shiftActive) colAccent else colKeyFn
        val shiftFg = if (shiftActive) {
            if (KeyboardIcons.isLightColor(colAccent)) Color.BLACK else Color.WHITE
        } else {
            colText
        }
        shiftSlot.iconView.setImageDrawable(
            KeyboardIcons.create(desiredShiftIcon, shiftFg, dp(if (isLandscape()) 18 else 21))
        )
        shiftSlot.bg.setStroke(if (shiftActive) 0 else borderStrokePx, colBorder)
        if (!isSlotStillHeld(shiftSlot)) shiftSlot.bg.setColor(shiftSlot.currentBaseColor)

        val symText = if (isSymbols) "ABC" else "?123"
        if (symbolSlot.label != symText) {
            symbolSlot.label = symText
            symbolSlot.textView.text = symText
            symbolSlot.textView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        }

        val periodText = if (!isSymbols) activeLang.periodChar else "."
        if (periodSlot.label != periodText) {
            periodSlot.label = periodText
            periodSlot.textView.text = periodText
        }

        if (spaceSlot.label != activeLang.spaceLabel) {
            spaceSlot.label = activeLang.spaceLabel
            spaceSlot.textView.text = activeLang.spaceLabel
            spaceSlot.textView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        }
    }

    private fun updateSuggestions() {
        if (isSensitiveField) {
            currentSuggestions = emptyList()
            suggestionViews[0].text = "Protected field — AI & auto-correct paused"
            suggestionViews[0].setTextColor(colWarn)
            suggestionViews[0].visibility = View.VISIBLE
            for (i in 1 until 3) suggestionViews[i].visibility = View.GONE
            for (d in suggestionDividers) d.visibility = View.GONE
            return
        }

        currentSuggestions = when (activeLang) {
            MultilingualEngine.Lang.BN_PHONETIC -> BanglaPhoneticEngine.getSuggestions(phoneticBuffer.toString())
            MultilingualEngine.Lang.HI_PHONETIC -> MultilingualEngine.getHindiSuggestions(phoneticBuffer.toString())
            MultilingualEngine.Lang.MULTI_ALPHA -> MultilingualEngine.getMultiAlphabetSuggestions(englishWordBuffer.toString(), lastEnglishWord)
            MultilingualEngine.Lang.EN_US -> AutoCorrectEngine.getSuggestions(englishWordBuffer.toString(), lastEnglishWord)
            else -> MultilingualEngine.defaultSuggestions[activeLang] ?: listOf("the", "I", "you")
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
        markSelfEdit()
        lastAutoCorrection = null
        lastUndoneWord = null

        if (isPhoneticMode() && !isSymbols && !isSensitiveField && k.length == 1 && k[0].isLetter()) {
            phoneticBuffer.append(k)
            ic.setComposingText(transliterateBuffer(), 1)
            updateSuggestions()
            if (isShifted && !isCapsLock) {
                isShifted = false
                updateAllKeys()
            }
            return
        }

        if (phoneticBuffer.isNotEmpty()) flushPhonetic(addSpace = false)
        ic.commitText(k, 1)

        if ((activeLang == MultilingualEngine.Lang.EN_US || activeLang == MultilingualEngine.Lang.MULTI_ALPHA) && !isSymbols && !isSensitiveField) {
            if (k.length == 1 && (k[0].isLetter() || k[0] == '\'')) {
                englishWordBuffer.append(k)
                updateSuggestions()
            } else {
                englishWordBuffer.setLength(0)
                updateSuggestions()
            }
            if (isShifted && !isCapsLock) {
                isShifted = false
                updateAllKeys()
            }
        }
    }

    private fun flushPhonetic(addSpace: Boolean) {
        if (phoneticBuffer.isEmpty()) return
        markSelfEdit()
        val ic = currentInputConnection
        val converted = transliterateBuffer()
        ic?.commitText(if (addSpace) "$converted " else converted, 1)
        phoneticBuffer.setLength(0)
        updateSuggestions()
    }

    private fun handleBackspace(deleteWord: Boolean, haptic: Boolean) {
        if (haptic) vibrate(backspaceSlot.container)
        val ic = currentInputConnection ?: return
        markSelfEdit()

        if (phoneticBuffer.isNotEmpty()) {
            phoneticBuffer.deleteCharAt(phoneticBuffer.length - 1)
            if (phoneticBuffer.isEmpty()) {
                ic.setComposingText("", 1)
                ic.finishComposingText()
            } else {
                ic.setComposingText(transliterateBuffer(), 1)
            }
            updateSuggestions()
            return
        }

        val undo = lastAutoCorrection
        if (!deleteWord && undo != null) {
            val (original, corrected) = undo
            val check = ic.getTextBeforeCursor(corrected.length + 1, 0)?.toString().orEmpty()
            if (check == "$corrected ") {
                ic.beginBatchEdit()
                ic.deleteSurroundingText(corrected.length + 1, 0)
                ic.commitText(original, 1)
                ic.endBatchEdit()
                englishWordBuffer.setLength(0)
                englishWordBuffer.append(original)
                lastUndoneWord = original
                lastAutoCorrection = null
                updateSuggestions()
                return
            }
            lastAutoCorrection = null
        }

        val selected = ic.getSelectedText(0)
        if (!TextUtils.isEmpty(selected)) {
            ic.commitText("", 1)
            resetTypingBuffers()
            updateSuggestions()
            return
        }

        if (deleteWord) {
            resetTypingBuffers()
            val before = ic.getTextBeforeCursor(40, 0)?.toString().orEmpty()
            if (before.isNotEmpty()) {
                var cut = before.length
                while (cut > 0 && before[cut - 1].isWhitespace()) cut--
                while (cut > 0 && !before[cut - 1].isWhitespace()) cut--
                val count = (before.length - cut).coerceAtLeast(1)
                ic.deleteSurroundingText(count, 0)
                updateSuggestions()
                return
            }
        }

        val before = ic.getTextBeforeCursor(2, 0)
        if (before != null && before.length >= 2 &&
            Character.isLowSurrogate(before[before.length - 1]) &&
            Character.isHighSurrogate(before[before.length - 2])
        ) {
            ic.deleteSurroundingText(2, 0)
            englishWordBuffer.setLength(0)
        } else {
            ic.deleteSurroundingText(1, 0)
            if (englishWordBuffer.isNotEmpty()) {
                englishWordBuffer.deleteCharAt(englishWordBuffer.length - 1)
            }
        }
        updateSuggestions()
    }

    private fun runFixAi() {
        runAiAction(
            systemPrompt = "Fix ONLY grammar, spelling, capitalization, and punctuation in the user's message. " +
                "Keep the exact same language (${activeLang.aiName} or whatever language is used). " +
                "Output EXACTLY ONE corrected message and nothing else. " +
                "NO options, NO numbering, NO explanations, NO quotes, NO hashtags, NO extra emojis.",
            temperature = 0.2,
            offlineFallback = { src -> MultilingualEngine.offlineFix(src) }
        )
    }

    private fun runReplyAi() {
        runAiAction(
            systemPrompt = "Write EXACTLY ONE short, natural chat reply to the user's message in the same language. " +
                "Include 1 fitting emoji only if casual. NO options, NO numbering, NO quotes, NO hashtags.",
            temperature = 0.65,
            offlineFallback = null
        )
    }

    private fun runToneAi(tone: String) {
        val emojiRule = when (tone.lowercase()) {
            "professional", "formal" -> "Do NOT add any emojis."
            "polite", "casual", "sarcastic", "poetic" -> "Include 1 tasteful, fitting emoji."
            else -> "Include 1 to 2 fun, fitting emojis."
        }
        val prompt = "Rewrite the user's text directly in a $tone tone while keeping the exact same meaning and language. " +
            "Output EXACTLY ONE single rewritten message and nothing else. " +
            "DO NOT give multiple options, alternatives, bullets, numbering, explanations, quotes, or hashtags. $emojiRule"
        runAiAction(
            systemPrompt = prompt,
            temperature = if (tone.equals("Professional", true) || tone.equals("Formal", true)) 0.25 else 0.55,
            offlineFallback = { src -> MultilingualEngine.offlineTone(src, tone) }
        )
    }

    private fun runAiAction(
        systemPrompt: String,
        temperature: Double,
        offlineFallback: ((String) -> String)?,
        isTranslate: Boolean = false
    ) {
        if (isSensitiveField) {
            Toast.makeText(this, "Disabled on password fields for privacy.", Toast.LENGTH_SHORT).show()
            return
        }
        val ic = currentInputConnection ?: return
        ic.finishComposingText()
        val selected = ic.getSelectedText(0)?.toString().orEmpty()
        val before = if (selected.isBlank()) ic.getTextBeforeCursor(800, 0)?.toString().orEmpty() else ""
        val source = if (selected.isNotBlank()) selected else before
        if (source.isBlank()) {
            Toast.makeText(
                this,
                if (isTranslate) "Type text first, then tap Translate." else "Type text first, then tap Fix or Tone.",
                Toast.LENGTH_SHORT
            ).show()
            return
        }

        // Instant zero-key offline polish when no API key is configured
        if (secureConfig.getApiKey().isBlank()) {
            val improved = offlineFallback?.invoke(source)?.trim().orEmpty()
            if (improved.isNotEmpty() && improved != source.trim()) {
                val ok = applyTextReplacement(selected, before, improved)
                if (ok) {
                    clearPanel()
                    Toast.makeText(this, "Applied offline (add API key for full AI)", Toast.LENGTH_SHORT).show()
                }
            } else {
                val hint = if (isTranslate) {
                    "Add your Google AI Studio API key in NEXOKEY Settings for full translation."
                } else {
                    "Looks good already! Add an API key in Settings for full AI rewriting."
                }
                showPreviewBar(hint, showApply = false) { clearPanel() }
            }
            return
        }

        val reqId = ++aiRequestSeq
        showPreviewBar(if (isTranslate) "Translating..." else "Rewriting...", showApply = false) { }
        serviceScope.launch {
            val res = NexokeyAiClient.transformText(secureConfig, systemPrompt, source, temperature)
            if (reqId != aiRequestSeq) return@launch
            res.onSuccess { output ->
                val clean = MultilingualEngine.cleanAiOutput(output).ifBlank { output.trim() }
                showPreviewBar(clean, showApply = true) {
                    applyTextReplacement(selected, before, clean)
                    clearPanel()
                }
            }.onFailure { err ->
                if (err.message == "NO_API_KEY" && offlineFallback != null) {
                    val improved = offlineFallback(source).trim()
                    if (improved.isNotEmpty() && improved != source.trim()) {
                        applyTextReplacement(selected, before, improved)
                        clearPanel()
                    } else {
                        showPreviewBar("Add an AI key in NEXOKEY Settings for this feature.", showApply = false) {
                            clearPanel()
                        }
                    }
                } else {
                    val msg = if (err.message == "NO_API_KEY") {
                        "Add an AI key in NEXOKEY Settings for this feature."
                    } else {
                        err.message ?: "AI unavailable. Offline typing stays active."
                    }
                    showPreviewBar(msg, showApply = false) { clearPanel() }
                }
            }
        }
    }

    private fun applyTextReplacement(
        selected: String,
        before: String,
        replacement: String
    ): Boolean {
        val ic = currentInputConnection ?: return false
        return try {
            ic.finishComposingText()
            ic.beginBatchEdit()
            if (selected.isNotBlank()) {
                val currentSel = ic.getSelectedText(0)?.toString().orEmpty()
                if (currentSel.isNotEmpty()) {
                    ic.commitText(replacement, 1)
                } else {
                    // Selection was lost — safely append instead of deleting random chars
                    ic.commitText(replacement, 1)
                }
            } else {
                val liveBefore = ic.getTextBeforeCursor(before.length + 2, 0)?.toString().orEmpty()
                if (before.isNotEmpty() && liveBefore.endsWith(before)) {
                    ic.deleteSurroundingText(before.length, 0)
                    ic.commitText(replacement, 1)
                } else if (liveBefore.isNotEmpty()) {
                    // Fallback: replace the current live text before cursor cleanly
                    val delLen = liveBefore.length.coerceAtMost(before.length)
                    ic.deleteSurroundingText(delLen, 0)
                    ic.commitText(replacement, 1)
                } else {
                    ic.commitText(replacement, 1)
                }
            }
            ic.endBatchEdit()
            markSelfEdit()
            resetTypingBuffers()
            updateSuggestions()
            true
        } catch (_: Exception) {
            try { ic.endBatchEdit() } catch (_: Exception) {}
            false
        }
    }

    private fun clearPanel() {
        aiRequestSeq++
        activePanelKind = PanelKind.NONE
        voiceStatusText = null
        panelContainer.removeAllViews()
        outerRoot.requestLayout()
    }

    private fun showPreviewBar(
        message: String,
        showApply: Boolean = true,
        onApply: () -> Unit
    ) {
        if (emojiDrawerView?.visibility == View.VISIBLE) closeEmojiDrawer()
        activePanelKind = PanelKind.PREVIEW
        panelContainer.removeAllViews()
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(colPanel)
            setPadding(dp(10), dp(7), dp(8), dp(7))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        val tv = TextView(this).apply {
            text = message
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            maxLines = 3
            isVerticalScrollBarEnabled = true
            movementMethod = ScrollingMovementMethod()
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                rightMargin = dp(6)
            }
        }
        val cancelBtn = TextView(this).apply {
            text = "✕"
            gravity = Gravity.CENTER
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setPadding(dp(10), dp(6), dp(10), dp(6))
            setOnClickListener { clearPanel() }
        }
        row.addView(tv)
        row.addView(cancelBtn)
        if (showApply) {
            row.addView(createChipButton("Apply", isAccent = true, onTap = onApply))
        }
        panelContainer.addView(row)
        outerRoot.requestLayout()
    }

    private fun showToneBar() {
        if (activePanelKind == PanelKind.TONE) {
            clearPanel()
            return
        }
        if (emojiDrawerView?.visibility == View.VISIBLE) closeEmojiDrawer()
        activePanelKind = PanelKind.TONE
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            setBackgroundColor(colPanel)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(46)
            )
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(6), dp(5), dp(6), dp(5))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        val tones = listOf("Professional", "Formal", "Polite", "Casual", "Funny", "Romantic", "Sarcastic", "Poetic", "Gen-Z")
        for (tone in tones) {
            row.addView(createChipButton(tone) {
                runToneAi(tone)
            })
        }
        row.addView(createChipButton("✕") { clearPanel() })
        scroll.addView(row)
        panelContainer.addView(scroll)
        outerRoot.requestLayout()
    }

    private fun showMoreBar() {
        if (activePanelKind == PanelKind.MORE) {
            clearPanel()
            return
        }
        if (emojiDrawerView?.visibility == View.VISIBLE) closeEmojiDrawer()
        activePanelKind = PanelKind.MORE
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            setBackgroundColor(colPanel)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(46)
            )
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(6), dp(5), dp(6), dp(5))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        val enabledLangs = themeConfig.enabledLanguages.map { MultilingualEngine.byId(it) }
        for (lang in enabledLangs) {
            row.addView(createChipButton(lang.displayName, isAccent = lang == activeLang) {
                setLanguageMode(lang)
                clearPanel()
            })
        }
        row.addView(createChipButton(if (oneHandedMode == OneHandedMode.FULL) "One-Handed" else "Full Width") {
            oneHandedMode = if (oneHandedMode == OneHandedMode.FULL) OneHandedMode.RIGHT else OneHandedMode.FULL
            applyOneHandedLayout()
            clearPanel()
        })
        row.addView(createChipButton("Themes & Photo") {
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        })
        row.addView(createChipButton("Hide Keyboard") {
            clearPanel()
            requestHideSelf(0)
        })
        row.addView(createChipButton("Close") { clearPanel() })
        scroll.addView(row)
        panelContainer.addView(scroll)
        outerRoot.requestLayout()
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
            cornerRadius = cornerAccent
            if (!isAccent && borderStrokePx > 0) setStroke(borderStrokePx, colBorder)
        }
        return TextView(this).apply {
            text = label
            gravity = Gravity.CENTER
            maxLines = 1
            setTextColor(if (isAccent) Color.WHITE else colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            isSoundEffectsEnabled = false
            isClickable = true
            isFocusable = false
            setPadding(dp(12), 0, dp(12), 0)
            background = bg
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(34)
            ).apply { setMargins(dp(3), 0, dp(3), 0) }
            // Tint on touch WITHOUT consuming the event so HorizontalScrollView drags smoothly
            setOnTouchListener { _, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> bg.setColor(pressColor)
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> bg.setColor(baseColor)
                }
                false
            }
            setOnClickListener { v ->
                vibrate(v)
                onTap()
            }
        }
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
            resetTypingBuffers()
            markSelfEdit()
            currentInputConnection?.commitText(text, 1)
            updateSuggestions()
        }
    }

    private fun showTranslateBar(forceOpen: Boolean = false) {
        if (!forceOpen && activePanelKind == PanelKind.TRANSLATE) {
            clearPanel()
            return
        }
        if (emojiDrawerView?.visibility == View.VISIBLE) closeEmojiDrawer()
        activePanelKind = PanelKind.TRANSLATE
        panelContainer.removeAllViews()
        val fromLang = themeConfig.translateFrom
        val toLang = themeConfig.translateTo

        val scroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            setBackgroundColor(colPanel)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(46)
            )
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(6), dp(5), dp(6), dp(5))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        row.addView(createChipButton("From: ${MultilingualEngine.translateShortCode(fromLang)}") {
            showTranslateLanguagePicker(selectingFrom = true)
        })
        row.addView(createChipButton("⇄") {
            val nextFrom = toLang
            val nextTo = if (fromLang == "Auto" || fromLang == toLang) {
                if (toLang == "English") "Bangla" else "English"
            } else {
                fromLang
            }
            ThemeManager.setTranslatePair(this, nextFrom, nextTo)
            themeConfig = ThemeManager.load(this)
            showTranslateBar(forceOpen = true)
        })
        row.addView(createChipButton("To: ${MultilingualEngine.translateShortCode(toLang)}") {
            showTranslateLanguagePicker(selectingFrom = false)
        })
        row.addView(createChipButton("Translate", isAccent = true) {
            runCustomTranslation(fromLang, toLang)
        })
        row.addView(createChipButton("✕") { clearPanel() })

        scroll.addView(row)
        panelContainer.addView(scroll)
        outerRoot.requestLayout()
    }

    private fun showTranslateLanguagePicker(selectingFrom: Boolean) {
        activePanelKind = PanelKind.TRANSLATE
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            setBackgroundColor(colPanel)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(46)
            )
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(6), dp(5), dp(6), dp(5))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        val title = TextView(this).apply {
            text = if (selectingFrom) "From: " else "To: "
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(4), 0, dp(4), 0)
        }
        row.addView(title)

        val currentSel = if (selectingFrom) themeConfig.translateFrom else themeConfig.translateTo
        val options = if (selectingFrom) {
            MultilingualEngine.translateLanguages
        } else {
            MultilingualEngine.translateLanguages.filter { it != "Auto" }
        }
        for (langName in options) {
            row.addView(createChipButton(langName, isAccent = langName == currentSel) {
                val nextFrom = if (selectingFrom) langName else themeConfig.translateFrom
                val nextTo = if (selectingFrom) themeConfig.translateTo else langName
                ThemeManager.setTranslatePair(this, nextFrom, nextTo)
                themeConfig = ThemeManager.load(this)
                showTranslateBar(forceOpen = true)
            })
        }
        row.addView(createChipButton("Back") { showTranslateBar(forceOpen = true) })
        scroll.addView(row)
        panelContainer.addView(scroll)
        outerRoot.requestLayout()
    }

    private fun runCustomTranslation(fromLang: String, toLang: String) {
        val fromClause = if (fromLang == "Auto") "the detected language" else fromLang
        runAiAction(
            systemPrompt = "Translate naturally from $fromClause to $toLang. " +
                "Output EXACTLY ONE clean translation and nothing else. No options, no quotes, no explanations, no hashtags.",
            temperature = 0.25,
            offlineFallback = { src ->
                MultilingualEngine.offlineTranslate(src, toLang) ?: src
            },
            isTranslate = true
        )
    }

    private fun toggleVoiceTyping() {
        if (isSensitiveField) {
            Toast.makeText(this, "Voice typing disabled on password fields.", Toast.LENGTH_SHORT).show()
            return
        }
        if (isListeningVoice) {
            stopVoiceListening(clearPanel = true)
            return
        }
        val granted = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (!granted) {
            Toast.makeText(this, "Grant Microphone permission in NEXOKEY to use voice typing.", Toast.LENGTH_LONG).show()
            startActivity(
                Intent(this, MainActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    .putExtra("request_mic", true)
            )
            return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            Toast.makeText(this, "Speech recognition service is unavailable on this device.", Toast.LENGTH_LONG).show()
            return
        }

        try {
            if (speechRecognizer == null) {
                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
                    setRecognitionListener(object : RecognitionListener {
                        override fun onReadyForSpeech(params: Bundle?) {
                            voiceStatusText?.text = "Listening (${activeLang.aiName})... Speak now"
                        }
                        override fun onBeginningOfSpeech() {}
                        override fun onRmsChanged(rmsdB: Float) {}
                        override fun onBufferReceived(buffer: ByteArray?) {}
                        override fun onEndOfSpeech() {
                            voiceStatusText?.text = "Processing..."
                        }
                        override fun onError(error: Int) {
                            val msg = when (error) {
                                SpeechRecognizer.ERROR_NO_MATCH -> "Didn't catch that. Tap Mic to retry."
                                SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech detected."
                                SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission required."
                                SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Network error during voice recognition."
                                SpeechRecognizer.ERROR_AUDIO -> "Microphone audio error."
                                else -> "Voice typing stopped ($error)."
                            }
                            Toast.makeText(this@NexokeyInputMethodService, msg, Toast.LENGTH_SHORT).show()
                            stopVoiceListening(clearPanel = true)
                        }
                        override fun onResults(results: Bundle?) {
                            val spoken = results
                                ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                ?.firstOrNull()
                                ?.trim()
                                .orEmpty()
                            if (spoken.isNotEmpty()) {
                                flushPhonetic(false)
                                markSelfEdit()
                                currentInputConnection?.commitText("$spoken ", 1)
                                resetTypingBuffers()
                                updateSuggestions()
                            }
                            stopVoiceListening(clearPanel = true)
                        }
                        override fun onPartialResults(partialResults: Bundle?) {
                            val partial = partialResults
                                ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                ?.firstOrNull()
                                ?.trim()
                                .orEmpty()
                            if (partial.isNotEmpty()) {
                                voiceStatusText?.text = partial
                            }
                        }
                        override fun onEvent(eventType: Int, params: Bundle?) {}
                    })
                }
            }

            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, activeLang.speechLocale)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
            }

            isListeningVoice = true
            updateMicToolbarVisual()
            showVoiceListeningBar("Listening (${activeLang.aiName})... Tap Stop when done")
            speechRecognizer?.startListening(intent)
        } catch (e: Exception) {
            Toast.makeText(this, "Could not start mic: ${e.message}", Toast.LENGTH_SHORT).show()
            stopVoiceListening(clearPanel = true)
        }
    }

    private fun stopVoiceListening(clearPanel: Boolean) {
        isListeningVoice = false
        try {
            speechRecognizer?.stopListening()
            speechRecognizer?.cancel()
        } catch (_: Exception) {
        }
        updateMicToolbarVisual()
        if (clearPanel) {
            clearPanel()
        }
    }

    private fun destroyVoiceRecognizer() {
        isListeningVoice = false
        try {
            speechRecognizer?.cancel()
            speechRecognizer?.destroy()
        } catch (_: Exception) {
        }
        speechRecognizer = null
        voiceStatusText = null
    }

    private fun updateMicToolbarVisual() {
        val item = micToolbarItem ?: return
        val active = isListeningVoice
        val tint = if (active) Color.WHITE else colAccent
        item.bg.setColor(if (active) Color.parseColor("#E11D48") else colAccentSoft)
        item.bg.setStroke(if (active) 0 else dp(1), ThemeManager.applyAlpha(colAccent, 60))
        val iconSize = dp(if (isLandscape()) 16 else 18)
        item.iconView.setImageDrawable(KeyboardIcons.create(item.icon, tint, iconSize))
        item.labelView.text = if (active) "Stop" else item.defaultLabel
        item.labelView.setTextColor(tint)
    }

    private fun showVoiceListeningBar(initialText: String) {
        if (emojiDrawerView?.visibility == View.VISIBLE) closeEmojiDrawer()
        activePanelKind = PanelKind.VOICE
        panelContainer.removeAllViews()
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(colPanel)
            setPadding(dp(12), dp(7), dp(8), dp(7))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        val tv = TextView(this).apply {
            text = initialText
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            maxLines = 2
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        voiceStatusText = tv
        row.addView(tv)
        row.addView(createChipButton("Stop", isAccent = true) {
            stopVoiceListening(clearPanel = true)
        })
        panelContainer.addView(row)
        outerRoot.requestLayout()
    }

    private fun dp(value: Int): Int = (value * density).toInt()
}
