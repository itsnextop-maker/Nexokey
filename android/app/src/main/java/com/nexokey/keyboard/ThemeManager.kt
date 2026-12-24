package com.nexokey.keyboard

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import java.io.File
import java.io.FileOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Manages NEXOKEY keyboard themes, custom photo backgrounds, key opacity,
 * border glow, height, auto-correct, auto-capitalize, and haptic preferences.
 * Non-sensitive UI prefs live in SharedPreferences for sub-millisecond reads.
 */
object ThemeManager {
    data class ThemePreset(
        val id: String,
        val name: String,
        val bgColor: Int,
        val keyColor: Int,
        val keyFnColor: Int,
        val keyPressedColor: Int,
        val accentColor: Int,
        val textColor: Int,
        val suggestionColor: Int,
        val dividerColor: Int,
        val panelColor: Int,
        val borderColor: Int,
        val isLight: Boolean = false
    )

    data class Config(
        val presetId: String,
        val accentOverride: Int,
        val keyOpacityPercent: Int,
        val bgDimPercent: Int,
        val showKeyBorders: Boolean,
        val heightMode: Int, // 0 = Compact, 1 = Normal, 2 = Tall
        val hasPhoto: Boolean,
        val autoCorrect: Boolean,
        val autocorrectLevel: Int, // 0 = Off, 1 = Conservative, 2 = Smart
        val autoCapitalize: Boolean,
        val haptics: Boolean,
        val hapticStrength: Int, // 0 = Off, 1 = Light, 2 = Crisp
        val showNumberRow: Boolean,
        val showToolbarLabels: Boolean,
        val doubleSpacePeriod: Boolean,
        val keyPopupPreview: Boolean,
        val autoSpaceSuggestion: Boolean,
        val defaultOneHanded: Int, // 0 = Full, 1 = Left, 2 = Right
        val enabledLanguages: List<String>,
        val translateFrom: String,
        val translateTo: String,
        val version: Int
    ) {
        fun resolvedPreset(): ThemePreset = presets.firstOrNull { it.id == presetId } ?: presets[0]
        fun resolvedAccent(): Int = if (accentOverride != 0) accentOverride else resolvedPreset().accentColor
        fun keyHeightDp(): Int = when (heightMode) {
            0 -> 44
            2 -> 56
            else -> 50
        }
    }

