package com.nexokey.keyboard

import android.content.ClipDescription
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import androidx.core.content.FileProvider
import androidx.core.view.inputmethod.EditorInfoCompat
import androidx.core.view.inputmethod.InputConnectionCompat
import androidx.core.view.inputmethod.InputContentInfoCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * Handles real native Android rich media inside InputMethodService:
 * - Built-in English & Bangla PNG stickers rendered to cacheDir/stickers/ and sent via
 *   FileProvider + InputConnectionCompat.commitContent() (with text fallback).
 * - Optional real GIPHY search/trending GIFs when the user supplies a free GIPHY API key
 *   (stored encrypted in Android Keystore via KeystoreConfig).
 */
object RichMediaHelper {
    data class GifItem(
        val id: String,
        val title: String,
        val previewUrl: String,
        val fullUrl: String
    )

    private const val AUTHORITY_SUFFIX = ".fileprovider"

    fun sendBuiltInSticker(
        context: Context,
        ic: InputConnection?,
        editorInfo: EditorInfo?,
        sticker: EmojiCatalog.StickerDef
    ): Boolean {
        if (ic == null) return false
        val acceptsPng = supportsMimeType(editorInfo, "image/png") || supportsMimeType(editorInfo, "image/*")
        if (acceptsPng && editorInfo != null) {
            val file = ensureStickerPng(context, sticker)
            if (file != null) {
                val authority = context.packageName + AUTHORITY_SUFFIX
                val uri: Uri = FileProvider.getUriForFile(context, authority, file)
                val info = InputContentInfoCompat(
                    uri,
                    ClipDescription(sticker.text, arrayOf("image/png")),
                    null
                )
                val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N_MR1) {
                    InputConnectionCompat.INPUT_CONTENT_GRANT_READ_URI_PERMISSION
                } else {
                    0
                }
                val ok = InputConnectionCompat.commitContent(ic, editorInfo, info, flags, null)
                if (ok) return true
            }
        }
        // Honest fallback when the target app does not accept rich image stickers
        ic.commitText("${sticker.emoji} ${sticker.text} ", 1)
        return false
    }

    private fun supportsMimeType(info: EditorInfo?, mime: String): Boolean {
        if (info == null) return false
        val mimes = EditorInfoCompat.getContentMimeTypes(info)
        return mimes.any { it.equals(mime, ignoreCase = true) || it == "*/*" }
    }

    fun renderStickerBitmap(sticker: EmojiCatalog.StickerDef, width: Int = 360, height: Int = 220): Bitmap {
        val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)

        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                0f, 0f, width.toFloat(), height.toFloat(),
                Color.parseColor(sticker.colorStart),
                Color.parseColor(sticker.colorEnd),
                Shader.TileMode.CLAMP
            )
        }
        val rect = RectF(10f, 10f, width - 10f, height - 10f)
        canvas.drawRoundRect(rect, 38f, 38f, bgPaint)

        val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 4f
            color = Color.argb(120, 255, 255, 255)
        }
        canvas.drawRoundRect(rect, 38f, 38f, strokePaint)

        val emojiPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            textSize = 78f
        }
        canvas.drawText(sticker.emoji, width / 2f, 102f, emojiPaint)

        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            textSize = when {
                sticker.text.length > 14 -> 26f
                sticker.text.length > 10 -> 32f
                else -> 38f
            }
            setShadowLayer(8f, 0f, 3f, Color.argb(150, 0, 0, 0))
        }
        canvas.drawText(sticker.text, width / 2f, 172f, textPaint)
        return bmp
    }

    private fun ensureStickerPng(context: Context, sticker: EmojiCatalog.StickerDef): File? {
        return try {
            val dir = File(context.cacheDir, "stickers")
            if (!dir.exists()) dir.mkdirs()
            val file = File(dir, "nx_${sticker.id}.png")
            if (!file.exists() || file.length() == 0L) {
                val bmp = renderStickerBitmap(sticker)
                FileOutputStream(file).use { out ->
                    bmp.compress(Bitmap.CompressFormat.PNG, 95, out)
                }
                bmp.recycle()
            }
            file
        } catch (_: Exception) {
            null
        }
    }

    suspend fun fetchGifs(
        apiKey: String,
        query: String
    ): Result<List<GifItem>> = withContext(Dispatchers.IO) {
        if (apiKey.isBlank()) {
            return@withContext Result.failure(IllegalStateException("Add a free GIPHY API key in NEXOKEY Settings."))
        }
        try {
            val endpoint = if (query.isBlank()) {
                "https://api.giphy.com/v1/gifs/trending?api_key=${URLEncoder.encode(apiKey, "UTF-8")}&limit=16&rating=g"
            } else {
                "https://api.giphy.com/v1/gifs/search?api_key=${URLEncoder.encode(apiKey, "UTF-8")}&q=${URLEncoder.encode(query, "UTF-8")}&limit=16&rating=g"
            }
            val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8000
                readTimeout = 10000
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val raw = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (code !in 200..299) {
                return@withContext Result.failure(RuntimeException("GIF service returned $code"))
            }
            val data = JSONObject(raw).getJSONArray("data")
            val list = ArrayList<GifItem>(data.length())
            for (i in 0 until data.length()) {
                val obj = data.getJSONObject(i)
                val images = obj.getJSONObject("images")
                val preview = images.optJSONObject("fixed_width_small")?.optString("url").orEmpty()
                val full = images.optJSONObject("fixed_width")?.optString("url")
                    ?: images.optJSONObject("original")?.optString("url").orEmpty()
                if (full.isNotBlank()) {
                    list.add(
                        GifItem(
                            id = obj.optString("id"),
                            title = obj.optString("title", "GIF"),
                            previewUrl = preview.ifBlank { full },
                            fullUrl = full
                        )
                    )
                }
            }
            Result.success(list)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun downloadAndSendGif(
        context: Context,
        ic: InputConnection?,
        editorInfo: EditorInfo?,
        gif: GifItem
    ): Boolean {
        if (ic == null) return false
        val acceptsGif = supportsMimeType(editorInfo, "image/gif") || supportsMimeType(editorInfo, "image/*")
        if (acceptsGif && editorInfo != null) {
            val file = withContext(Dispatchers.IO) {
                try {
                    val dir = File(context.cacheDir, "gifs")
                    if (!dir.exists()) dir.mkdirs()
                    val f = File(dir, "nx_${gif.id}.gif")
                    if (!f.exists() || f.length() == 0L) {
                        val conn = (URL(gif.fullUrl).openConnection() as HttpURLConnection).apply {
                            connectTimeout = 8000
                            readTimeout = 15000
                        }
                        conn.inputStream.use { input ->
                            FileOutputStream(f).use { output -> input.copyTo(output) }
                        }
                    }
                    f
                } catch (_: Exception) {
                    null
                }
            }
            if (file != null) {
                val uri = FileProvider.getUriForFile(context, context.packageName + AUTHORITY_SUFFIX, file)
                val info = InputContentInfoCompat(
                    uri,
                    ClipDescription(gif.title, arrayOf("image/gif")),
                    null
                )
                val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N_MR1) {
                    InputConnectionCompat.INPUT_CONTENT_GRANT_READ_URI_PERMISSION
                } else {
                    0
                }
                if (InputConnectionCompat.commitContent(ic, editorInfo, info, flags, null)) {
                    return true
                }
            }
        }
        // Fallback when target app blocks rich GIF insertion
        ic.commitText("${gif.fullUrl} ", 1)
        return false
    }
}
