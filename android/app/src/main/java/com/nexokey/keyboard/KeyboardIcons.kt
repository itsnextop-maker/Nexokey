package com.nexokey.keyboard

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.Drawable

/**
 * Crisp resolution-independent vector Drawables for the NEXOKEY toolbar and keycaps.
 * Replaces mismatched system emoji glyphs so the keyboard looks cohesive, sharp, and flagship.
 */
object KeyboardIcons {
    enum class Icon {
        AUTO_FIX,
        TONE,
        AI_CHAT,
        TRANSLATE,
        EMOJI,
        CLIPBOARD,
        MORE,
        MIC,
        GLOBE,
        SHIFT,
        SHIFT_LOCK,
        BACKSPACE,
        ENTER,
        CLOSE,
        HIDE_KB
    }

    fun create(icon: Icon, color: Int, sizePx: Int): Drawable {
        return object : Drawable() {
            private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                this.color = color
                style = Paint.Style.STROKE
                strokeCap = Paint.Cap.ROUND
                strokeJoin = Paint.Join.ROUND
            }
            private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                this.color = color
                style = Paint.Style.FILL
            }

            override fun getIntrinsicWidth(): Int = sizePx
            override fun getIntrinsicHeight(): Int = sizePx

            override fun setAlpha(alpha: Int) {
                strokePaint.alpha = alpha
                fillPaint.alpha = alpha
            }

            override fun setColorFilter(cf: ColorFilter?) {
                strokePaint.colorFilter = cf
                fillPaint.colorFilter = cf
            }

            @Deprecated("Deprecated in Java")
            override fun getOpacity(): Int = PixelFormat.TRANSLUCENT

