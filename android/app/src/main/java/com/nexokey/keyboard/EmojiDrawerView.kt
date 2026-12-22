package com.nexokey.keyboard

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

/**
 * Full Gboard-style Emoji, GIF, Sticker, and Kaomoji ((^_^)) drawer matching the layout:
 * - Rounded "Search emoji" bar with quick-filter keyword tags
 * - 10-tab emoji category icon strip with active accent underline
 * - Dense scrollable 8-column emoji grid (~900+ Unicode emojis + persisted Recent)
 * - Real built-in PNG Stickers (English + Bangla) via FileProvider + commitContent()
 * - Optional real GIPHY search/trending GIFs when user adds a free GIPHY API key
 * - Kaomoji ((^_^)) grid (works offline in every app)
 * - Bottom bar: [ABC]  [Emoji] [GIF] [Sticker] [(^_^)]  [⌫] (hold-to-delete supported)
 */
class EmojiDrawerView(
    private val context: Context,
    private val scope: CoroutineScope,
    private val secureConfig: KeystoreConfig,
    private val getInputConnection: () -> InputConnection?,
    private val getEditorInfo: () -> EditorInfo?,
    private val isHapticsEnabled: () -> Boolean,
    private val onClose: () -> Unit,
    private val onEmojiSelected: (String) -> Unit,
    private val onTextSelected: (String) -> Unit,
    private val onBackspace: () -> Unit
) {
    private enum class DrawerTab { EMOJI, GIF, STICKER, KAOMOJI }

    private val density = context.resources.displayMetrics.density
    private val repeatHandler = Handler(Looper.getMainLooper())
    private val backspaceRunnable = object : Runnable {
        override fun run() {
            onBackspace()
            repeatHandler.postDelayed(this, 45L)
        }
    }

    private var activeTab = DrawerTab.EMOJI
    private var activeCategoryIdx = 1 // Start on Smileys (like Gboard)
    private var activeSearchTag: String = ""
    private var searchOpen = false

    private var colBg = Color.parseColor("#020204")
    private var colSurface = Color.parseColor("#181922")
    private var colPillActive = Color.parseColor("#27293A")
    private var colAccent = Color.parseColor("#5B6EF5")
    private var colText = Color.WHITE
    private var colMuted = Color.parseColor("#9CA3AF")

    private lateinit var root: LinearLayout
    private lateinit var searchPillText: TextView
    private lateinit var searchClearBtn: TextView
    private lateinit var searchTagScroll: HorizontalScrollView
    private lateinit var searchTagRow: LinearLayout
    private lateinit var categoryBar: LinearLayout
    private val categoryUnderlines = ArrayList<View>(10)
    private val categoryIcons = ArrayList<TextView>(10)
    private lateinit var contentScroll: ScrollView
    private lateinit var contentHost: LinearLayout
    private val tabPills = LinkedHashMap<DrawerTab, TextView>()

    fun build(heightPx: Int): View {
        root = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(colBg)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, heightPx
            )
            setPadding(dp(6), dp(6), dp(6), dp(4))
        }

        // 1. Search bar pill
        val searchRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = roundRect(colSurface, dp(20).toFloat())
            setPadding(dp(14), dp(0), dp(12), dp(0))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(36)
            ).apply { bottomMargin = dp(6) }
            setOnClickListener {
                searchOpen = !searchOpen
                searchTagScroll.visibility = if (searchOpen) View.VISIBLE else View.GONE
            }
        }
        searchPillText = TextView(context).apply {
            text = "🔍  Search emoji"
            setTextColor(colMuted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        searchClearBtn = TextView(context).apply {
            text = "✕"
            setTextColor(colMuted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(dp(8), dp(4), dp(4), dp(4))
            visibility = View.GONE
            setOnClickListener {
                activeSearchTag = ""
                updateSearchBarText()
                renderContent()
            }
        }
        searchRow.addView(searchPillText)
        searchRow.addView(searchClearBtn)
        root.addView(searchRow)

        // Expandable quick search tags strip
        searchTagScroll = HorizontalScrollView(context).apply {
            isHorizontalScrollBarEnabled = false
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(6) }
        }
        searchTagRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
        }
        searchTagScroll.addView(searchTagRow)
        root.addView(searchTagScroll)
        rebuildSearchTags()

        // 2. 10-category icon strip with active accent underline
        categoryBar = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(38)
            ).apply { bottomMargin = dp(2) }
        }
        categoryIcons.clear()
        categoryUnderlines.clear()
        EmojiCatalog.categories.forEachIndexed { idx, cat ->
            val col = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                setOnClickListener {
                    vibrate(this)
                    activeSearchTag = ""
                    updateSearchBarText()
                    activeCategoryIdx = idx
                    updateCategoryHighlight()
                    contentScroll.scrollTo(0, 0)
                    renderContent()
                }
            }
            val iconTv = TextView(context).apply {
                text = cat.icon
                gravity = Gravity.CENTER
                setTextColor(colText)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (cat.id == "symbols") 10f else 17f)
                typeface = if (cat.id == "symbols") Typeface.DEFAULT_BOLD else Typeface.DEFAULT
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
                )
            }
            val underline = View(context).apply {
                layoutParams = LinearLayout.LayoutParams(dp(24), dp(3))
            }
            categoryIcons.add(iconTv)
            categoryUnderlines.add(underline)
            col.addView(iconTv)
            col.addView(underline)
            categoryBar.addView(col)
        }
        root.addView(categoryBar)

        // 3. Scrollable content area
        contentScroll = ScrollView(context).apply {
            isVerticalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
            )
        }
        contentHost = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        contentScroll.addView(contentHost)
        root.addView(contentScroll)

        // 4. Bottom bar: ABC | Emoji | GIF | Sticker | (^_^) | ⌫
        val bottomBar = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(44)
            ).apply { topMargin = dp(2) }
        }
        val abcBtn = TextView(context).apply {
            text = "ABC"
            gravity = Gravity.CENTER
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(12), dp(8), dp(12), dp(8))
            setOnClickListener {
                vibrate(this)
                stopBackspace()
                onClose()
            }
        }
        bottomBar.addView(abcBtn)

        val tabsGroup = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
        }
        tabPills.clear()
        val tabDefs = listOf(
            DrawerTab.EMOJI to "Emoji",
            DrawerTab.GIF to "GIF",
            DrawerTab.STICKER to "Sticker",
            DrawerTab.KAOMOJI to "(^_^)"
        )
        for ((tab, lbl) in tabDefs) {
            val tv = TextView(context).apply {
                text = lbl
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                typeface = Typeface.DEFAULT_BOLD
                setPadding(dp(11), dp(6), dp(11), dp(6))
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { setMargins(dp(2), 0, dp(2), 0) }
                setOnClickListener {
                    vibrate(this)
                    activeTab = tab
                    activeSearchTag = ""
                    updateSearchBarText()
                    updateTabPills()
                    contentScroll.scrollTo(0, 0)
                    renderContent()
                }
            }
            tabPills[tab] = tv
            tabsGroup.addView(tv)
        }
        bottomBar.addView(tabsGroup)

        val delBtn = TextView(context).apply {
            text = "⌫"
            gravity = Gravity.CENTER
            setTextColor(colText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f)
            setPadding(dp(14), dp(6), dp(12), dp(6))
            setOnTouchListener { v, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        vibrate(v)
                        onBackspace()
                        repeatHandler.removeCallbacks(backspaceRunnable)
                        repeatHandler.postDelayed(backspaceRunnable, 260L)
                        true
                    }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        stopBackspace()
                        true
                    }
                    else -> true
                }
            }
        }
        bottomBar.addView(delBtn)
        root.addView(bottomBar)

        updateCategoryHighlight()
        updateTabPills()
        renderContent()
        return root
    }

    fun applyTheme(preset: ThemeManager.ThemePreset, accent: Int, heightPx: Int) {
        colBg = preset.bgColor
        colSurface = if (preset.isLight) Color.parseColor("#CBD5E1") else Color.parseColor("#181922")
        colPillActive = if (preset.isLight) Color.parseColor("#FFFFFF") else Color.parseColor("#27293A")
        colAccent = accent
        colText = preset.textColor
        colMuted = if (preset.isLight) Color.parseColor("#475569") else Color.parseColor("#9CA3AF")

        if (::root.isInitialized) {
            root.setBackgroundColor(colBg)
            root.layoutParams = root.layoutParams.apply { height = heightPx }
            updateCategoryHighlight()
            updateTabPills()
            renderContent()
        }
    }

    fun stopBackspace() {
        repeatHandler.removeCallbacks(backspaceRunnable)
    }

    private fun rebuildSearchTags() {
        searchTagRow.removeAllViews()
        for (tag in EmojiCatalog.quickSearchTags) {
            val active = activeSearchTag.equals(tag, ignoreCase = true)
            val chip = TextView(context).apply {
                text = tag
                setTextColor(if (active) Color.WHITE else colText)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                typeface = Typeface.DEFAULT_BOLD
                background = roundRect(if (active) colAccent else colSurface, dp(14).toFloat())
                setPadding(dp(12), dp(6), dp(12), dp(6))
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { rightMargin = dp(6) }
                setOnClickListener {
                    vibrate(this)
                    activeSearchTag = if (active) "" else tag
                    updateSearchBarText()
                    rebuildSearchTags()
                    contentScroll.scrollTo(0, 0)
                    renderContent()
                }
            }
            searchTagRow.addView(chip)
        }
    }

    private fun updateSearchBarText() {
        if (activeSearchTag.isNotEmpty()) {
            searchPillText.text = "🔍  $activeSearchTag"
            searchPillText.setTextColor(colText)
            searchClearBtn.visibility = View.VISIBLE
        } else {
            searchPillText.text = when (activeTab) {
                DrawerTab.GIF -> "🔍  Search GIFs"
                DrawerTab.STICKER -> "🔍  Stickers (EN • বাংলা)"
                DrawerTab.KAOMOJI -> "🔍  Kaomoji (^_^)"
                else -> "🔍  Search emoji"
            }
            searchPillText.setTextColor(colMuted)
            searchClearBtn.visibility = View.GONE
        }
    }

    private fun updateCategoryHighlight() {
        categoryIcons.forEachIndexed { idx, tv ->
            val selected = idx == activeCategoryIdx && activeSearchTag.isEmpty()
            tv.alpha = if (selected) 1f else 0.65f
            categoryUnderlines[idx].setBackgroundColor(if (selected) colAccent else Color.TRANSPARENT)
        }
    }

    private fun updateTabPills() {
        categoryBar.visibility = if (activeTab == DrawerTab.EMOJI) View.VISIBLE else View.GONE
        for ((tab, tv) in tabPills) {
            val active = tab == activeTab
            tv.background = if (active) roundRect(colPillActive, dp(16).toFloat()) else null
            tv.setTextColor(if (active) colText else colMuted)
        }
        updateSearchBarText()
    }

    private fun renderContent() {
        contentHost.removeAllViews()
        when (activeTab) {
            DrawerTab.EMOJI -> renderEmojiGrid()
            DrawerTab.GIF -> renderGifPanel()
            DrawerTab.STICKER -> renderStickerPanel()
            DrawerTab.KAOMOJI -> renderKaomojiPanel()
        }
    }

    private fun renderEmojiGrid() {
        val list = if (activeSearchTag.isNotEmpty()) {
            EmojiCatalog.search(activeSearchTag)
        } else {
            val cat = EmojiCatalog.categories[activeCategoryIdx]
            if (cat.id == "recent") EmojiCatalog.loadRecent(context) else cat.emojis
        }

        if (list.isEmpty()) {
            contentHost.addView(makeEmptyMessage("No emojis matched \"$activeSearchTag\"."))
            return
        }

        val cols = 8
        var i = 0
        while (i < list.size) {
            val row = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(44)
                )
            }
            for (c in 0 until cols) {
                if (i + c < list.size) {
                    val emoji = list[i + c]
                    row.addView(TextView(context).apply {
                        text = emoji
                        gravity = Gravity.CENTER
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 25f)
                        isSoundEffectsEnabled = false
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                        setOnClickListener {
                            vibrate(this)
                            EmojiCatalog.recordRecent(context, emoji)
                            onEmojiSelected(emoji)
                        }
                    })
                } else {
                    row.addView(View(context).apply {
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                    })
                }
            }
            contentHost.addView(row)
            i += cols
        }
    }

    private fun renderStickerPanel() {
        val list = EmojiCatalog.stickers
        val cols = 2
        var i = 0
        while (i < list.size) {
            val row = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(98)
                ).apply { bottomMargin = dp(8) }
            }
            for (c in 0 until cols) {
                if (i + c < list.size) {
                    val sticker = list[i + c]
                    val img = ImageView(context).apply {
                        scaleType = ImageView.ScaleType.FIT_CENTER
                        setImageBitmap(RichMediaHelper.renderStickerBitmap(sticker, 320, 180))
                        setPadding(dp(4), dp(2), dp(4), dp(2))
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                        setOnClickListener {
                            vibrate(this)
                            val sentRich = RichMediaHelper.sendBuiltInSticker(
                                context, getInputConnection(), getEditorInfo(), sticker
                            )
                            if (!sentRich) {
                                Toast.makeText(context, "Sent as text (app blocked image stickers)", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                    row.addView(img)
                } else {
                    row.addView(View(context).apply {
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                    })
                }
            }
            contentHost.addView(row)
            i += cols
        }
    }

    private fun renderKaomojiPanel() {
        val list = EmojiCatalog.kaomojiList
        val cols = 3
        var i = 0
        while (i < list.size) {
            val row = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(42)
                ).apply { bottomMargin = dp(4) }
            }
            for (c in 0 until cols) {
                if (i + c < list.size) {
                    val kao = list[i + c]
                    row.addView(TextView(context).apply {
                        text = kao
                        gravity = Gravity.CENTER
                        setTextColor(colText)
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                        background = roundRect(colSurface, dp(10).toFloat())
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply {
                            setMargins(dp(3), 0, dp(3), 0)
                        }
                        setOnClickListener {
                            vibrate(this)
                            onTextSelected("$kao ")
                        }
                    })
                } else {
                    row.addView(View(context).apply {
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                    })
                }
            }
            contentHost.addView(row)
            i += cols
        }
    }

    private fun renderGifPanel() {
        val giphyKey = secureConfig.getGiphyApiKey()
        if (giphyKey.isBlank()) {
            val box = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                background = roundRect(colSurface, dp(14).toFloat())
                setPadding(dp(18), dp(22), dp(18), dp(22))
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { setMargins(dp(8), dp(12), dp(8), dp(12)) }
            }
            box.addView(TextView(context).apply {
                text = "GIF Search"
                setTextColor(colText)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                typeface = Typeface.DEFAULT_BOLD
            })
            box.addView(TextView(context).apply {
                text = "Add a free GIPHY API key inside NEXOKEY Settings to search and send real animated GIFs in WhatsApp, Instagram, and Messenger."
                gravity = Gravity.CENTER
                setTextColor(colMuted)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setPadding(0, dp(6), 0, dp(12))
            })
            box.addView(TextView(context).apply {
                text = "Open NEXOKEY Settings"
                gravity = Gravity.CENTER
                setTextColor(Color.WHITE)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                typeface = Typeface.DEFAULT_BOLD
                background = roundRect(colAccent, dp(12).toFloat())
                setPadding(dp(18), dp(10), dp(18), dp(10))
                setOnClickListener {
                    context.startActivity(
                        Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    )
                }
            })
            contentHost.addView(box)
            return
        }

        contentHost.addView(makeEmptyMessage("Loading GIFs..."))
        val query = activeSearchTag
        scope.launch {
            val res = RichMediaHelper.fetchGifs(giphyKey, query)
            if (activeTab != DrawerTab.GIF) return@launch
            contentHost.removeAllViews()
            res.onSuccess { items ->
                if (items.isEmpty()) {
                    contentHost.addView(makeEmptyMessage("No GIFs found."))
                    return@onSuccess
                }
                val cols = 2
                var i = 0
                while (i < items.size) {
                    val row = LinearLayout(context).apply {
                        orientation = LinearLayout.HORIZONTAL
                        layoutParams = LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT, dp(64)
                        ).apply { bottomMargin = dp(6) }
                    }
                    for (c in 0 until cols) {
                        if (i + c < items.size) {
                            val gif = items[i + c]
                            row.addView(TextView(context).apply {
                                text = "GIF • ${gif.title.ifBlank { "Send GIF" }}"
                                gravity = Gravity.CENTER
                                maxLines = 2
                                setTextColor(colText)
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                                typeface = Typeface.DEFAULT_BOLD
                                background = roundRect(colSurface, dp(12).toFloat())
                                setPadding(dp(10), dp(8), dp(10), dp(8))
                                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply {
                                    setMargins(dp(3), 0, dp(3), 0)
                                }
                                setOnClickListener {
                                    vibrate(this)
                                    Toast.makeText(context, "Sending GIF...", Toast.LENGTH_SHORT).show()
                                    scope.launch {
                                        RichMediaHelper.downloadAndSendGif(
                                            context, getInputConnection(), getEditorInfo(), gif
                                        )
                                    }
                                }
                            })
                        } else {
                            row.addView(View(context).apply {
                                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                            })
                        }
                    }
                    contentHost.addView(row)
                    i += cols
                }
            }.onFailure { err ->
                contentHost.addView(makeEmptyMessage(err.message ?: "Could not load GIFs."))
            }
        }
    }

    private fun makeEmptyMessage(text: String): TextView {
        return TextView(context).apply {
            this.text = text
            gravity = Gravity.CENTER
            setTextColor(colMuted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(dp(16), dp(28), dp(16), dp(28))
        }
    }

    private fun vibrate(v: View) {
        if (isHapticsEnabled()) v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
    }

    private fun roundRect(fill: Int, radius: Float): GradientDrawable {
        return GradientDrawable().apply {
            setColor(fill)
            cornerRadius = radius
        }
    }

    private fun dp(value: Int): Int = (value * density).toInt()
}