    val presets: List<ThemePreset> = listOf(
        ThemePreset(
            id = "oled_indigo",
            name = "OLED Indigo",
            bgColor = Color.parseColor("#020204"),
            keyColor = Color.parseColor("#1C1C22"),
            keyFnColor = Color.parseColor("#14141A"),
            keyPressedColor = Color.parseColor("#313244"),
            accentColor = Color.parseColor("#5B6EF5"),
            textColor = Color.WHITE,
            suggestionColor = Color.parseColor("#E4E4E7"),
            dividerColor = Color.parseColor("#2A2A34"),
            panelColor = Color.parseColor("#111322"),
            borderColor = Color.parseColor("#2C2E3F")
        ),
        ThemePreset(
            id = "purple_neon",
            name = "Purple Neon",
            bgColor = Color.parseColor("#080412"),
            keyColor = Color.parseColor("#1D1330"),
            keyFnColor = Color.parseColor("#140D22"),
            keyPressedColor = Color.parseColor("#3B2464"),
            accentColor = Color.parseColor("#9333EA"),
            textColor = Color.parseColor("#F5F3FF"),
            suggestionColor = Color.parseColor("#DDD6FE"),
            dividerColor = Color.parseColor("#342054"),
            panelColor = Color.parseColor("#150C26"),
            borderColor = Color.parseColor("#581C87")
        ),
        ThemePreset(
            id = "midnight_cyan",
            name = "Midnight Cyan",
            bgColor = Color.parseColor("#030912"),
            keyColor = Color.parseColor("#102030"),
            keyFnColor = Color.parseColor("#0B1622"),
            keyPressedColor = Color.parseColor("#1E3E58"),
            accentColor = Color.parseColor("#06B6D4"),
            textColor = Color.parseColor("#ECFEFF"),
            suggestionColor = Color.parseColor("#A5F3FC"),
            dividerColor = Color.parseColor("#1B364C"),
            panelColor = Color.parseColor("#0B1A28"),
            borderColor = Color.parseColor("#155E75")
        ),
        ThemePreset(
            id = "crimson_pulse",
            name = "Crimson Pulse",
            bgColor = Color.parseColor("#0E0407"),
            keyColor = Color.parseColor("#241118"),
            keyFnColor = Color.parseColor("#190B10"),
            keyPressedColor = Color.parseColor("#471D2C"),
            accentColor = Color.parseColor("#E11D48"),
            textColor = Color.parseColor("#FFF1F2"),
            suggestionColor = Color.parseColor("#FECDD3"),
            dividerColor = Color.parseColor("#3F1A26"),
            panelColor = Color.parseColor("#1E0C12"),
            borderColor = Color.parseColor("#881337")
        ),
        ThemePreset(
            id = "emerald_glass",
            name = "Emerald Glass",
            bgColor = Color.parseColor("#030E0A"),
            keyColor = Color.parseColor("#10251E"),
            keyFnColor = Color.parseColor("#0B1914"),
            keyPressedColor = Color.parseColor("#1E4638"),
            accentColor = Color.parseColor("#10B981"),
            textColor = Color.parseColor("#ECFDF5"),
            suggestionColor = Color.parseColor("#A7F3D0"),
            dividerColor = Color.parseColor("#1A3D31"),
            panelColor = Color.parseColor("#0A1D16"),
            borderColor = Color.parseColor("#065F46")
        ),
        ThemePreset(
            id = "warm_amber",
            name = "Warm Amber",
            bgColor = Color.parseColor("#0D0904"),
            keyColor = Color.parseColor("#241B10"),
            keyFnColor = Color.parseColor("#19120A"),
            keyPressedColor = Color.parseColor("#45331C"),
            accentColor = Color.parseColor("#F59E0B"),
            textColor = Color.parseColor("#FFFBEB"),
            suggestionColor = Color.parseColor("#FDE68A"),
            dividerColor = Color.parseColor("#3A2B18"),
            panelColor = Color.parseColor("#1B140A"),
            borderColor = Color.parseColor("#92400E")
        ),
        ThemePreset(
            id = "minimal_light",
            name = "Minimal Light",
            bgColor = Color.parseColor("#E2E8F0"),
            keyColor = Color.parseColor("#FFFFFF"),
            keyFnColor = Color.parseColor("#CBD5E1"),
            keyPressedColor = Color.parseColor("#C7D2FE"),
            accentColor = Color.parseColor("#4F46E5"),
            textColor = Color.parseColor("#0F172A"),
            suggestionColor = Color.parseColor("#1E293B"),
            dividerColor = Color.parseColor("#94A3B8"),
            panelColor = Color.parseColor("#F8FAFC"),
            borderColor = Color.parseColor("#CBD5E1"),
            isLight = true
        )
    )

    val accentSwatches: List<Pair<String, Int>> = listOf(
        "Indigo" to Color.parseColor("#5B6EF5"),
        "Violet" to Color.parseColor("#9333EA"),
        "Cyan" to Color.parseColor("#06B6D4"),
        "Rose" to Color.parseColor("#E11D48"),
        "Emerald" to Color.parseColor("#10B981"),
        "Amber" to Color.parseColor("#F59E0B"),
        "Pink" to Color.parseColor("#EC4899"),
        "Slate" to Color.parseColor("#64748B")
    )

    private const val PREFS_NAME = "nexokey_theme_prefs"
    private const val PHOTO_FILE = "keyboard_bg.jpg"

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    private fun photoFile(context: Context): File =
        File(context.applicationContext.filesDir, PHOTO_FILE)

    fun load(context: Context): Config {
        val p = prefs(context)
        val photoExists = photoFile(context).exists()
        val rawLangs = p.getString("enabled_langs", null)
        val parsedLangs = rawLangs
            ?.split(",")
            ?.map { it.trim() }
            ?.filter { it.isNotEmpty() }
            ?.takeIf { it.isNotEmpty() }
            ?: MultilingualEngine.defaultEnabledIds.toList()
        return Config(
            presetId = p.getString("preset_id", "oled_indigo") ?: "oled_indigo",
            accentOverride = p.getInt("accent_override", 0),
            keyOpacityPercent = p.getInt("key_opacity", if (photoExists) 78 else 100).coerceIn(20, 100),
            bgDimPercent = p.getInt("bg_dim", 55).coerceIn(0, 85),
            showKeyBorders = p.getBoolean("key_borders", false),
            heightMode = p.getInt("height_mode", 1).coerceIn(0, 2),
            hasPhoto = photoExists,
            autoCorrect = p.getBoolean("auto_correct", true),
            autocorrectLevel = p.getInt(
                "autocorrect_level",
                if (p.getBoolean("auto_correct", true)) 1 else 0
            ).coerceIn(0, 2),
            autoCapitalize = p.getBoolean("auto_capitalize", true),
            haptics = p.getBoolean("haptics", true),
            hapticStrength = p.getInt(
                "haptic_strength",
                if (p.getBoolean("haptics", true)) 1 else 0
            ).coerceIn(0, 2),
            showNumberRow = p.getBoolean("show_number_row", true),
            showToolbarLabels = p.getBoolean("show_toolbar_labels", true),
            doubleSpacePeriod = p.getBoolean("double_space_period", true),
            keyPopupPreview = p.getBoolean("key_popup_preview", true),
            autoSpaceSuggestion = p.getBoolean("auto_space_suggestion", true),
            defaultOneHanded = p.getInt("default_one_handed", 0).coerceIn(0, 2),
            enabledLanguages = parsedLangs,
            translateFrom = p.getString("translate_from", "English") ?: "English",
            translateTo = p.getString("translate_to", "Bangla") ?: "Bangla",
            version = p.getInt("version", 1)
        )
    }

