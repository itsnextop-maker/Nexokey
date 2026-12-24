package com.nexokey.keyboard

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

class KeystoreConfig(context: Context) {
    private val masterKey = MasterKey.Builder(context)
        .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
        .build()

    private val prefs = EncryptedSharedPreferences.create(
        context,
        "nexokey_secure_prefs",
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
    )

    companion object {
        const val DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
        const val DEFAULT_MODEL = "gemini-3.5-flash-lite"
    }

    fun saveApiKey(key: String) = prefs.edit().putString("ai_api_key", key.trim()).apply()
    fun getApiKey(): String = prefs.getString("ai_api_key", "") ?: ""
    fun saveBaseUrl(url: String) = prefs.edit().putString("ai_base_url", url.trim().ifEmpty { DEFAULT_BASE_URL }).apply()
    fun getBaseUrl(): String {
        val saved = prefs.getString("ai_base_url", DEFAULT_BASE_URL)?.trim().orEmpty()
        return if (saved.isEmpty() || saved == "https://api.openai.com/v1/chat/completions") {
            DEFAULT_BASE_URL
        } else {
            saved
        }
    }
    fun saveModel(model: String) = prefs.edit().putString("ai_model", model.trim().ifEmpty { DEFAULT_MODEL }).apply()
    fun getModel(): String {
        val saved = prefs.getString("ai_model", DEFAULT_MODEL)?.trim().orEmpty()
        return if (saved.isEmpty() || saved == "gpt-4o-mini") {
            DEFAULT_MODEL
        } else {
            saved
        }
    }
    fun resetAiDefaults() = prefs.edit()
        .putString("ai_base_url", DEFAULT_BASE_URL)
        .putString("ai_model", DEFAULT_MODEL)
        .apply()
    fun clearKey() = prefs.edit().remove("ai_api_key").apply()

    fun saveGiphyApiKey(key: String) = prefs.edit().putString("giphy_api_key", key.trim()).apply()
    fun getGiphyApiKey(): String = prefs.getString("giphy_api_key", "") ?: ""
    fun clearGiphyApiKey() = prefs.edit().remove("giphy_api_key").apply()
}
