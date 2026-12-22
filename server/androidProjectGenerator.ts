/**
 * Pure-TypeScript ZIP archive builder (STORE method, CRC-32 verified)
 * Generates a real, downloadable Android Studio / Gradle project ZIP
 * with a GitHub Actions workflow that compiles an installable debug APK.
 */

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(files: Array<{ path: string; content: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.path, 'utf8');
    const dataBuf = Buffer.from(file.content, 'utf8');
    const crc = crc32(dataBuf);
    const size = dataBuf.length;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5821, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5821, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += 30 + nameBuf.length + size;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export function generateAndroidProjectZip(): Buffer {
  const files: Array<{ path: string; content: string }> = [
    {
      path: 'NEXOKEY-Android/README_BUILD_APK.md',
      content: `# NEXOKEY Android Keyboard — Real APK Build Guide

This is a real native Android Kotlin \`InputMethodService\` keyboard project designed to work system-wide inside Instagram, WhatsApp, Messenger, Chrome, and every Android app — just like Gboard or CleverType.

## Option 1: Build APK Automatically on GitHub (No PC Setup Required!)
1. Unzip this folder and create a new GitHub repository.
2. Upload all files inside \`NEXOKEY-Android/\` (including \`.github/workflows/build-apk.yml\`).
3. Open the **Actions** tab on GitHub — the **Build NEXOKEY APK** workflow runs automatically.
4. When it finishes (~2 minutes), download the **NEXOKEY-debug-apk** artifact, unzip it on your phone, and install \`app-debug.apk\`.

## Option 2: Build in Android Studio
1. Open \`NEXOKEY-Android/\` in Android Studio (JDK 17, Android SDK 34).
2. Wait for Gradle Sync.
3. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

## Enable NEXOKEY on Your Phone
1. Open the **NEXOKEY** app from your launcher.
2. Tap **1. Enable NEXOKEY in Settings** and toggle NEXOKEY on.
3. Tap **2. Switch Keyboard** and choose **NEXOKEY**.
4. Open Instagram / WhatsApp / Chrome and start typing!

## AI Toolbar Configuration
Open NEXOKEY Studio on your phone and enter your own API key (OpenAI-compatible or Gemini endpoint). Keys are encrypted locally using Android Keystore — never hardcoded in the APK. Ordinary English and Bangla typing works 100% offline.
`,
    },
    {
      path: 'NEXOKEY-Android/.github/workflows/build-apk.yml',
      content: `name: Build NEXOKEY APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout source
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Accept Android SDK licenses & install SDK 34
        run: |
          SDK_DIR="\${ANDROID_HOME:-\${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
          echo "sdk.dir=\$SDK_DIR" > local.properties
          echo "ANDROID_HOME=\$SDK_DIR" >> "\$GITHUB_ENV"
          yes | "\$SDK_DIR/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null 2>&1 || true
          "\$SDK_DIR/cmdline-tools/latest/bin/sdkmanager" "platforms;android-34" "build-tools;34.0.0"

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon --stacktrace

      - name: Upload NEXOKEY APK
        uses: actions/upload-artifact@v4
        with:
          name: NEXOKEY-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
          if-no-files-found: error
`,
    },
    {
      path: 'NEXOKEY-Android/settings.gradle.kts',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "NEXOKEY"
include(":app")
`,
    },
    {
      path: 'NEXOKEY-Android/build.gradle.kts',
      content: `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`,
    },
    {
      path: 'NEXOKEY-Android/gradle.properties',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
    },
    {
      path: 'NEXOKEY-Android/app/build.gradle.kts',
      content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.nexokey.keyboard"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.nexokey.keyboard"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
}
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/AndroidManifest.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.VIBRATE" />

    <application
        android:allowBackup="false"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.Dark.NoActionBar">

        <!-- NEXOKEY Setup / Studio Launcher Activity -->
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Real System-Wide Android InputMethodService -->
        <service
            android:name=".NexokeyInputMethodService"
            android:label="@string/ime_name"
            android:permission="android.permission.BIND_INPUT_METHOD"
            android:exported="true">
            <intent-filter>
                <action android:name="android.view.InputMethod" />
            </intent-filter>
            <meta-data
                android:name="android.view.im"
                android:resource="@xml/method" />
        </service>
    </application>
</manifest>
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/res/values/strings.xml',
      content: `<resources>
    <string name="app_name">NEXOKEY</string>
    <string name="ime_name">NEXOKEY AI Keyboard</string>
    <string name="subtype_en">English (United States)</string>
    <string name="subtype_bn">Bangla (বাংলা)</string>
</resources>
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/res/xml/method.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<input-method xmlns:android="http://schemas.android.com/apk/res/android"
    android:settingsActivity="com.nexokey.keyboard.MainActivity"
    android:supportsSwitchingToNextInputMethod="true">
    <subtype
        android:label="@string/subtype_en"
        android:imeSubtypeLocale="en_US"
        android:imeSubtypeMode="keyboard" />
    <subtype
        android:label="@string/subtype_bn"
        android:imeSubtypeLocale="bn_BD"
        android:imeSubtypeMode="keyboard" />
</input-method>
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/res/drawable/key_bg.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<selector xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:state_pressed="true">
        <shape android:shape="rectangle">
            <solid android:color="#313244" />
            <corners android:radius="9dp" />
        </shape>
    </item>
    <item>
        <shape android:shape="rectangle">
            <solid android:color="#1C1C20" />
            <corners android:radius="9dp" />
        </shape>
    </item>
</selector>
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/res/drawable/accent_bg.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#5B6EF5" />
    <corners android:radius="10dp" />
</shape>
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/java/com/nexokey/keyboard/SensitiveFieldGuard.kt',
      content: `package com.nexokey.keyboard

import android.text.InputType
import android.view.inputmethod.EditorInfo

object SensitiveFieldGuard {
    fun isSensitive(info: EditorInfo?): Boolean {
        if (info == null) return false
        val inputClass = info.inputType and InputType.TYPE_MASK_CLASS
        val variation = info.inputType and InputType.TYPE_MASK_VARIATION
        val isTextPassword = inputClass == InputType.TYPE_CLASS_TEXT && (
            variation == InputType.TYPE_TEXT_VARIATION_PASSWORD ||
            variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD ||
            variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD
        )
        val isNumPassword = inputClass == InputType.TYPE_CLASS_NUMBER &&
            variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD
        val noLearning = (info.imeOptions and EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING) != 0
        return isTextPassword || isNumPassword || noLearning
    }
}
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/java/com/nexokey/keyboard/BanglaPhoneticEngine.kt',
      content: `package com.nexokey.keyboard

object BanglaPhoneticEngine {
    private val exact = mapOf(
        "ami" to "আমি", "amar" to "আমার", "tumi" to "তুমি", "tomar" to "তোমার",
        "apni" to "আপনি", "bangla" to "বাংলা", "banglay" to "বাংলায়",
        "bangladesh" to "বাংলাদেশ", "kemon" to "কেমন", "acho" to "আছো",
        "achen" to "আছেন", "achi" to "আছি", "bhalo" to "ভালো", "valo" to "ভালো",
        "bhalobashi" to "ভালোবাসি", "dhonnobad" to "ধন্যবাদ", "kotha" to "কথা",
        "salam" to "সালাম", "nomoshkar" to "নমস্কার", "aaj" to "আজ", "kal" to "কাল",
        "shomoy" to "সময়", "bondhu" to "বন্ধু", "dhaka" to "ঢাকা", "gaan" to "গান",
        "gai" to "গাই", "desh" to "দেশ", "cha" to "চা", "bujhlam" to "বুঝলাম"
    )

    private val consonants = listOf(
        "chh" to "ছ", "sh" to "শ", "kh" to "খ", "gh" to "ঘ", "ch" to "চ",
        "jh" to "ঝ", "th" to "থ", "dh" to "ধ", "ph" to "ফ", "bh" to "ভ",
        "ng" to "ং", "k" to "ক", "g" to "গ", "j" to "জ", "t" to "ত",
        "d" to "দ", "n" to "ন", "p" to "প", "f" to "ফ", "b" to "ব",
        "v" to "ভ", "m" to "ম", "y" to "য", "r" to "র", "l" to "ল",
        "s" to "স", "h" to "হ"
    )

    private val vowels = listOf(
        Triple("oi", "ঐ", "ৈ"), Triple("ou", "ঔ", "ৌ"), Triple("aa", "আ", "া"),
        Triple("ee", "ঈ", "ী"), Triple("oo", "উ", "ু"), Triple("a", "আ", "া"),
        Triple("i", "ই", "ি"), Triple("u", "উ", "ু"), Triple("e", "এ", "ে"),
        Triple("o", "অ", "")
    )

    fun transliterate(raw: String): String {
        val lower = raw.lowercase()
        exact[lower]?.let { return it }
        var i = 0
        val out = StringBuilder()
        var afterCons = false
        while (i < raw.length) {
            val rest = lower.substring(i)
            val v = vowels.firstOrNull { rest.startsWith(it.first) }
            if (v != null) {
                out.append(if (afterCons) v.third else v.second)
                i += v.first.length
                afterCons = false
                continue
            }
            val c = consonants.firstOrNull { rest.startsWith(it.first) }
            if (c != null) {
                out.append(c.second)
                i += c.first.length
                afterCons = true
                continue
            }
            out.append(if (raw[i] == '.') '।' else raw[i])
            i++
            afterCons = false
        }
        return out.toString()
    }
}
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/java/com/nexokey/keyboard/KeystoreConfig.kt',
      content: `package com.nexokey.keyboard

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
}
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/java/com/nexokey/keyboard/NexokeyAiClient.kt',
      content: `package com.nexokey.keyboard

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
        userText: String
    ): Result<String> = withContext(Dispatchers.IO) {
        val apiKey = config.getApiKey()
        if (apiKey.isBlank()) {
            return@withContext Result.failure(
                IllegalStateException("Add your AI API key in the NEXOKEY app first.")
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
                .trim()
            Result.success(content)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/java/com/nexokey/keyboard/NexokeyInputMethodService.kt',
      content: `package com.nexokey.keyboard

import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.inputmethodservice.InputMethodService
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.Button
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
 * Toolbar: [Fix] [Tone] [Chat] [Translate] | [Emoji] [Clipboard] [...] [Voice]
 * 3-slot suggestion bar:  and  |  on  |  to
 * Number row + QWERTY / Bangla Phonetic / Symbols + indigo Enter key.
 */
class NexokeyInputMethodService : InputMethodService() {
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private lateinit var rootLayout: LinearLayout
    private lateinit var panelContainer: LinearLayout
    private lateinit var suggestionRow: LinearLayout
    private lateinit var keysContainer: LinearLayout
    private lateinit var secureConfig: KeystoreConfig

    private var isShifted = false
    private var isSymbols = false
    private var isBanglaPhonetic = false
    private var isSensitiveField = false
    private var phoneticBuffer = StringBuilder()

    override fun onCreate() {
        super.onCreate()
        secureConfig = KeystoreConfig(this)
    }

    override fun onDestroy() {
        super.onDestroy()
        serviceScope.cancel()
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        isSensitiveField = SensitiveFieldGuard.isSensitive(info)
        phoneticBuffer.clear()
        if (::keysContainer.isInitialized) {
            panelContainer.removeAllViews()
            renderSuggestions()
            renderKeys()
        }
    }

    override fun onCreateInputView(): View {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#020204"))
            setPadding(dp(4), dp(6), dp(4), dp(8))
        }

        rootLayout.addView(buildToolbar())

        panelContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        rootLayout.addView(panelContainer)

        suggestionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8), dp(6), dp(8), dp(6))
        }
        rootLayout.addView(suggestionRow)

        keysContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        rootLayout.addView(keysContainer)

        renderSuggestions()
        renderKeys()
        return rootLayout
    }

    private fun buildToolbar(): View {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(44)
            )
            setPadding(dp(4), dp(2), dp(4), dp(2))
        }

        val items: List<Triple<String, Boolean, () -> Unit>> = listOf(
            Triple("Fix", true) { runAiAction("Fix grammar, spelling, and punctuation only. Return only corrected text.") },
            Triple("Tone", true) { showToneBar() },
            Triple("AI", true) { runAiAction("Write a short helpful reply to this message. Return only the reply.") },
            Triple("文/A", true) {
                val target = if (isBanglaPhonetic) "English" else "Bangla"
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
                    setBackgroundColor(Color.parseColor("#2A2A34"))
                    layoutParams = LinearLayout.LayoutParams(dp(1), dp(22)).apply {
                        setMargins(dp(4), 0, dp(4), 0)
                    }
                })
            }
            val btn = Button(this).apply {
                text = label
                isAllCaps = false
                setTextColor(Color.WHITE)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label.length <= 2) 14f else 12f)
                typeface = Typeface.DEFAULT_BOLD
                setPadding(0, 0, 0, 0)
                background = if (isAccent) getDrawable(R.drawable.accent_bg) else null
                layoutParams = LinearLayout.LayoutParams(0, dp(36), 1f).apply {
                    setMargins(dp(3), 0, dp(3), 0)
                }
                setOnClickListener {
                    it.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                    onClick()
                }
            }
            bar.addView(btn)
        }
        return bar
    }

    private fun renderSuggestions() {
        suggestionRow.removeAllViews()
        val words = when {
            isSensitiveField -> listOf("Protected field — AI paused")
            isBanglaPhonetic && phoneticBuffer.isNotEmpty() -> {
                val bn = BanglaPhoneticEngine.transliterate(phoneticBuffer.toString())
                listOf(bn, phoneticBuffer.toString(), "বাংলা")
            }
            isBanglaPhonetic -> listOf("আমি", "কেমন", "ধন্যবাদ")
            else -> listOf("and", "on", "to")
        }

        words.forEachIndexed { idx, word ->
            if (idx > 0 && !isSensitiveField) {
                suggestionRow.addView(View(this).apply {
                    setBackgroundColor(Color.parseColor("#2A2A34"))
                    layoutParams = LinearLayout.LayoutParams(dp(1), dp(16))
                })
            }
            val tv = TextView(this).apply {
                text = word
                gravity = Gravity.CENTER
                setTextColor(if (isSensitiveField) Color.parseColor("#F59E0B") else Color.parseColor("#E4E4E7"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                layoutParams = LinearLayout.LayoutParams(0, dp(30), 1f)
                setOnClickListener {
                    if (!isSensitiveField) {
                        if (phoneticBuffer.isNotEmpty()) phoneticBuffer.clear()
                        currentInputConnection?.commitText("$word ", 1)
                        renderSuggestions()
                    }
                }
            }
            suggestionRow.addView(tv)
        }
    }

    private fun renderKeys() {
        keysContainer.removeAllViews()
        val rows = if (isSymbols) {
            listOf(
                listOf("1","2","3","4","5","6","7","8","9","0"),
                listOf("@","#","$","_","&","-","+","(",")","/"),
                listOf("*","\\"","'",":",";","!","?")
            )
        } else {
            listOf(
                listOf("1","2","3","4","5","6","7","8","9","0"),
                listOf("q","w","e","r","t","y","u","i","o","p"),
                listOf("a","s","d","f","g","h","j","k","l"),
                listOf("z","x","c","v","b","n","m")
            )
        }

        rows.forEachIndexed { rowIdx, keys ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
                ).apply { setMargins(0, dp(3), 0, dp(3)) }
            }
            if (!isSymbols && rowIdx == 2) {
                row.setPadding(dp(16), 0, dp(16), 0)
            }
            if (rowIdx == rows.lastIndex) {
                row.addView(makeKey(if (isShifted) "⇧" else "↑", 1.4f) {
                    isShifted = !isShifted
                    renderKeys()
                })
            }
            for (k in keys) {
                val label = if (!isSymbols && isShifted && k.length == 1 && k[0].isLetter()) k.uppercase() else k
                row.addView(makeKey(label, 1f) { commitKey(label) })
            }
            if (rowIdx == rows.lastIndex) {
                row.addView(makeKey("⌫", 1.4f) { handleBackspace() })
            }
            keysContainer.addView(row)
        }

        val bottom = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(48)
            ).apply { setMargins(0, dp(3), 0, 0) }
        }
        bottom.addView(makeKey(if (isSymbols) "ABC" else "?123", 1.2f) {
            isSymbols = !isSymbols
            renderKeys()
        })
        bottom.addView(makeKey(",", 0.7f) { commitKey(",") })
        bottom.addView(makeKey("🌐", 0.9f) {
            flushPhonetic(false)
            isBanglaPhonetic = !isBanglaPhonetic
            renderSuggestions()
            Toast.makeText(this, if (isBanglaPhonetic) "Bangla Phonetic" else "English (US)", Toast.LENGTH_SHORT).show()
        })
        bottom.addView(makeKey(if (isBanglaPhonetic) "বাংলা Phonetic" else "English (United States)", 3.8f) {
            if (phoneticBuffer.isNotEmpty()) flushPhonetic(true) else currentInputConnection?.commitText(" ", 1)
        })
        bottom.addView(makeKey(if (isBanglaPhonetic) "।" else ".", 0.7f) {
            flushPhonetic(false)
            currentInputConnection?.commitText(if (isBanglaPhonetic) "।" else ".", 1)
        })
        bottom.addView(makeKey("↵", 1.4f, accent = true) {
            flushPhonetic(false)
            sendDefaultEditorAction(true)
        })
        keysContainer.addView(bottom)
    }

    private fun makeKey(label: String, weight: Float, accent: Boolean = false, onClick: () -> Unit): Button {
        return Button(this).apply {
            text = label
            isAllCaps = false
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label.length > 3) 12f else 18f)
            background = getDrawable(if (accent) R.drawable.accent_bg else R.drawable.key_bg)
            setPadding(0, 0, 0, 0)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, weight).apply {
                setMargins(dp(2), 0, dp(2), 0)
            }
            setOnClickListener {
                it.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                onClick()
            }
        }
    }

    private fun commitKey(k: String) {
        if (isBanglaPhonetic && !isSymbols && !isSensitiveField && k.length == 1 && k[0].isLetter()) {
            phoneticBuffer.append(k)
            renderSuggestions()
            return
        }
        currentInputConnection?.commitText(k, 1)
        if (isShifted) {
            isShifted = false
            renderKeys()
        }
    }

    private fun flushPhonetic(addSpace: Boolean) {
        if (phoneticBuffer.isEmpty()) return
        val converted = BanglaPhoneticEngine.transliterate(phoneticBuffer.toString())
        currentInputConnection?.commitText(if (addSpace) "$converted " else converted, 1)
        phoneticBuffer.clear()
        renderSuggestions()
    }

    private fun handleBackspace() {
        if (phoneticBuffer.isNotEmpty()) {
            phoneticBuffer.deleteCharAt(phoneticBuffer.length - 1)
            renderSuggestions()
            return
        }
        val ic = currentInputConnection ?: return
        val selected = ic.getSelectedText(0)
        if (TextUtils.isEmpty(selected)) ic.deleteSurroundingText(1, 0) else ic.commitText("", 1)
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
            setBackgroundColor(Color.parseColor("#111322"))
            setPadding(dp(10), dp(8), dp(10), dp(8))
        }
        val tv = TextView(this).apply {
            text = message
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val applyBtn = Button(this).apply {
            text = "Apply"
            isAllCaps = false
            setTextColor(Color.WHITE)
            background = getDrawable(R.drawable.accent_bg)
            setOnClickListener { onApply() }
        }
        row.addView(tv)
        row.addView(applyBtn)
        panelContainer.addView(row)
    }

    private fun showToneBar() {
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this)
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }
        val tones = listOf("Professional", "Casual", "Formal", "Polite", "Funny", "Romantic", "Sarcastic", "Poetic", "Gen-Z")
        for (tone in tones) {
            row.addView(Button(this).apply {
                text = tone
                isAllCaps = false
                setTextColor(Color.WHITE)
                background = getDrawable(R.drawable.key_bg)
                setOnClickListener {
                    runAiAction("Rewrite the text in a $tone tone while keeping meaning and language.")
                }
            })
        }
        scroll.addView(row)
        panelContainer.addView(scroll)
    }

    private fun showEmojiBar() {
        panelContainer.removeAllViews()
        val scroll = HorizontalScrollView(this)
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }
        val emojis = listOf("😀","😂","🥰","😎","🙏","👍","❤️","💜","🔥","✨","🎉","☕","🌙","🇧🇩","✅","🚀")
        for (em in emojis) {
            row.addView(Button(this).apply {
                text = em
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
                background = null
                setOnClickListener { currentInputConnection?.commitText(em, 1) }
            })
        }
        scroll.addView(row)
        panelContainer.addView(scroll)
    }

    private fun showMoreBar() {
        panelContainer.removeAllViews()
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }
        row.addView(makeKey("Bangla/EN", 1f) {
            isBanglaPhonetic = !isBanglaPhonetic
            renderSuggestions()
            panelContainer.removeAllViews()
        })
        row.addView(makeKey("Settings", 1f) {
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        })
        row.addView(makeKey("Close", 0.7f) { panelContainer.removeAllViews() })
        panelContainer.addView(row)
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
        if (text.isNotBlank()) currentInputConnection?.commitText(text, 1)
    }

    private fun launchVoiceHint() {
        Toast.makeText(
            this,
            "Voice input requires RECORD_AUDIO permission + Android SpeechRecognizer activity.",
            Toast.LENGTH_LONG
        ).show()
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
`,
    },
    {
      path: 'NEXOKEY-Android/app/src/main/java/com/nexokey/keyboard/MainActivity.kt',
      content: `package com.nexokey.keyboard

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val config = KeystoreConfig(this)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#07070C"))
            setPadding(48, 64, 48, 64)
        }

        root.addView(TextView(this).apply {
            text = "NEXOKEY"
            textSize = 28f
            setTextColor(Color.WHITE)
        })
        root.addView(TextView(this).apply {
            text = "Your Keyboard. Your AI. Your Language."
            textSize = 14f
            setTextColor(Color.parseColor("#A1A1AA"))
            setPadding(0, 8, 0, 32)
        })

        root.addView(Button(this).apply {
            text = "1. Enable NEXOKEY in Android Settings"
            setBackgroundColor(Color.parseColor("#5B6EF5"))
            setTextColor(Color.WHITE)
            setOnClickListener { startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS)) }
        })

        root.addView(Button(this).apply {
            text = "2. Select NEXOKEY as Active Keyboard"
            setOnClickListener {
                val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
                imm.showInputMethodPicker()
            }
        })

        root.addView(TextView(this).apply {
            text = "AI Provider Setup (Stored in Android Keystore)"
            textSize = 15f
            setTextColor(Color.WHITE)
            setPadding(0, 48, 0, 12)
        })

        val baseUrlInput = EditText(this).apply {
            hint = "OpenAI-compatible endpoint URL"
            setText(config.getBaseUrl())
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
        }
        val modelInput = EditText(this).apply {
            hint = "Model name"
            setText(config.getModel())
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
        }
        val keyInput = EditText(this).apply {
            hint = "Paste API key (encrypted via Keystore)"
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
        }

        root.addView(baseUrlInput)
        root.addView(modelInput)
        root.addView(keyInput)
        root.addView(Button(this).apply {
            text = "Save AI Settings Securely"
            setOnClickListener {
                config.saveBaseUrl(baseUrlInput.text.toString())
                config.saveModel(modelInput.text.toString())
                if (keyInput.text.isNotBlank()) config.saveApiKey(keyInput.text.toString())
                Toast.makeText(this@MainActivity, "Saved in Android Keystore", Toast.LENGTH_SHORT).show()
            }
        })

        root.addView(TextView(this).apply {
            text = "Test Typing Here"
            setTextColor(Color.parseColor("#A1A1AA"))
            setPadding(0, 40, 0, 8)
        })
        root.addView(EditText(this).apply {
            hint = "Tap to open NEXOKEY keyboard..."
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
        })

        setContentView(ScrollView(this).apply {
            setBackgroundColor(Color.parseColor("#07070C"))
            addView(root)
        })
    }
}
`,
    },
  ];

  return buildZip(files);
}
