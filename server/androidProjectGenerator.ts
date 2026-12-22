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
      content: "package com.nexokey.keyboard\n\n/**\n * Fast, fully offline Avro-style Bangla phonetic transliteration engine.\n * Supports all 26 Latin letters, common conjuncts (juktakkhor), Avro case-sensitive\n * retroflexes (T, D, N, S, R, H, O), and instant 3-slot suggestion lookup.\n */\nobject BanglaPhoneticEngine {\n    private val exact = linkedMapOf(\n        \"ami\" to \"আমি\",\n        \"amar\" to \"আমার\",\n        \"amra\" to \"আমরা\",\n        \"amader\" to \"আমাদের\",\n        \"tumi\" to \"তুমি\",\n        \"tomar\" to \"তোমার\",\n        \"tomra\" to \"তোমরা\",\n        \"apni\" to \"আপনি\",\n        \"apnar\" to \"আপনার\",\n        \"bangla\" to \"বাংলা\",\n        \"banglay\" to \"বাংলায়\",\n        \"bangladesh\" to \"বাংলাদেশ\",\n        \"kemon\" to \"কেমন\",\n        \"acho\" to \"আছো\",\n        \"achen\" to \"আছেন\",\n        \"achi\" to \"আছি\",\n        \"ache\" to \"আছে\",\n        \"ase\" to \"আছে\",\n        \"ashe\" to \"আসে\",\n        \"bhalo\" to \"ভালো\",\n        \"valo\" to \"ভালো\",\n        \"bhalobashi\" to \"ভালোবাসি\",\n        \"valobashi\" to \"ভালোবাসি\",\n        \"dhonnobad\" to \"ধন্যবাদ\",\n        \"kotha\" to \"কথা\",\n        \"kothay\" to \"কোথায়\",\n        \"salam\" to \"সালাম\",\n        \"assalamu\" to \"আসসালামু\",\n        \"alaikum\" to \"আলাইকুম\",\n        \"nomoshkar\" to \"নমস্কার\",\n        \"inshallah\" to \"ইনশাআল্লাহ\",\n        \"mashallah\" to \"মাশাআল্লাহ\",\n        \"alhamdulillah\" to \"আলহামদুলিল্লাহ\",\n        \"allah\" to \"আল্লাহ\",\n        \"khuda\" to \"খুদা\",\n        \"hafez\" to \"হাফেজ\",\n        \"aaj\" to \"আজ\",\n        \"aj\" to \"আজ\",\n        \"ajke\" to \"আজকে\",\n        \"kal\" to \"কাল\",\n        \"kalke\" to \"কালকে\",\n        \"shokal\" to \"সকাল\",\n        \"bikal\" to \"বিকাল\",\n        \"rat\" to \"রাত\",\n        \"din\" to \"দিন\",\n        \"shomoy\" to \"সময়\",\n        \"somoy\" to \"সময়\",\n        \"bondhu\" to \"বন্ধু\",\n        \"bondhura\" to \"বন্ধুরা\",\n        \"dhaka\" to \"ঢাকা\",\n        \"gaan\" to \"গান\",\n        \"gai\" to \"গাই\",\n        \"desh\" to \"দেশ\",\n        \"cha\" to \"চা\",\n        \"chai\" to \"চাই\",\n        \"bujhlam\" to \"বুঝলাম\",\n        \"bujhte\" to \"বুঝতে\",\n        \"ki\" to \"কি\",\n        \"keno\" to \"কেন\",\n        \"kobe\" to \"কবে\",\n        \"koto\" to \"কত\",\n        \"kichu\" to \"কিছু\",\n        \"kisu\" to \"কিছু\",\n        \"shob\" to \"সব\",\n        \"sob\" to \"সব\",\n        \"shobai\" to \"সবাই\",\n        \"sobai\" to \"সবাই\",\n        \"jabo\" to \"যাবো\",\n        \"jachi\" to \"যাচ্ছি\",\n        \"korbo\" to \"করবো\",\n        \"korchi\" to \"করছি\",\n        \"korte\" to \"করতে\",\n        \"kori\" to \"করি\",\n        \"hobe\" to \"হবে\",\n        \"hoyeche\" to \"হয়েছে\",\n        \"hocche\" to \"হচ্ছে\",\n        \"nai\" to \"নাই\",\n        \"nei\" to \"নেই\",\n        \"ekhon\" to \"এখন\",\n        \"akhon\" to \"এখন\",\n        \"pore\" to \"পরে\",\n        \"age\" to \"আগে\",\n        \"parchi\" to \"পারছি\",\n        \"pari\" to \"পারি\",\n        \"bolo\" to \"বলো\",\n        \"bolun\" to \"বলুন\",\n        \"shuno\" to \"শোনো\",\n        \"dekho\" to \"দেখো\",\n        \"dekha\" to \"দেখা\",\n        \"dekhchi\" to \"দেখছি\",\n        \"khub\" to \"খুব\",\n        \"onek\" to \"অনেক\",\n        \"ektu\" to \"একটু\",\n        \"abar\" to \"আবার\",\n        \"taka\" to \"টাকা\",\n        \"bari\" to \"বাড়ি\",\n        \"ghor\" to \"ঘর\",\n        \"manush\" to \"মানুষ\",\n        \"meye\" to \"মেয়ে\",\n        \"chele\" to \"ছেলে\",\n        \"bhai\" to \"ভাই\",\n        \"vai\" to \"ভাই\",\n        \"apu\" to \"আপু\",\n        \"ma\" to \"মা\",\n        \"baba\" to \"বাবা\",\n        \"dada\" to \"দাদা\",\n        \"didi\" to \"দিদি\",\n        \"thik\" to \"ঠিক\",\n        \"sundor\" to \"সুন্দর\",\n        \"shundor\" to \"সুন্দর\",\n        \"kosto\" to \"কষ্ট\",\n        \"khushi\" to \"খুশি\",\n        \"prem\" to \"প্রেম\",\n        \"mon\" to \"মন\",\n        \"pran\" to \"প্রাণ\",\n        \"hasi\" to \"হাসি\",\n        \"kanna\" to \"কান্না\",\n        \"projukti\" to \"প্রযুক্তি\",\n        \"shikkha\" to \"শিক্ষা\",\n        \"kaj\" to \"কাজ\",\n        \"bajar\" to \"বাজার\",\n        \"khabar\" to \"খাবার\",\n        \"pani\" to \"পানি\",\n        \"jol\" to \"জল\",\n        \"bhat\" to \"ভাত\",\n        \"roti\" to \"রুটি\",\n        \"shuvo\" to \"শুভ\",\n        \"shuvochha\" to \"শুভেচ্ছা\",\n        \"shuvoratri\" to \"শুভরাত্রি\",\n        \"haye\" to \"হায়\",\n        \"ha\" to \"হ্যাঁ\",\n        \"na\" to \"না\",\n        \"ji\" to \"জি\",\n        \"ok\" to \"ওকে\",\n        \"hello\" to \"হ্যালো\",\n        \"hi\" to \"হাই\"\n    )\n\n    // Ordered longest-first so conjuncts and digraphs match before single letters.\n    private val consonants = listOf(\n        \"chh\" to \"ছ\",\n        \"ndh\" to \"ন্ধ\",\n        \"nth\" to \"ন্থ\",\n        \"ngk\" to \"ঙ্ক\",\n        \"shh\" to \"ষ\",\n        \"Sh\" to \"ষ\",\n        \"sh\" to \"শ\",\n        \"kh\" to \"খ\",\n        \"gh\" to \"ঘ\",\n        \"ch\" to \"চ\",\n        \"jh\" to \"ঝ\",\n        \"th\" to \"থ\",\n        \"dh\" to \"ধ\",\n        \"Th\" to \"ঠ\",\n        \"Dh\" to \"ঢ\",\n        \"ph\" to \"ফ\",\n        \"bh\" to \"ভ\",\n        \"ng\" to \"ং\",\n        \"ny\" to \"ঞ\",\n        \"nk\" to \"ঙ্ক\",\n        \"nt\" to \"ন্ত\",\n        \"nd\" to \"ন্দ\",\n        \"kt\" to \"ক্ত\",\n        \"pt\" to \"প্ত\",\n        \"st\" to \"স্ত\",\n        \"tr\" to \"ত্র\",\n        \"kr\" to \"ক্র\",\n        \"pr\" to \"প্র\",\n        \"br\" to \"ব্র\",\n        \"gr\" to \"গ্র\",\n        \"dr\" to \"দ্র\",\n        \"tt\" to \"ত্ত\",\n        \"kk\" to \"ক্ক\",\n        \"ll\" to \"ল্ল\",\n        \"mm\" to \"ম্ম\",\n        \"nn\" to \"ন্ন\",\n        \"pp\" to \"প্প\",\n        \"ss\" to \"স্স\",\n        \"T\" to \"ট\",\n        \"D\" to \"ড\",\n        \"N\" to \"ণ\",\n        \"R\" to \"ড়\",\n        \"S\" to \"ষ\",\n        \"H\" to \"ঃ\",\n        \"G\" to \"ঙ\",\n        \"k\" to \"ক\",\n        \"g\" to \"গ\",\n        \"c\" to \"চ\",\n        \"j\" to \"জ\",\n        \"t\" to \"ত\",\n        \"d\" to \"দ\",\n        \"n\" to \"ন\",\n        \"p\" to \"প\",\n        \"f\" to \"ফ\",\n        \"b\" to \"ব\",\n        \"v\" to \"ভ\",\n        \"m\" to \"ম\",\n        \"z\" to \"য\",\n        \"y\" to \"য়\",\n        \"r\" to \"র\",\n        \"l\" to \"ল\",\n        \"s\" to \"স\",\n        \"h\" to \"হ\",\n        \"q\" to \"ক\",\n        \"w\" to \"ও\",\n        \"x\" to \"ক্স\",\n        \"^\" to \"ঁ\",\n        \":\" to \"ঃ\"\n    )\n\n    // Triple(token, standaloneVowel, karSignAfterConsonant)\n    private val vowels = listOf(\n        Triple(\"rri\", \"ঋ\", \"ৃ\"),\n        Triple(\"oi\", \"ঐ\", \"ৈ\"),\n        Triple(\"ou\", \"ঔ\", \"ৌ\"),\n        Triple(\"aa\", \"আ\", \"া\"),\n        Triple(\"ee\", \"ঈ\", \"ী\"),\n        Triple(\"oo\", \"উ\", \"ু\"),\n        Triple(\"OI\", \"ঐ\", \"ৈ\"),\n        Triple(\"OU\", \"ঔ\", \"ৌ\"),\n        Triple(\"O\", \"ও\", \"ো\"),\n        Triple(\"I\", \"ঈ\", \"ী\"),\n        Triple(\"U\", \"ঊ\", \"ূ\"),\n        Triple(\"a\", \"আ\", \"া\"),\n        Triple(\"i\", \"ই\", \"ি\"),\n        Triple(\"u\", \"উ\", \"ু\"),\n        Triple(\"e\", \"এ\", \"ে\"),\n        Triple(\"o\", \"অ\", \"\")\n    )\n\n    fun transliterate(raw: String): String {\n        if (raw.isEmpty()) return \"\"\n        val lower = raw.lowercase()\n        exact[lower]?.let { return it }\n\n        val out = StringBuilder(raw.length * 2)\n        var i = 0\n        var afterCons = false\n        val len = raw.length\n        while (i < len) {\n            val restCase = raw.substring(i)\n            val restLower = lower.substring(i)\n\n            val v = vowels.firstOrNull { restCase.startsWith(it.first) }\n                ?: vowels.firstOrNull { restLower.startsWith(it.first) }\n            if (v != null) {\n                out.append(if (afterCons) v.third else v.second)\n                i += v.first.length\n                afterCons = false\n                continue\n            }\n\n            val c = consonants.firstOrNull { restCase.startsWith(it.first) }\n                ?: consonants.firstOrNull { restLower.startsWith(it.first) }\n            if (c != null) {\n                out.append(c.second)\n                i += c.first.length\n                afterCons = c.first != \"^\" && c.first != \":\" && c.first != \"H\" && c.first != \"ng\"\n                continue\n            }\n\n            val ch = raw[i]\n            out.append(\n                when (ch) {\n                    '.' -> '।'\n                    '~' -> '্'\n                    else -> ch\n                }\n            )\n            i++\n            afterCons = false\n        }\n        return out.toString()\n    }\n\n    fun getSuggestions(raw: String): List<String> {\n        if (raw.isBlank()) return listOf(\"আমি\", \"কেমন\", \"ধন্যবাদ\")\n        val lower = raw.lowercase()\n        val primary = transliterate(raw)\n        val result = ArrayList<String>(3)\n        result.add(primary)\n\n        for ((k, v) in exact) {\n            if (k.startsWith(lower) && v != primary) {\n                result.add(v)\n                if (result.size >= 3) break\n            }\n        }\n        if (result.size < 2 && raw != primary) result.add(raw)\n        if (result.size < 3) result.add(\"বাংলা\")\n        return result.take(3)\n    }\n}\n",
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
      content: "package com.nexokey.keyboard\n\nimport android.content.ClipboardManager\nimport android.content.Context\nimport android.content.Intent\nimport android.graphics.Color\nimport android.graphics.Typeface\nimport android.graphics.drawable.GradientDrawable\nimport android.inputmethodservice.InputMethodService\nimport android.os.Handler\nimport android.os.Looper\nimport android.text.TextUtils\nimport android.util.SparseArray\nimport android.util.TypedValue\nimport android.view.Gravity\nimport android.view.HapticFeedbackConstants\nimport android.view.MotionEvent\nimport android.view.View\nimport android.view.ViewGroup\nimport android.view.inputmethod.EditorInfo\nimport android.widget.FrameLayout\nimport android.widget.HorizontalScrollView\nimport android.widget.LinearLayout\nimport android.widget.TextView\nimport android.widget.Toast\nimport kotlinx.coroutines.CoroutineScope\nimport kotlinx.coroutines.Dispatchers\nimport kotlinx.coroutines.SupervisorJob\nimport kotlinx.coroutines.cancel\nimport kotlinx.coroutines.launch\n\n/**\n * Native system-wide NEXOKEY keyboard matching the 8-button CleverType/OLED Indigo layout:\n * Toolbar: [Fix] [Tone] [AI] [文/A] | [😀] [📋] [•••] [🎤]\n * Modes: English (US), Bangla Phonetic (live setComposingText), Bangla Native (Unicode grid)\n *\n * Fast typing & multi-touch architecture:\n * - Single overlay FrameLayout intercepts ALL touch events on the entire key grid.\n * - Handles ACTION_DOWN and ACTION_POINTER_DOWN across up to 10 simultaneous fingers,\n *   so fast overlapping two-thumb typing never drops a keypress.\n * - Pre-computed float hit-rects + nearest-key fallback eliminate dead zones in key gaps.\n * - Lightweight TextViews with in-place updates avoid Material Button animation lag.\n * - Handler-based repeat-delete gives responsive Gboard-style hold-to-backspace.\n */\nclass NexokeyInputMethodService : InputMethodService() {\n    private enum class KeyboardMode { EN_US, BN_PHONETIC, BN_NATIVE }\n\n    private class KeySlot(\n        val view: TextView,\n        val bg: GradientDrawable,\n        var currentBaseColor: Int,\n        val pressedColor: Int,\n        var label: String = \"\",\n        val isBackspace: Boolean = false,\n        val action: (() -> Unit)? = null,\n        var left: Float = 0f,\n        var top: Float = 0f,\n        var right: Float = 0f,\n        var bottom: Float = 0f\n    )\n\n    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)\n    private val repeatHandler = Handler(Looper.getMainLooper())\n\n    private lateinit var rootLayout: LinearLayout\n    private lateinit var panelContainer: LinearLayout\n    private lateinit var suggestionRow: LinearLayout\n    private lateinit var keysOverlay: KeyboardTouchOverlay\n    private lateinit var row2Layout: LinearLayout\n    private lateinit var secureConfig: KeystoreConfig\n\n    private val keyRows: Array<ArrayList<KeySlot>> = Array(4) { ArrayList() }\n    private val allSlots = ArrayList<KeySlot>(48)\n    private val activePointers = SparseArray<KeySlot>(8)\n    private var hitRectsDirty = true\n\n    private val suggestionViews = ArrayList<TextView>(3)\n    private val suggestionDividers = ArrayList<View>(2)\n    private var currentSuggestions: List<String> = listOf(\"and\", \"on\", \"to\")\n\n    private lateinit var shiftSlot: KeySlot\n    private lateinit var backspaceSlot: KeySlot\n    private lateinit var symbolSlot: KeySlot\n    private lateinit var commaSlot: KeySlot\n    private lateinit var globeSlot: KeySlot\n    private lateinit var spaceSlot: KeySlot\n    private lateinit var periodSlot: KeySlot\n    private lateinit var enterSlot: KeySlot\n\n    private var mode = KeyboardMode.EN_US\n    private var isShifted = false\n    private var isSymbols = false\n    private var isSensitiveField = false\n    private val phoneticBuffer = StringBuilder()\n\n    private var backspaceTicks = 0\n    private val backspaceRunnable = object : Runnable {\n        override fun run() {\n            backspaceTicks++\n            val deleteWord = phoneticBuffer.isEmpty() && backspaceTicks >= 20\n            handleBackspace(deleteWord = deleteWord, haptic = backspaceTicks % 3 == 0)\n            val nextDelay = if (deleteWord) 65L else 42L\n            repeatHandler.postDelayed(this, nextDelay)\n        }\n    }\n\n    // Color constants cached once\n    private val colRoot = Color.parseColor(\"#020204\")\n    private val colKey = Color.parseColor(\"#1C1C20\")\n    private val colKeyFn = Color.parseColor(\"#16161B\")\n    private val colKeyPressed = Color.parseColor(\"#313244\")\n    private val colAccent = Color.parseColor(\"#5B6EF5\")\n    private val colAccentPressed = Color.parseColor(\"#7384FF\")\n    private val colDivider = Color.parseColor(\"#2A2A34\")\n    private val colText = Color.WHITE\n    private val colSuggestion = Color.parseColor(\"#E4E4E7\")\n    private val colWarn = Color.parseColor(\"#F59E0B\")\n    private val colPanel = Color.parseColor(\"#111322\")\n\n    // Layout tables (10, 10, 10-with-slot-9-hidden-in-alpha, 7)\n    private val enRow0 = arrayOf(\"1\", \"2\", \"3\", \"4\", \"5\", \"6\", \"7\", \"8\", \"9\", \"0\")\n    private val enRow1 = arrayOf(\"q\", \"w\", \"e\", \"r\", \"t\", \"y\", \"u\", \"i\", \"o\", \"p\")\n    private val enRow2 = arrayOf(\"a\", \"s\", \"d\", \"f\", \"g\", \"h\", \"j\", \"k\", \"l\", \"\")\n    private val enRow3 = arrayOf(\"z\", \"x\", \"c\", \"v\", \"b\", \"n\", \"m\")\n\n    private val symRow0 = arrayOf(\"1\", \"2\", \"3\", \"4\", \"5\", \"6\", \"7\", \"8\", \"9\", \"0\")\n    private val symRow1 = arrayOf(\"@\", \"#\", \"$\", \"_\", \"&\", \"-\", \"+\", \"(\", \")\", \"/\")\n    private val symRow2 = arrayOf(\"=\", \"{\", \"}\", \"[\", \"]\", \"<\", \">\", \"\\\\\", \"|\", \"~\")\n    private val symRow3 = arrayOf(\"*\", \"\\\"\", \"'\", \":\", \";\", \"!\", \"?\")\n\n    // Complete Bengali Native layout (all vowels, vowel signs/kars, consonants & digits)\n    private val bnRow0 = arrayOf(\"১\", \"২\", \"৩\", \"৪\", \"৫\", \"৬\", \"৭\", \"৮\", \"৯\", \"০\")\n    private val bnRow1 = arrayOf(\"দ\", \"ু\", \"ি\", \"ে\", \"র\", \"ত\", \"য\", \"ো\", \"প\", \"া\")\n    private val bnRow2 = arrayOf(\"্\", \"স\", \"গ\", \"হ\", \"জ\", \"ক\", \"ল\", \"ম\", \"ন\", \"\")\n    private val bnRow3 = arrayOf(\"ড\", \"ব\", \"ভ\", \"চ\", \"খ\", \"ট\", \"শ\")\n\n    private val bnShiftRow0 = arrayOf(\"অ\", \"আ\", \"ই\", \"ঈ\", \"উ\", \"ঊ\", \"ঋ\", \"এ\", \"ঐ\", \"ও\")\n    private val bnShiftRow1 = arrayOf(\"ধ\", \"ূ\", \"ী\", \"ৈ\", \"ড়\", \"থ\", \"য়\", \"ৌ\", \"ফ\", \"ঔ\")\n    private val bnShiftRow2 = arrayOf(\"ৎ\", \"ষ\", \"ঘ\", \"ঃ\", \"ঝ\", \"ঙ\", \"ণ\", \"ঁ\", \"ং\", \"\")\n    private val bnShiftRow3 = arrayOf(\"ঢ\", \"ছ\", \"ঠ\", \"ৃ\", \"ঞ\", \"ক্ষ\", \"।\")\n\n    private var cornerKey = 9f\n    private var cornerAccent = 10f\n    private var density = 1f\n\n    /**\n     * Intercepts every pointer down/up on the key grid so overlapping two-thumb typing\n     * (ACTION_POINTER_DOWN) and taps in the tiny gaps between keys are NEVER dropped.\n     */\n    private inner class KeyboardTouchOverlay(context: Context) : FrameLayout(context) {\n        init {\n            isMotionEventSplittingEnabled = true\n        }\n\n        override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {\n            super.onLayout(changed, left, top, right, bottom)\n            hitRectsDirty = true\n        }\n\n        override fun onInterceptTouchEvent(ev: MotionEvent): Boolean = true\n\n        override fun performClick(): Boolean = super.performClick()\n\n        override fun onTouchEvent(event: MotionEvent): Boolean {\n            if (hitRectsDirty) rebuildHitRects()\n\n            when (event.actionMasked) {\n                MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {\n                    val idx = event.actionIndex\n                    val pointerId = event.getPointerId(idx)\n                    val x = event.getX(idx)\n                    val y = event.getY(idx)\n                    val hit = findKeySlot(x, y)\n                    if (hit != null) {\n                        activePointers.put(pointerId, hit)\n                        pressSlot(hit)\n                    }\n                    return true\n                }\n\n                MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> {\n                    val idx = event.actionIndex\n                    val pointerId = event.getPointerId(idx)\n                    val slot = activePointers.get(pointerId)\n                    activePointers.remove(pointerId)\n                    if (slot != null) {\n                        releaseSlot(slot)\n                    }\n                    if (event.actionMasked == MotionEvent.ACTION_UP) {\n                        performClick()\n                    }\n                    return true\n                }\n\n                MotionEvent.ACTION_CANCEL -> {\n                    clearAllPointers()\n                    return true\n                }\n\n                else -> return true\n            }\n        }\n    }\n\n    override fun onCreate() {\n        super.onCreate()\n        secureConfig = KeystoreConfig(this)\n        density = resources.displayMetrics.density\n        cornerKey = 9f * density\n        cornerAccent = 10f * density\n    }\n\n    override fun onDestroy() {\n        repeatHandler.removeCallbacksAndMessages(null)\n        serviceScope.cancel()\n        super.onDestroy()\n    }\n\n    override fun onFinishInputView(finishingInput: Boolean) {\n        clearAllPointers()\n        flushPhonetic(addSpace = false)\n        super.onFinishInputView(finishingInput)\n    }\n\n    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {\n        super.onStartInputView(info, restarting)\n        clearAllPointers()\n        isSensitiveField = SensitiveFieldGuard.isSensitive(info)\n        phoneticBuffer.setLength(0)\n        if (::panelContainer.isInitialized) {\n            panelContainer.removeAllViews()\n            updateSuggestions()\n            updateAllKeys()\n        }\n    }\n\n    override fun onCreateInputView(): View {\n        rootLayout = LinearLayout(this).apply {\n            orientation = LinearLayout.VERTICAL\n            isMotionEventSplittingEnabled = true\n            setBackgroundColor(colRoot)\n            setPadding(dp(4), dp(6), dp(4), dp(8))\n        }\n\n        rootLayout.addView(buildToolbar())\n\n        panelContainer = LinearLayout(this).apply {\n            orientation = LinearLayout.VERTICAL\n            isMotionEventSplittingEnabled = true\n        }\n        rootLayout.addView(panelContainer)\n\n        rootLayout.addView(buildSuggestionRow())\n        rootLayout.addView(buildKeysGrid())\n\n        updateSuggestions()\n        updateAllKeys()\n        return rootLayout\n    }\n\n    private fun rebuildHitRects() {\n        hitRectsDirty = false\n        for (i in 0 until allSlots.size) {\n            val slot = allSlots[i]\n            val v = slot.view\n            if (v.visibility != View.VISIBLE || v.width == 0 || v.height == 0) {\n                slot.left = -1f\n                slot.top = -1f\n                slot.right = -1f\n                slot.bottom = -1f\n                continue\n            }\n            var lx = 0f\n            var ly = 0f\n            var cur: View? = v\n            while (cur != null && cur !== keysOverlay) {\n                lx += cur.left\n                ly += cur.top\n                val p = cur.parent\n                cur = if (p is View) p else null\n            }\n            slot.left = lx\n            slot.top = ly\n            slot.right = lx + v.width\n            slot.bottom = ly + v.height\n        }\n    }\n\n    /**\n     * First checks exact key rects; if a fast tap lands on the 2dp margin gap or row edge,\n     * snaps to the closest visible key so zero taps are silently swallowed.\n     */\n    private fun findKeySlot(x: Float, y: Float): KeySlot? {\n        for (i in 0 until allSlots.size) {\n            val s = allSlots[i]\n            if (s.right > s.left && x >= s.left && x <= s.right && y >= s.top && y <= s.bottom) {\n                return s\n            }\n        }\n\n        var best: KeySlot? = null\n        var bestDistSq = Float.MAX_VALUE\n        val maxGap = 28f * density\n        val maxGapSq = maxGap * maxGap\n\n        for (i in 0 until allSlots.size) {\n            val s = allSlots[i]\n            if (s.right <= s.left) continue\n            val dx = when {\n                x < s.left -> s.left - x\n                x > s.right -> x - s.right\n                else -> 0f\n            }\n            val dy = when {\n                y < s.top -> s.top - y\n                y > s.bottom -> y - s.bottom\n                else -> 0f\n            }\n            val distSq = dx * dx + dy * dy\n            if (distSq < bestDistSq && distSq <= maxGapSq) {\n                bestDistSq = distSq\n                best = s\n            }\n        }\n        return best\n    }\n\n    private fun pressSlot(slot: KeySlot) {\n        slot.bg.setColor(slot.pressedColor)\n        slot.view.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)\n        if (slot.isBackspace) {\n            backspaceTicks = 0\n            handleBackspace(deleteWord = false, haptic = false)\n            repeatHandler.removeCallbacks(backspaceRunnable)\n            repeatHandler.postDelayed(backspaceRunnable, 260L)\n            return\n        }\n        val act = slot.action\n        if (act != null) {\n            act()\n        } else if (slot.label.isNotEmpty()) {\n            commitKey(slot.label)\n        }\n    }\n\n    private fun isSlotStillHeld(slot: KeySlot): Boolean {\n        for (i in 0 until activePointers.size()) {\n            if (activePointers.valueAt(i) === slot) return true\n        }\n        return false\n    }\n\n    private fun releaseSlot(slot: KeySlot) {\n        if (isSlotStillHeld(slot)) return\n        slot.bg.setColor(slot.currentBaseColor)\n        if (slot.isBackspace) {\n            repeatHandler.removeCallbacks(backspaceRunnable)\n        }\n    }\n\n    private fun clearAllPointers() {\n        repeatHandler.removeCallbacksAndMessages(null)\n        for (i in 0 until activePointers.size()) {\n            val s = activePointers.valueAt(i)\n            s.bg.setColor(s.currentBaseColor)\n        }\n        activePointers.clear()\n    }\n\n    private fun buildToolbar(): View {\n        val bar = LinearLayout(this).apply {\n            orientation = LinearLayout.HORIZONTAL\n            gravity = Gravity.CENTER_VERTICAL\n            isMotionEventSplittingEnabled = true\n            layoutParams = LinearLayout.LayoutParams(\n                ViewGroup.LayoutParams.MATCH_PARENT, dp(44)\n            )\n            setPadding(dp(4), dp(2), dp(4), dp(2))\n        }\n\n        val items: List<Triple<String, Boolean, () -> Unit>> = listOf(\n            Triple(\"Fix\", true) {\n                flushPhonetic(false)\n                runAiAction(\"Fix grammar, spelling, and punctuation only. Return only corrected text.\")\n            },\n            Triple(\"Tone\", true) {\n                flushPhonetic(false)\n                showToneBar()\n            },\n            Triple(\"AI\", true) {\n                flushPhonetic(false)\n                runAiAction(\"Write a short helpful reply to this message. Return only the reply.\")\n            },\n            Triple(\"文/A\", true) {\n                flushPhonetic(false)\n                val target = if (mode != KeyboardMode.EN_US) \"English\" else \"Bangla\"\n                runAiAction(\"Translate naturally to $target. Return only the translation.\")\n            },\n            Triple(\"😀\", false) { showEmojiBar() },\n            Triple(\"📋\", false) { pasteFromClipboard() },\n            Triple(\"•••\", false) { showMoreBar() },\n            Triple(\"🎤\", true) { launchVoiceHint() }\n        )\n\n        items.forEachIndexed { idx, (label, isAccent, onClick) ->\n            if (idx == 4) {\n                bar.addView(View(this).apply {\n                    setBackgroundColor(colDivider)\n                    layoutParams = LinearLayout.LayoutParams(dp(1), dp(22)).apply {\n                        setMargins(dp(4), 0, dp(4), 0)\n                    }\n                })\n            }\n            val bg = GradientDrawable().apply {\n                setColor(if (isAccent) colAccent else Color.TRANSPARENT)\n                cornerRadius = cornerAccent\n            }\n            val tv = TextView(this).apply {\n                text = label\n                gravity = Gravity.CENTER\n                setTextColor(colText)\n                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label.length <= 2) 14f else 12f)\n                typeface = Typeface.DEFAULT_BOLD\n                isSoundEffectsEnabled = false\n                background = bg\n                layoutParams = LinearLayout.LayoutParams(0, dp(36), 1f).apply {\n                    setMargins(dp(3), 0, dp(3), 0)\n                }\n                setOnTouchListener { v, event ->\n                    when (event.actionMasked) {\n                        MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {\n                            bg.setColor(if (isAccent) colAccentPressed else colKeyPressed)\n                            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)\n                            true\n                        }\n                        MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> {\n                            bg.setColor(if (isAccent) colAccent else Color.TRANSPARENT)\n                            onClick()\n                            true\n                        }\n                        MotionEvent.ACTION_CANCEL -> {\n                            bg.setColor(if (isAccent) colAccent else Color.TRANSPARENT)\n                            true\n                        }\n                        else -> true\n                    }\n                }\n            }\n            bar.addView(tv)\n        }\n        return bar\n    }\n\n    private fun buildSuggestionRow(): View {\n        suggestionRow = LinearLayout(this).apply {\n            orientation = LinearLayout.HORIZONTAL\n            gravity = Gravity.CENTER_VERTICAL\n            isMotionEventSplittingEnabled = true\n            setPadding(dp(8), dp(5), dp(8), dp(5))\n        }\n        suggestionViews.clear()\n        suggestionDividers.clear()\n\n        for (i in 0 until 3) {\n            if (i > 0) {\n                val div = View(this).apply {\n                    setBackgroundColor(colDivider)\n                    layoutParams = LinearLayout.LayoutParams(dp(1), dp(16))\n                }\n                suggestionDividers.add(div)\n                suggestionRow.addView(div)\n            }\n            val slotIndex = i\n            val tv = TextView(this).apply {\n                gravity = Gravity.CENTER\n                setTextColor(colSuggestion)\n                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)\n                isSoundEffectsEnabled = false\n                maxLines = 1\n                ellipsize = TextUtils.TruncateAt.END\n                layoutParams = LinearLayout.LayoutParams(0, dp(30), 1f)\n                setOnTouchListener { v, event ->\n                    if (event.actionMasked == MotionEvent.ACTION_DOWN ||\n                        event.actionMasked == MotionEvent.ACTION_POINTER_DOWN\n                    ) {\n                        if (!isSensitiveField && slotIndex < currentSuggestions.size) {\n                            val word = currentSuggestions[slotIndex]\n                            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)\n                            phoneticBuffer.setLength(0)\n                            currentInputConnection?.commitText(\"$word \", 1)\n                            updateSuggestions()\n                        }\n                        true\n                    } else {\n                        true\n                    }\n                }\n            }\n            suggestionViews.add(tv)\n            suggestionRow.addView(tv)\n        }\n        return suggestionRow\n    }\n\n    private fun buildKeysGrid(): View {\n        allSlots.clear()\n        keysOverlay = KeyboardTouchOverlay(this)\n\n        val grid = LinearLayout(this).apply {\n            orientation = LinearLayout.VERTICAL\n            layoutParams = FrameLayout.LayoutParams(\n                ViewGroup.LayoutParams.MATCH_PARENT,\n                ViewGroup.LayoutParams.WRAP_CONTENT\n            )\n        }\n\n        val rowCounts = intArrayOf(10, 10, 10, 7)\n        for (r in 0 until 4) {\n            val row = LinearLayout(this).apply {\n                orientation = LinearLayout.HORIZONTAL\n                gravity = Gravity.CENTER\n                layoutParams = LinearLayout.LayoutParams(\n                    ViewGroup.LayoutParams.MATCH_PARENT, dp(48)\n                ).apply { setMargins(0, dp(3), 0, dp(3)) }\n            }\n            if (r == 2) row2Layout = row\n\n            if (r == 3) {\n                shiftSlot = createGridSlot(\"↑\", 1.4f, isFn = true) { handleShiftTap() }\n                allSlots.add(shiftSlot)\n                row.addView(shiftSlot.view)\n            }\n\n            keyRows[r].clear()\n            for (c in 0 until rowCounts[r]) {\n                val slot = createGridCharSlot()\n                keyRows[r].add(slot)\n                allSlots.add(slot)\n                row.addView(slot.view)\n            }\n\n            if (r == 3) {\n                backspaceSlot = createGridSlot(\"⌫\", 1.4f, isFn = true, isBackspace = true, action = null)\n                allSlots.add(backspaceSlot)\n                row.addView(backspaceSlot.view)\n            }\n            grid.addView(row)\n        }\n\n        val bottom = LinearLayout(this).apply {\n            orientation = LinearLayout.HORIZONTAL\n            layoutParams = LinearLayout.LayoutParams(\n                ViewGroup.LayoutParams.MATCH_PARENT, dp(48)\n            ).apply { setMargins(0, dp(3), 0, 0) }\n        }\n        symbolSlot = createGridSlot(\"?123\", 1.2f, isFn = true) {\n            flushPhonetic(false)\n            isSymbols = !isSymbols\n            updateAllKeys()\n        }\n        commaSlot = createGridSlot(\",\", 0.7f) {\n            flushPhonetic(false)\n            currentInputConnection?.commitText(\",\", 1)\n        }\n        globeSlot = createGridSlot(\"🌐\", 0.9f, isFn = true) { cycleLanguageMode() }\n        spaceSlot = createGridSlot(\"English (United States)\", 3.8f) {\n            if (phoneticBuffer.isNotEmpty()) {\n                flushPhonetic(addSpace = true)\n            } else {\n                currentInputConnection?.commitText(\" \", 1)\n            }\n        }\n        periodSlot = createGridSlot(\".\", 0.7f) {\n            flushPhonetic(false)\n            val ch = if (mode != KeyboardMode.EN_US && !isSymbols) \"।\" else \".\"\n            currentInputConnection?.commitText(ch, 1)\n        }\n        enterSlot = createGridSlot(\"↵\", 1.4f, isAccent = true) {\n            flushPhonetic(false)\n            sendDefaultEditorAction(true)\n        }\n\n        val bottomSlots = arrayOf(symbolSlot, commaSlot, globeSlot, spaceSlot, periodSlot, enterSlot)\n        for (s in bottomSlots) {\n            allSlots.add(s)\n            bottom.addView(s.view)\n        }\n        grid.addView(bottom)\n\n        keysOverlay.addView(grid)\n        return keysOverlay\n    }\n\n    private fun createGridCharSlot(): KeySlot {\n        val bg = GradientDrawable().apply {\n            setColor(colKey)\n            cornerRadius = cornerKey\n        }\n        val tv = TextView(this).apply {\n            gravity = Gravity.CENTER\n            setTextColor(colText)\n            setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f)\n            isSoundEffectsEnabled = false\n            setPadding(0, 0, 0, 0)\n            background = bg\n            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply {\n                setMargins(dp(2), 0, dp(2), 0)\n            }\n        }\n        return KeySlot(tv, bg, colKey, colKeyPressed)\n    }\n\n    private fun createGridSlot(\n        label: String,\n        weight: Float,\n        isAccent: Boolean = false,\n        isFn: Boolean = false,\n        isBackspace: Boolean = false,\n        action: (() -> Unit)?\n    ): KeySlot {\n        val baseColor = when {\n            isAccent -> colAccent\n            isFn -> colKeyFn\n            else -> colKey\n        }\n        val pressColor = if (isAccent) colAccentPressed else colKeyPressed\n        val bg = GradientDrawable().apply {\n            setColor(baseColor)\n            cornerRadius = if (isAccent) cornerAccent else cornerKey\n        }\n        val tv = TextView(this).apply {\n            text = label\n            gravity = Gravity.CENTER\n            setTextColor(colText)\n            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label.length > 3) 12f else 18f)\n            isSoundEffectsEnabled = false\n            setPadding(0, 0, 0, 0)\n            background = bg\n            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, weight).apply {\n                setMargins(dp(2), 0, dp(2), 0)\n            }\n        }\n        return KeySlot(tv, bg, baseColor, pressColor, label, isBackspace, action)\n    }\n\n    private fun createChipButton(\n        label: String,\n        isAccent: Boolean = false,\n        onTap: () -> Unit\n    ): TextView {\n        val baseColor = if (isAccent) colAccent else colKey\n        val pressColor = if (isAccent) colAccentPressed else colKeyPressed\n        val bg = GradientDrawable().apply {\n            setColor(baseColor)\n            cornerRadius = if (isAccent) cornerAccent else cornerKey\n        }\n        return TextView(this).apply {\n            text = label\n            gravity = Gravity.CENTER\n            setTextColor(colText)\n            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)\n            isSoundEffectsEnabled = false\n            setPadding(dp(12), 0, dp(12), 0)\n            background = bg\n            layoutParams = LinearLayout.LayoutParams(\n                ViewGroup.LayoutParams.WRAP_CONTENT, dp(34)\n            ).apply { setMargins(dp(3), 0, dp(3), 0) }\n            setOnTouchListener { v, event ->\n                when (event.actionMasked) {\n                    MotionEvent.ACTION_DOWN -> {\n                        bg.setColor(pressColor)\n                        true\n                    }\n                    MotionEvent.ACTION_UP -> {\n                        bg.setColor(baseColor)\n                        v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)\n                        onTap()\n                        true\n                    }\n                    MotionEvent.ACTION_CANCEL -> {\n                        bg.setColor(baseColor)\n                        true\n                    }\n                    else -> true\n                }\n            }\n        }\n    }\n\n    private fun handleShiftTap() {\n        isShifted = !isShifted\n        updateAllKeys()\n    }\n\n    private fun cycleLanguageMode() {\n        flushPhonetic(false)\n        mode = when (mode) {\n            KeyboardMode.EN_US -> KeyboardMode.BN_PHONETIC\n            KeyboardMode.BN_PHONETIC -> KeyboardMode.BN_NATIVE\n            KeyboardMode.BN_NATIVE -> KeyboardMode.EN_US\n        }\n        isSymbols = false\n        isShifted = false\n        updateSuggestions()\n        updateAllKeys()\n        val label = when (mode) {\n            KeyboardMode.EN_US -> \"English (United States)\"\n            KeyboardMode.BN_PHONETIC -> \"বাংলা Phonetic (type ami → আমি)\"\n            KeyboardMode.BN_NATIVE -> \"বাংলা Native\"\n        }\n        Toast.makeText(this, label, Toast.LENGTH_SHORT).show()\n    }\n\n    private fun setLanguageMode(target: KeyboardMode) {\n        flushPhonetic(false)\n        mode = target\n        isSymbols = false\n        isShifted = false\n        updateSuggestions()\n        updateAllKeys()\n        panelContainer.removeAllViews()\n    }\n\n    private fun updateAllKeys() {\n        val r0: Array<String>\n        val r1: Array<String>\n        val r2: Array<String>\n        val r3: Array<String>\n        val useEnUpper: Boolean\n\n        when {\n            isSymbols -> {\n                r0 = symRow0; r1 = symRow1; r2 = symRow2; r3 = symRow3\n                useEnUpper = false\n            }\n            mode == KeyboardMode.BN_NATIVE && isShifted -> {\n                r0 = bnShiftRow0; r1 = bnShiftRow1; r2 = bnShiftRow2; r3 = bnShiftRow3\n                useEnUpper = false\n            }\n            mode == KeyboardMode.BN_NATIVE -> {\n                r0 = bnRow0; r1 = bnRow1; r2 = bnRow2; r3 = bnRow3\n                useEnUpper = false\n            }\n            else -> {\n                r0 = enRow0; r1 = enRow1; r2 = enRow2; r3 = enRow3\n                useEnUpper = isShifted\n            }\n        }\n\n        val arrays = arrayOf(r0, r1, r2, r3)\n        var layoutChanged = false\n        for (r in 0 until 4) {\n            val arr = arrays[r]\n            val slots = keyRows[r]\n            for (c in slots.indices) {\n                val raw = arr[c]\n                val slot = slots[c]\n                if (raw.isEmpty()) {\n                    if (slot.view.visibility != View.GONE) {\n                        slot.view.visibility = View.GONE\n                        layoutChanged = true\n                    }\n                    slot.label = \"\"\n                } else {\n                    val text = if (useEnUpper && raw.length == 1 && raw[0].isLetter()) raw.uppercase() else raw\n                    if (slot.view.visibility != View.VISIBLE) {\n                        slot.view.visibility = View.VISIBLE\n                        layoutChanged = true\n                    }\n                    if (slot.label != text) {\n                        slot.label = text\n                        slot.view.text = text\n                    }\n                    val targetSp = when {\n                        text.length > 1 -> 15f\n                        mode == KeyboardMode.BN_NATIVE && !isSymbols -> 20f\n                        else -> 19f\n                    }\n                    if (slot.view.textSize / density != targetSp) {\n                        slot.view.setTextSize(TypedValue.COMPLEX_UNIT_SP, targetSp)\n                    }\n                }\n            }\n        }\n\n        val pad = if (isSymbols) 0 else dp(16)\n        if (row2Layout.paddingLeft != pad) {\n            row2Layout.setPadding(pad, 0, pad, 0)\n            layoutChanged = true\n        }\n        if (layoutChanged) hitRectsDirty = true\n\n        val shiftText = if (isShifted) \"⇧\" else \"↑\"\n        if (shiftSlot.label != shiftText) {\n            shiftSlot.label = shiftText\n            shiftSlot.view.text = shiftText\n        }\n        shiftSlot.currentBaseColor = if (isShifted) colAccent else colKeyFn\n        if (!isSlotStillHeld(shiftSlot)) shiftSlot.bg.setColor(shiftSlot.currentBaseColor)\n\n        val symText = if (isSymbols) \"ABC\" else \"?123\"\n        if (symbolSlot.label != symText) {\n            symbolSlot.label = symText\n            symbolSlot.view.text = symText\n        }\n\n        val periodText = if (mode != KeyboardMode.EN_US && !isSymbols) \"।\" else \".\"\n        if (periodSlot.label != periodText) {\n            periodSlot.label = periodText\n            periodSlot.view.text = periodText\n        }\n\n        val spaceLabel = when (mode) {\n            KeyboardMode.EN_US -> \"English (United States)\"\n            KeyboardMode.BN_PHONETIC -> \"বাংলা Phonetic\"\n            KeyboardMode.BN_NATIVE -> \"বাংলা Native\"\n        }\n        if (spaceSlot.label != spaceLabel) {\n            spaceSlot.label = spaceLabel\n            spaceSlot.view.text = spaceLabel\n            spaceSlot.view.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)\n        }\n    }\n\n    private fun updateSuggestions() {\n        if (isSensitiveField) {\n            currentSuggestions = emptyList()\n            suggestionViews[0].text = \"Protected field — AI paused\"\n            suggestionViews[0].setTextColor(colWarn)\n            suggestionViews[0].visibility = View.VISIBLE\n            for (i in 1 until 3) suggestionViews[i].visibility = View.GONE\n            for (d in suggestionDividers) d.visibility = View.GONE\n            return\n        }\n\n        currentSuggestions = when {\n            mode == KeyboardMode.BN_PHONETIC -> BanglaPhoneticEngine.getSuggestions(phoneticBuffer.toString())\n            mode == KeyboardMode.BN_NATIVE -> listOf(\"আমি\", \"তুমি\", \"ধন্যবাদ\")\n            else -> listOf(\"and\", \"on\", \"to\")\n        }\n\n        for (i in 0 until 3) {\n            val tv = suggestionViews[i]\n            if (tv.visibility != View.VISIBLE) tv.visibility = View.VISIBLE\n            tv.setTextColor(colSuggestion)\n            val next = currentSuggestions.getOrElse(i) { \"\" }\n            if (tv.text.toString() != next) tv.text = next\n        }\n        for (d in suggestionDividers) {\n            if (d.visibility != View.VISIBLE) d.visibility = View.VISIBLE\n        }\n    }\n\n    private fun commitKey(k: String) {\n        val ic = currentInputConnection ?: return\n        if (mode == KeyboardMode.BN_PHONETIC && !isSymbols && !isSensitiveField && k.length == 1 && k[0].isLetter()) {\n            phoneticBuffer.append(k)\n            val live = BanglaPhoneticEngine.transliterate(phoneticBuffer.toString())\n            ic.setComposingText(live, 1)\n            updateSuggestions()\n            if (isShifted) {\n                isShifted = false\n                updateAllKeys()\n            }\n            return\n        }\n\n        if (phoneticBuffer.isNotEmpty()) flushPhonetic(addSpace = false)\n        ic.commitText(k, 1)\n        if (isShifted && mode == KeyboardMode.EN_US) {\n            isShifted = false\n            updateAllKeys()\n        }\n    }\n\n    private fun flushPhonetic(addSpace: Boolean) {\n        if (phoneticBuffer.isEmpty()) return\n        val ic = currentInputConnection\n        val converted = BanglaPhoneticEngine.transliterate(phoneticBuffer.toString())\n        ic?.commitText(if (addSpace) \"$converted \" else converted, 1)\n        phoneticBuffer.setLength(0)\n        updateSuggestions()\n    }\n\n    private fun handleBackspace(deleteWord: Boolean, haptic: Boolean) {\n        if (haptic) backspaceSlot.view.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)\n        val ic = currentInputConnection ?: return\n\n        if (phoneticBuffer.isNotEmpty()) {\n            phoneticBuffer.deleteCharAt(phoneticBuffer.length - 1)\n            if (phoneticBuffer.isEmpty()) {\n                ic.setComposingText(\"\", 1)\n                ic.finishComposingText()\n            } else {\n                ic.setComposingText(BanglaPhoneticEngine.transliterate(phoneticBuffer.toString()), 1)\n            }\n            updateSuggestions()\n            return\n        }\n\n        val selected = ic.getSelectedText(0)\n        if (!TextUtils.isEmpty(selected)) {\n            ic.commitText(\"\", 1)\n            return\n        }\n\n        if (deleteWord) {\n            val before = ic.getTextBeforeCursor(40, 0)?.toString().orEmpty()\n            if (before.isNotEmpty()) {\n                var cut = before.length\n                while (cut > 0 && before[cut - 1].isWhitespace()) cut--\n                while (cut > 0 && !before[cut - 1].isWhitespace()) cut--\n                val count = (before.length - cut).coerceAtLeast(1)\n                ic.deleteSurroundingText(count, 0)\n                return\n            }\n        }\n\n        val before = ic.getTextBeforeCursor(2, 0)\n        if (before != null && before.length >= 2 &&\n            Character.isLowSurrogate(before[before.length - 1]) &&\n            Character.isHighSurrogate(before[before.length - 2])\n        ) {\n            ic.deleteSurroundingText(2, 0)\n        } else {\n            ic.deleteSurroundingText(1, 0)\n        }\n    }\n\n    private fun runAiAction(systemPrompt: String) {\n        if (isSensitiveField) {\n            Toast.makeText(this, \"Disabled on password fields for privacy.\", Toast.LENGTH_SHORT).show()\n            return\n        }\n        val ic = currentInputConnection ?: return\n        val before = ic.getTextBeforeCursor(1000, 0)?.toString().orEmpty()\n        val selected = ic.getSelectedText(0)?.toString().orEmpty()\n        val source = if (selected.isNotBlank()) selected else before\n        if (source.isBlank()) {\n            Toast.makeText(this, \"Type text first, then tap an AI tool.\", Toast.LENGTH_SHORT).show()\n            return\n        }\n        showPreviewBar(\"Working...\") { }\n        serviceScope.launch {\n            val res = NexokeyAiClient.transformText(secureConfig, systemPrompt, source)\n            res.onSuccess { output ->\n                showPreviewBar(output) {\n                    if (selected.isNotBlank()) {\n                        ic.commitText(output, 1)\n                    } else {\n                        ic.deleteSurroundingText(before.length, 0)\n                        ic.commitText(output, 1)\n                    }\n                    panelContainer.removeAllViews()\n                }\n            }.onFailure { err ->\n                showPreviewBar(err.message ?: \"AI error. Offline typing stays active.\") {\n                    panelContainer.removeAllViews()\n                }\n            }\n        }\n    }\n\n    private fun showPreviewBar(message: String, onApply: () -> Unit) {\n        panelContainer.removeAllViews()\n        val row = LinearLayout(this).apply {\n            orientation = LinearLayout.HORIZONTAL\n            gravity = Gravity.CENTER_VERTICAL\n            setBackgroundColor(colPanel)\n            setPadding(dp(10), dp(8), dp(10), dp(8))\n        }\n        val tv = TextView(this).apply {\n            text = message\n            setTextColor(colText)\n            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)\n            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)\n        }\n        val applyBtn = createChipButton(\"Apply\", isAccent = true, onTap = onApply)\n        row.addView(tv)\n        row.addView(applyBtn)\n        panelContainer.addView(row)\n    }\n\n    private fun showToneBar() {\n        panelContainer.removeAllViews()\n        val scroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }\n        val row = LinearLayout(this).apply {\n            orientation = LinearLayout.HORIZONTAL\n            setPadding(dp(6), dp(6), dp(6), dp(6))\n        }\n        val tones = listOf(\"Professional\", \"Casual\", \"Formal\", \"Polite\", \"Funny\", \"Romantic\", \"Sarcastic\", \"Poetic\", \"Gen-Z\")\n        for (tone in tones) {\n            row.addView(createChipButton(tone) {\n                runAiAction(\"Rewrite the text in a $tone tone while keeping meaning and language.\")\n            })\n        }\n        scroll.addView(row)\n        panelContainer.addView(scroll)\n    }\n\n    private fun showEmojiBar() {\n        panelContainer.removeAllViews()\n        val scroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }\n        val row = LinearLayout(this).apply {\n            orientation = LinearLayout.HORIZONTAL\n            setPadding(dp(6), dp(6), dp(6), dp(6))\n        }\n        val emojis = listOf(\"😀\", \"😂\", \"🥰\", \"😎\", \"🙏\", \"👍\", \"❤️\", \"💜\", \"🔥\", \"✨\", \"🎉\", \"☕\", \"🌙\", \"🇧🇩\", \"✅\", \"🚀\")\n        for (em in emojis) {\n            val tv = TextView(this).apply {\n                text = em\n                gravity = Gravity.CENTER\n                setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)\n                isSoundEffectsEnabled = false\n                setPadding(dp(10), dp(4), dp(10), dp(4))\n                setOnTouchListener { v, event ->\n                    when (event.actionMasked) {\n                        MotionEvent.ACTION_DOWN -> true\n                        MotionEvent.ACTION_UP -> {\n                            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)\n                            flushPhonetic(false)\n                            currentInputConnection?.commitText(em, 1)\n                            true\n                        }\n                        else -> true\n                    }\n                }\n            }\n            row.addView(tv)\n        }\n        scroll.addView(row)\n        panelContainer.addView(scroll)\n    }\n\n    private fun showMoreBar() {\n        panelContainer.removeAllViews()\n        val scroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }\n        val row = LinearLayout(this).apply {\n            orientation = LinearLayout.HORIZONTAL\n            setPadding(dp(6), dp(6), dp(6), dp(6))\n        }\n        val actions: List<Pair<String, () -> Unit>> = listOf(\n            \"English\" to { setLanguageMode(KeyboardMode.EN_US) },\n            \"বাংলা Phonetic\" to { setLanguageMode(KeyboardMode.BN_PHONETIC) },\n            \"বাংলা Native\" to { setLanguageMode(KeyboardMode.BN_NATIVE) },\n            \"Settings\" to {\n                startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))\n            },\n            \"Close\" to { panelContainer.removeAllViews() }\n        )\n        for ((label, fn) in actions) {\n            val active = (label == \"English\" && mode == KeyboardMode.EN_US) ||\n                (label == \"বাংলা Phonetic\" && mode == KeyboardMode.BN_PHONETIC) ||\n                (label == \"বাংলা Native\" && mode == KeyboardMode.BN_NATIVE)\n            row.addView(createChipButton(label, isAccent = active, onTap = fn))\n        }\n        scroll.addView(row)\n        panelContainer.addView(scroll)\n    }\n\n    private fun pasteFromClipboard() {\n        if (isSensitiveField) {\n            Toast.makeText(this, \"Clipboard paused on password field.\", Toast.LENGTH_SHORT).show()\n            return\n        }\n        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager\n        val clip = cm.primaryClip\n        val text = if (clip != null && clip.itemCount > 0) {\n            clip.getItemAt(0)?.coerceToText(this)?.toString().orEmpty()\n        } else {\n            \"\"\n        }\n        if (text.isNotBlank()) {\n            flushPhonetic(false)\n            currentInputConnection?.commitText(text, 1)\n        }\n    }\n\n    private fun launchVoiceHint() {\n        Toast.makeText(\n            this,\n            \"Voice input requires RECORD_AUDIO permission + Android SpeechRecognizer activity.\",\n            Toast.LENGTH_LONG\n        ).show()\n    }\n\n    private fun dp(value: Int): Int = (value * density).toInt()\n}\n",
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
