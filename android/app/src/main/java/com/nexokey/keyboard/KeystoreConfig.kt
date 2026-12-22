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

    fun saveApiKey(key: String) = prefs.edit().putString("ai_api_key", key.trim()).apply()
    fun getApiKey(): String = prefs.getString("ai_api_key", "") ?: ""
    fun saveBaseUrl(url: String) = prefs.edit().putString("ai_base_url", url.trim()).apply()
    fun getBaseUrl(): String =
        prefs.getString("ai_base_url", "https://api.openai.com/v1/chat/completions")
            ?: "https://api.openai.com/v1/chat/completions"
    fun saveModel(model: String) = prefs.edit().putString("ai_model", model.trim()).apply()
    fun getModel(): String = prefs.getString("ai_model", "gpt-4o-mini") ?: "gpt-4o-mini"
    fun clearKey() = prefs.edit().remove("ai_api_key").apply()

    fun saveGiphyApiKey(key: String) = prefs.edit().putString("giphy_api_key", key.trim()).apply()
    fun getGiphyApiKey(): String = prefs.getString("giphy_api_key", "") ?: ""
    fun clearGiphyApiKey() = prefs.edit().remove("giphy_api_key").apply()
}
