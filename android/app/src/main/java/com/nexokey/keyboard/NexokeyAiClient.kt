package com.nexokey.keyboard

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

object NexokeyAiClient {
    suspend fun transformText(
        config: KeystoreConfig,
        systemPrompt: String,
        userText: String,
        temperature: Double = 0.4
    ): Result<String> = withContext(Dispatchers.IO) {
        val apiKey = config.getApiKey()
        if (apiKey.isBlank()) {
            return@withContext Result.failure(
                IllegalStateException("NO_API_KEY")
            )
        }
        try {
            val url = URL(config.getBaseUrl())
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 10000
                readTimeout = 15000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Authorization", "Bearer $apiKey")
            }
            val body = JSONObject().apply {
                put("model", config.getModel())
                put("temperature", temperature)
                put("messages", JSONArray().apply {
                    put(JSONObject().put("role", "system").put("content", systemPrompt))
                    put(JSONObject().put("role", "user").put("content", userText))
                })
            }
            OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val raw = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (code !in 200..299) {
                val friendly = parseErrorMessage(code, raw)
                return@withContext Result.failure(RuntimeException(friendly))
            }
            val parsed = JSONObject(raw)
            val content = parsed.getJSONArray("choices")
                .getJSONObject(0)
                .getJSONObject("message")
                .getString("content")
            val cleaned = MultilingualEngine.cleanAiOutput(content)
            Result.success(cleaned.ifBlank { content.trim() })
        } catch (e: Exception) {
            val msg = (e.message ?: "Network error").lineSequence().firstOrNull().orEmpty().take(90)
            Result.failure(RuntimeException(msg.ifBlank { "AI request failed." }))
        }
    }

    private fun parseErrorMessage(code: Int, raw: String): String {
        val extracted = try {
            val obj = JSONObject(raw)
            obj.optJSONObject("error")?.optString("message").orEmpty()
                .ifBlank { obj.optString("message").orEmpty() }
        } catch (_: Exception) {
            ""
        }
        val clean = extracted.replace(Regex("\\s+"), " ").trim().take(85)
        return when {
            code == 401 || code == 403 -> "Invalid API key ($code). Check NEXOKEY Settings."
            code == 404 -> "Model not found ($code). Check model name in Settings."
            code == 429 -> "Rate limit reached ($code). Try again in a moment."
            clean.isNotEmpty() -> "AI ($code): $clean"
            else -> "AI error ($code). Check Settings & internet."
        }
    }
}
