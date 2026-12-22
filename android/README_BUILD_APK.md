# NEXOKEY Android Keyboard — Real APK Build Guide

This is a real native Android Kotlin `InputMethodService` keyboard project designed to work system-wide inside Instagram, WhatsApp, Messenger, Chrome, and every Android app — just like Gboard or CleverType.

## Option 1: Build APK Automatically on GitHub (No PC Setup Required!)
1. Unzip this folder and create a new GitHub repository.
2. Upload all files inside `NEXOKEY-Android/` (including `.github/workflows/build-apk.yml`).
3. Open the **Actions** tab on GitHub — the **Build NEXOKEY APK** workflow runs automatically.
4. When it finishes (~2 minutes), download the **NEXOKEY-debug-apk** artifact, unzip it on your phone, and install `app-debug.apk`.

## Option 2: Build in Android Studio
1. Open `NEXOKEY-Android/` in Android Studio (JDK 17, Android SDK 34).
2. Wait for Gradle Sync.
3. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

## Enable NEXOKEY on Your Phone
1. Open the **NEXOKEY** app from your launcher.
2. Tap **1. Enable NEXOKEY in Settings** and toggle NEXOKEY on.
3. Tap **2. Switch Keyboard** and choose **NEXOKEY**.
4. Open Instagram / WhatsApp / Chrome and start typing!

## AI Toolbar Configuration
Open NEXOKEY Studio on your phone and enter your own API key (OpenAI-compatible or Gemini endpoint). Keys are encrypted locally using Android Keystore — never hardcoded in the APK. Ordinary English and Bangla typing works 100% offline.