    fun getVersion(context: Context): Int = prefs(context).getInt("version", 1)

    private fun bump(editor: android.content.SharedPreferences.Editor, context: Context) {
        val nextVer = getVersion(context) + 1
        editor.putInt("version", nextVer).apply()
    }

    fun setLanguageEnabled(context: Context, langId: String, enabled: Boolean) {
        val current = load(context).enabledLanguages.toMutableList()
        if (enabled) {
            if (!current.contains(langId)) current.add(langId)
        } else {
            if (current.size > 1) current.remove(langId)
        }
        val ordered = MultilingualEngine.Lang.values()
            .map { it.id }
            .filter { current.contains(it) }
        bump(prefs(context).edit().putString("enabled_langs", ordered.joinToString(",")), context)
    }

    fun setPreset(context: Context, presetId: String) {
        val e = prefs(context).edit()
            .putString("preset_id", presetId)
            .putInt("accent_override", 0)
        bump(e, context)
    }

    fun setAccentOverride(context: Context, color: Int) {
        bump(prefs(context).edit().putInt("accent_override", color), context)
    }

    fun setKeyOpacity(context: Context, percent: Int) {
        bump(prefs(context).edit().putInt("key_opacity", percent.coerceIn(20, 100)), context)
    }

    fun setBgDim(context: Context, percent: Int) {
        bump(prefs(context).edit().putInt("bg_dim", percent.coerceIn(0, 85)), context)
    }

    fun setShowKeyBorders(context: Context, show: Boolean) {
        bump(prefs(context).edit().putBoolean("key_borders", show), context)
    }

    fun setHeightMode(context: Context, mode: Int) {
        bump(prefs(context).edit().putInt("height_mode", mode.coerceIn(0, 2)), context)
    }

    fun setAutoCorrect(context: Context, enabled: Boolean) {
        val e = prefs(context).edit()
            .putBoolean("auto_correct", enabled)
            .putInt("autocorrect_level", if (enabled) 1 else 0)
        bump(e, context)
    }

    fun setAutocorrectLevel(context: Context, level: Int) {
        val clamped = level.coerceIn(0, 2)
        val e = prefs(context).edit()
            .putInt("autocorrect_level", clamped)
            .putBoolean("auto_correct", clamped > 0)
        bump(e, context)
    }

    fun setAutoCapitalize(context: Context, enabled: Boolean) {
        bump(prefs(context).edit().putBoolean("auto_capitalize", enabled), context)
    }

    fun setHaptics(context: Context, enabled: Boolean) {
        val e = prefs(context).edit()
            .putBoolean("haptics", enabled)
            .putInt("haptic_strength", if (enabled) 1 else 0)
        bump(e, context)
    }

    fun setHapticStrength(context: Context, strength: Int) {
        val clamped = strength.coerceIn(0, 2)
        val e = prefs(context).edit()
            .putInt("haptic_strength", clamped)
            .putBoolean("haptics", clamped > 0)
        bump(e, context)
    }

    fun setShowNumberRow(context: Context, show: Boolean) {
        bump(prefs(context).edit().putBoolean("show_number_row", show), context)
    }

    fun setShowToolbarLabels(context: Context, show: Boolean) {
        bump(prefs(context).edit().putBoolean("show_toolbar_labels", show), context)
    }

    fun setDoubleSpacePeriod(context: Context, enabled: Boolean) {
        bump(prefs(context).edit().putBoolean("double_space_period", enabled), context)
    }

    fun setKeyPopupPreview(context: Context, enabled: Boolean) {
        bump(prefs(context).edit().putBoolean("key_popup_preview", enabled), context)
    }

