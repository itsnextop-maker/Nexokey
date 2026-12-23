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
                return@withContext Result.failure(RuntimeException("AI error ($code): $raw"))
            }
            val parsed = JSONObject(raw)
            val content = parsed.getJSONArray("choices")
                .getJSONObject(0)
                .getJSONObject("message")
                .getString("content")
            val cleaned = MultilingualEngine.cleanAiOutput(content)
            Result.success(cleaned.ifBlank { content.trim() })
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