            override fun draw(canvas: Canvas) {
                val b = bounds
                val s = minOf(b.width(), b.height()).toFloat()
                if (s <= 0f) return
                val ox = b.left + (b.width() - s) / 2f
                val oy = b.top + (b.height() - s) / 2f

                canvas.save()
                canvas.translate(ox, oy)
                val sw = (s * 0.085f).coerceAtLeast(2f)
                strokePaint.strokeWidth = sw

                fun px(v: Float) = v * s

                when (icon) {
                    Icon.AUTO_FIX -> {
                        // Circular refresh arrow with "A" inside
                        val r = RectF(px(0.18f), px(0.18f), px(0.82f), px(0.82f))
                        canvas.drawArc(r, -40f, 290f, false, strokePaint)
                        val arrow = Path().apply {
                            moveTo(px(0.70f), px(0.18f))
                            lineTo(px(0.82f), px(0.32f))
                            lineTo(px(0.64f), px(0.34f))
                        }
                        canvas.drawPath(arrow, strokePaint)
                        val aPath = Path().apply {
                            moveTo(px(0.39f), px(0.65f))
                            lineTo(px(0.50f), px(0.36f))
                            lineTo(px(0.61f), px(0.65f))
                            moveTo(px(0.43f), px(0.56f))
                            lineTo(px(0.57f), px(0.56f))
                        }
                        canvas.drawPath(aPath, strokePaint)
                    }

                    Icon.TONE -> {
                        // Dual sparkles icon
                        drawStar4(canvas, px(0.44f), px(0.54f), px(0.28f), fillPaint)
                        drawStar4(canvas, px(0.74f), px(0.26f), px(0.15f), fillPaint)
                    }

                    Icon.AI_CHAT -> {
                        // Rounded chat bubble with sparkle dot
                        val bubble = RectF(px(0.16f), px(0.20f), px(0.84f), px(0.70f))
                        canvas.drawRoundRect(bubble, px(0.16f), px(0.16f), strokePaint)
                        val tail = Path().apply {
                            moveTo(px(0.30f), px(0.70f))
                            lineTo(px(0.24f), px(0.84f))
                            lineTo(px(0.46f), px(0.70f))
                        }
                        canvas.drawPath(tail, strokePaint)
                        drawStar4(canvas, px(0.50f), px(0.45f), px(0.13f), fillPaint)
                    }

                    Icon.TRANSLATE -> {
                        // Clean "A" + cross-script strokes
                        val path = Path().apply {
                            moveTo(px(0.18f), px(0.76f))
                            lineTo(px(0.38f), px(0.24f))
                            lineTo(px(0.58f), px(0.76f))
                            moveTo(px(0.25f), px(0.58f))
                            lineTo(px(0.51f), px(0.58f))
                            moveTo(px(0.62f), px(0.34f))
                            lineTo(px(0.86f), px(0.34f))
                            moveTo(px(0.74f), px(0.24f))
                            lineTo(px(0.74f), px(0.34f))
                            moveTo(px(0.82f), px(0.34f))
                            cubicTo(px(0.80f), px(0.54f), px(0.70f), px(0.66f), px(0.60f), px(0.72f))
                            moveTo(px(0.66f), px(0.46f))
                            lineTo(px(0.84f), px(0.72f))
                        }
                        canvas.drawPath(path, strokePaint)
                    }

                    Icon.EMOJI -> {
                        canvas.drawCircle(px(0.50f), px(0.50f), px(0.34f), strokePaint)
                        canvas.drawCircle(px(0.38f), px(0.42f), px(0.045f), fillPaint)
                        canvas.drawCircle(px(0.62f), px(0.42f), px(0.045f), fillPaint)
                        val smile = RectF(px(0.34f), px(0.38f), px(0.66f), px(0.68f))
                        canvas.drawArc(smile, 20f, 140f, false, strokePaint)
                    }

                    Icon.CLIPBOARD -> {
                        val body = RectF(px(0.24f), px(0.24f), px(0.76f), px(0.84f))
                        canvas.drawRoundRect(body, px(0.09f), px(0.09f), strokePaint)
                        val clip = RectF(px(0.38f), px(0.15f), px(0.62f), px(0.30f))
                        canvas.drawRoundRect(clip, px(0.05f), px(0.05f), fillPaint)
                        canvas.drawLine(px(0.35f), px(0.46f), px(0.65f), px(0.46f), strokePaint)
                        canvas.drawLine(px(0.35f), px(0.60f), px(0.65f), px(0.60f), strokePaint)
                        canvas.drawLine(px(0.35f), px(0.72f), px(0.55f), px(0.72f), strokePaint)
                    }

                    Icon.MORE -> {
                        canvas.drawCircle(px(0.26f), px(0.50f), px(0.075f), fillPaint)
                        canvas.drawCircle(px(0.50f), px(0.50f), px(0.075f), fillPaint)
                        canvas.drawCircle(px(0.74f), px(0.50f), px(0.075f), fillPaint)
                    }

                    Icon.MIC -> {
                        val cap = RectF(px(0.36f), px(0.16f), px(0.64f), px(0.56f))
                        canvas.drawRoundRect(cap, px(0.14f), px(0.14f), fillPaint)
                        val cradle = RectF(px(0.26f), px(0.32f), px(0.74f), px(0.68f))
                        canvas.drawArc(cradle, 0f, 180f, false, strokePaint)
                        canvas.drawLine(px(0.50f), px(0.68f), px(0.50f), px(0.84f), strokePaint)
                        canvas.drawLine(px(0.36f), px(0.84f), px(0.64f), px(0.84f), strokePaint)
                    }

                    Icon.GLOBE -> {
                        canvas.drawCircle(px(0.50f), px(0.50f), px(0.34f), strokePaint)
                        canvas.drawOval(RectF(px(0.33f), px(0.16f), px(0.67f), px(0.84f)), strokePaint)
                        canvas.drawLine(px(0.17f), px(0.50f), px(0.83f), px(0.50f), strokePaint)
                    }

                    Icon.SHIFT, Icon.SHIFT_LOCK -> {
                        val p = Path().apply {
                            moveTo(px(0.50f), px(0.18f))
                            lineTo(px(0.82f), px(0.52f))
                            lineTo(px(0.64f), px(0.52f))
                            lineTo(px(0.64f), px(0.76f))
                            lineTo(px(0.36f), px(0.76f))
                            lineTo(px(0.36f), px(0.52f))
                            lineTo(px(0.18f), px(0.52f))
                            close()
                        }
                        if (icon == Icon.SHIFT_LOCK) {
                            canvas.drawPath(p, fillPaint)
                            canvas.drawLine(px(0.32f), px(0.86f), px(0.68f), px(0.86f), strokePaint)
                        } else {
                            canvas.drawPath(p, strokePaint)
                        }
                    }

                    Icon.BACKSPACE -> {
                        val p = Path().apply {
                            moveTo(px(0.14f), px(0.50f))
                            lineTo(px(0.34f), px(0.24f))
                            lineTo(px(0.86f), px(0.24f))
                            lineTo(px(0.86f), px(0.76f))
                            lineTo(px(0.34f), px(0.76f))
                            close()
                        }
                        canvas.drawPath(p, strokePaint)
                        canvas.drawLine(px(0.46f), px(0.39f), px(0.68f), px(0.61f), strokePaint)
                        canvas.drawLine(px(0.68f), px(0.39f), px(0.46f), px(0.61f), strokePaint)
                    }

                    Icon.ENTER -> {
                        val p = Path().apply {
                            moveTo(px(0.80f), px(0.26f))
                            lineTo(px(0.80f), px(0.58f))
                            lineTo(px(0.22f), px(0.58f))
                            moveTo(px(0.38f), px(0.40f))
                            lineTo(px(0.20f), px(0.58f))
                            lineTo(px(0.38f), px(0.76f))
                        }
                        canvas.drawPath(p, strokePaint)
                    }

                    Icon.CLOSE -> {
                        canvas.drawLine(px(0.26f), px(0.26f), px(0.74f), px(0.74f), strokePaint)
                        canvas.drawLine(px(0.74f), px(0.26f), px(0.26f), px(0.74f), strokePaint)
                    }

                    Icon.HIDE_KB -> {
                        val chevron = Path().apply {
                            moveTo(px(0.22f), px(0.36f))
                            lineTo(px(0.50f), px(0.66f))
                            lineTo(px(0.78f), px(0.36f))
                        }
                        canvas.drawPath(chevron, strokePaint)
                    }
                }
                canvas.restore()
            }

            private fun drawStar4(canvas: Canvas, cx: Float, cy: Float, r: Float, paint: Paint) {
                val p = Path().apply {
                    moveTo(cx, cy - r)
                    quadTo(cx, cy, cx + r, cy)
                    quadTo(cx, cy, cx, cy + r)
                    quadTo(cx, cy, cx - r, cy)
                    quadTo(cx, cy, cx, cy - r)
                    close()
                }
                canvas.drawPath(p, paint)
            }
        }
    }

    fun isLightColor(color: Int): Boolean {
        val lum = (0.299 * Color.red(color) + 0.587 * Color.green(color) + 0.114 * Color.blue(color)) / 255.0
        return lum > 0.65
    }
}