    fun setAutoSpaceSuggestion(context: Context, enabled: Boolean) {
        bump(prefs(context).edit().putBoolean("auto_space_suggestion", enabled), context)
    }

    fun setDefaultOneHanded(context: Context, mode: Int) {
        bump(prefs(context).edit().putInt("default_one_handed", mode.coerceIn(0, 2)), context)
    }

    fun resetPreferencesKeepKeys(context: Context) {
        val nextVer = getVersion(context) + 1
        prefs(context).edit()
            .putString("preset_id", "oled_indigo")
            .putInt("accent_override", 0)
            .putInt("key_opacity", if (photoFile(context).exists()) 78 else 100)
            .putInt("bg_dim", 55)
            .putBoolean("key_borders", false)
            .putInt("height_mode", 1)
            .putBoolean("auto_correct", true)
            .putInt("autocorrect_level", 1)
            .putBoolean("auto_capitalize", true)
            .putBoolean("haptics", true)
            .putInt("haptic_strength", 1)
            .putBoolean("show_number_row", true)
            .putBoolean("show_toolbar_labels", true)
            .putBoolean("double_space_period", true)
            .putBoolean("key_popup_preview", true)
            .putBoolean("auto_space_suggestion", true)
            .putInt("default_one_handed", 0)
            .putInt("version", nextVer)
            .apply()
    }

    fun setTranslatePair(context: Context, fromLang: String, toLang: String) {
        val e = prefs(context).edit()
            .putString("translate_from", fromLang)
            .putString("translate_to", toLang)
        bump(e, context)
    }

    /**
     * Safely decodes, downscales (max 1080x720), and persists a user-selected gallery photo
     * into private app storage so the keyboard loads it fast and never hits OOM errors.
     */
    fun savePhotoFromUri(context: Context, uri: Uri): Boolean {
        return try {
            val resolver = context.contentResolver
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return false

            val maxDim = 1080
            var sample = 1
            while (bounds.outWidth / sample > maxDim * 2 || bounds.outHeight / sample > maxDim * 2) {
                sample *= 2
            }

            val opts = BitmapFactory.Options().apply { inSampleSize = sample }
            val decoded = resolver.openInputStream(uri)?.use {
                BitmapFactory.decodeStream(it, null, opts)
            } ?: return false

            val scale = max(1f, max(decoded.width.toFloat() / 1080f, decoded.height.toFloat() / 720f))
            val targetW = (decoded.width / scale).roundToInt().coerceAtLeast(1)
            val targetH = (decoded.height / scale).roundToInt().coerceAtLeast(1)
            val finalBmp = if (scale > 1.05f) {
                Bitmap.createScaledBitmap(decoded, targetW, targetH, true).also {
                    if (it !== decoded) decoded.recycle()
                }
            } else {
                decoded
            }

            FileOutputStream(photoFile(context)).use { out ->
                finalBmp.compress(Bitmap.CompressFormat.JPEG, 86, out)
            }
            finalBmp.recycle()

            val e = prefs(context).edit()
            if (prefs(context).getInt("key_opacity", 100) > 85) {
                e.putInt("key_opacity", 78)
            }
            bump(e, context)
            true
        } catch (_: Exception) {
            false
        }
    }

    fun clearPhoto(context: Context) {
        try {
            val f = photoFile(context)
            if (f.exists()) f.delete()
        } catch (_: Exception) {
        }
        val e = prefs(context).edit().putInt("key_opacity", 100)
        bump(e, context)
    }

    fun loadPhotoBitmap(context: Context): Bitmap? {
        val f = photoFile(context)
        if (!f.exists()) return null
        return try {
            BitmapFactory.decodeFile(f.absolutePath)
        } catch (_: Exception) {
            null
        }
    }

    fun applyAlpha(color: Int, opacityPercent: Int): Int {
        val a = (opacityPercent.coerceIn(0, 100) * 255f / 100f).roundToInt()
        return Color.argb(a, Color.red(color), Color.green(color), Color.blue(color))
    }

    fun lightenColor(color: Int, factor: Float = 0.16f): Int {
        val r = (Color.red(color) + (255 - Color.red(color)) * factor).roundToInt().coerceIn(0, 255)
        val g = (Color.green(color) + (255 - Color.green(color)) * factor).roundToInt().coerceIn(0, 255)
        val b = (Color.blue(color) + (255 - Color.blue(color)) * factor).roundToInt().coerceIn(0, 255)
        return Color.rgb(r, g, b)
    }
}
