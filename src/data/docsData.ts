import { DocEntry, KotlinBlueprintFile, MilestoneTask } from '../types/nexokey';

export const ENVIRONMENT_ASSESSMENT = {
  runtime: 'Node.js v22.24.0 · npm 10.9.9 · React 19 · Vite 8.3 · Express 4',
  androidSdk: 'Not installed (ANDROID_HOME unset, no java / javac / gradle / adb)',
  aiBackend: 'Server-side Express + @google/genai Interactions API (gemini-helium, store: false)',
  verdict:
    'This workspace is a Web/Node.js runtime rather than an Android SDK container. NEXOKEY therefore runs here as a full interactive Web Keyboard Workbench & Studio powered by real server-side AI, offline English/Bangla typing engines, and privacy-first controls—while shipping the complete architecture documentation, milestone tracker, and Kotlin starter blueprints needed to compile the native Android APK inside Android Studio.',
};

export const MILESTONE_TASKS: MilestoneTask[] = [
  {
    id: 'M1',
    milestone: 'M1: Foundation & IME',
    feature: 'Native InputMethodService & Studio Shell',
    webStatus: 'Completed',
    androidStatus: 'Blocked',
    notes: 'Interactive keyboard engine & Studio live in web workbench; APK build blocked by absent Android SDK.',
  },
  {
    id: 'M2',
    milestone: 'M2: English & Bangla',
    feature: 'English QWERTY, Bangla Native, Bangla Phonetic',
    webStatus: 'Completed',
    androidStatus: 'Pending',
    notes: 'Unicode-safe Bangla conjuncts, matras, digits, shift, long-press alternates, and cursor drag live.',
  },
  {
    id: 'M3',
    milestone: 'M3: Suggestions & Swipe',
    feature: 'Autocorrect, Next-Word, Swipe Trail Matching',
    webStatus: 'Completed',
    androidStatus: 'Pending',
    notes: 'Geometric QWERTY path matcher runs locally; real Android touch-slop tuning pending on device.',
  },
  {
    id: 'M4',
    milestone: 'M4: Media & Clipboard',
    feature: 'Emoji, Stickers, Opt-in Clipboard & GIFs',
    webStatus: 'Limited',
    androidStatus: 'Pending',
    notes: 'Emoji catalog, animated SVG stickers, and opt-in clipboard live. Live Tenor/Giphy GIF search requires a dedicated media API key.',
  },
  {
    id: 'M5',
    milestone: 'M5: AI Suite',
    feature: 'Writing, Grammar, Tone, Chat & Translation',
    webStatus: 'Completed',
    androidStatus: 'Pending',
    notes: 'Real stateless Gemini API routes (/api/ai/*) with preview-before-replace & streaming chat.',
  },
  {
    id: 'M6',
    milestone: 'M6: Voice & Handwriting',
    feature: 'Speech-to-Text & Stroke Recognition',
    webStatus: 'Needs testing',
    androidStatus: 'Pending',
    notes: 'Web Speech API (browser-dependent) and Gemini Vision handwriting recognition implemented; verify mic permission and Bangla STT in target browser.',
  },
  {
    id: 'M7',
    milestone: 'M7: Themes & Studio',
    feature: '6 Themes, Custom Controls, Backup/Restore',
    webStatus: 'Completed',
    androidStatus: 'Pending',
    notes: 'Purple Neon, Black & Violet, Blue Neon, RGB, Minimal Dark/Light, toolbar customization, and JSON backup live.',
  },
  {
    id: 'M8',
    milestone: 'M8: Privacy & Perf',
    feature: 'Password Lockdown & Offline Independence',
    webStatus: 'Completed',
    androidStatus: 'Pending',
    notes: 'Sensitive fields pause AI/clipboard/suggestions; offline typing works even when AI endpoints fail.',
  },
  {
    id: 'M9',
    milestone: 'M9: Release APK',
    feature: 'Signed Android Release APK & App Matrix QA',
    webStatus: 'Blocked',
    androidStatus: 'Blocked',
    notes: 'Requires Android Studio / SDK 35, Gradle, JDK 17, and physical device testing inside WhatsApp, Instagram, Messenger, and Chrome.',
  },
];

export const DOC_ENTRIES: DocEntry[] = [
  {
    filename: 'README.md',
    title: 'README — NEXOKEY Overview',
    category: 'Specification',
    summary: 'Project overview, live web workbench scope, and honest Android SDK boundary.',
    content: `# NEXOKEY

**Your Keyboard. Your AI. Your Language.**

NEXOKEY is a privacy-first English and Bangla keyboard platform combining a custom typing engine, AI writing and translation workflows, opt-in clipboard management, voice/handwriting input, and deep visual customization.

## Environment Reality Check
- Current container: Node.js v22.24.0, React 19, Vite 8.3, Express 4, @google/genai.
- Android toolchain: Not installed (no ANDROID_HOME, java, gradle, or adb).
- Delivery scope here: Complete interactive **NEXOKEY Web Studio & Live Keyboard Workbench** with real server-side Gemini AI endpoints, offline Bangla/English typing engines, and Android Kotlin blueprints ready for migration into Android Studio.`,
  },
  {
    filename: 'MASTER_SPEC.md',
    title: 'Master Specification Summary',
    category: 'Specification',
    summary: 'Core 15 feature areas, mandatory privacy rules, and milestone acceptance criteria.',
    content: `# NEXOKEY Master Specification

1. Keyboard Engine — QWERTY, Bangla Native, Bangla Phonetic, symbols, numeric, shift/caps, long-press alternates, cursor drag, one-handed/floating/landscape.
2. Multilingual Engine — Unicode-safe Bangla conjuncts and diacritics; extensible roadmap for Hindi, Arabic, Urdu, Spanish, French, German, Portuguese, Japanese, Chinese.
3. Emoji — Categorized catalog, search, recent, favorites, skin tones, keyword suggestions.
4. GIF & Stickers — Curated sticker packs live; live external GIF search requires a configured Tenor/Giphy backend key (no fake search results).
5. Clipboard — Opt-in history, search, pin, favorites, folders, expiry, duplicate handling, quick insert.
6. AI Writing — Grammar, spelling, punctuation, rewrite, tones, shorten, expand, summarize, continue, clarity, captions, replies, explain — always previewed before insert/replace.
7. AI Chat — Multi-turn streaming chat with explicit context attachment, regenerate, copy, insert, clear.
8. Translation — Auto-detect, EN <-> BN and 9 international languages with preview and optional local history.
9. Voice — Web Speech API in browser; Android SpeechRecognizer + offline research on device.
10. Handwriting — Canvas drawing, stroke undo/clear, real Gemini Vision candidate recognition (never faked).
11. Swipe Typing — Pointer trail canvas + normalized QWERTY geometric matching.
12. Productivity — Personal dictionary, text shortcuts, saved snippets, customizable toolbar.
13. Customization — Purple Neon, Black & Violet, Blue Neon, RGB Studio, Minimal Dark, Minimal Light, radius, transparency, height, sound, vibration.`,
  },
  {
    filename: 'ARCHITECTURE.md',
    title: 'System & Android Module Architecture',
    category: 'Engineering',
    summary: 'Separation of typing engine, AI transport, storage, and native Kotlin module map.',
    content: `# Architecture

## Web Workbench Layer (Running Here)
- src/engines/banglaPhonetic.ts — Pure offline Unicode transliteration engine.
- src/engines/swipeAndPredict.ts — Gesture path matcher, autocorrect, next-word, shortcuts.
- src/engines/soundEngine.ts — Web Audio click synthesizer & vibration API wrapper.
- src/components/KeyboardEngine.tsx — IME surface, toolbar, panels, sensitive-field lock.
- src/components/StudioViews.tsx — Customization, languages, AI routing, privacy, backup, specs.
- server.ts — Stateless Express proxy using @google/genai Interactions API (store: false).

## Target Native Android Modules
app/ · ime/ · core/common/ · core/database/ · core/preferences/ · core/security/ · core/network/ · typing/english/ · typing/bangla/ · typing/suggestions/ · typing/autocorrect/ · typing/swipe/ · ai/assistant/ · ai/grammar/ · ai/translation/ · ai/provider/ · media/emoji/ · media/gif/ · media/stickers/ · productivity/clipboard/ · productivity/shortcuts/ · input/voice/ · input/handwriting/ · design/themes/ · testing/

## Key Rule
Ordinary typing MUST never block on network or AI availability. Sensitive fields (password/PIN/OTP) short-circuit AI, clipboard capture, and suggestion learning at the IME layer.`,
  },
  {
    filename: 'PRIVACY.md',
    title: 'Privacy & Security Model',
    category: 'Quality & Privacy',
    summary: 'Exact data flow disclosures, stateless AI policy, and Android Keystore guidelines.',
    content: `# Privacy & Security

1. Normal typed text is NEVER transmitted automatically.
2. AI features execute ONLY after an explicit user click (Rewrite, Translate, Send Chat, Recognize Handwriting).
3. Server routes pass store: false to the Gemini Interactions API so user inputs are not stored server-side.
4. Password, PIN, and OTP target fields enforce strict lockdown: AI actions disabled, clipboard capture paused, suggestions cleared.
5. Clipboard history is strictly opt-in with configurable expiry and instant delete controls.
6. API credentials are NEVER embedded in client code or UI input fields in this web app; on Android, user-supplied provider keys must be encrypted via Android Keystore (EncryptedSharedPreferences / StrongBox when available).
7. Data-flow honesty: When you explicitly invoke AI Writing, Translation, Chat, or Handwriting Recognition, that submitted snippet is sent through the backend server to the configured third-party Gemini API provider to compute the response.`,
  },
  {
    filename: 'API_PROVIDERS.md',
    title: 'AI Provider Adapter Strategy',
    category: 'Engineering',
    summary: 'Server-side Gemini configuration and Android OpenAI-compatible adapter design.',
    content: `# AI Providers

## Active Web Backend
- Endpoint proxy: /api/ai/writing, /api/ai/translate, /api/ai/chat/stream, /api/ai/handwriting
- SDK: @google/genai Interactions API (ai.interactions.create)
- Default model: gemini-helium (low thinking level for crisp keyboard latency)
- Retention: store: false (stateless)
- Error handling: Maps 403/API_KEY_INVALID, 429/RESOURCE_EXHAUSTED, 404/NOT_FOUND, and missing key into actionable UI messages without ever faking output.

## Android Multi-Provider Contract
On native Android, implement a ProviderAdapter interface supporting Gemini, OpenAI-compatible base URLs, Anthropic, and local endpoints. Store credentials strictly inside Android Keystore. Always keep a manual fallback provider switch and hard request timeouts (e.g., 12s) so failed network calls never degrade typing.`,
  },
  {
    filename: 'TASKS.md',
    title: 'Task Breakdown & Statuses',
    category: 'Specification',
    summary: 'Live tracking of Completed, Needs testing, Limited, and Blocked tasks.',
    content: `# Task Status Legend
- Completed: Verified working in the live runtime.
- Needs testing: Implemented; requires manual verification in target browser/device.
- Limited: Working subset with documented external dependency gap.
- Blocked: Cannot execute in current container environment.

See the Milestone Matrix table right above this viewer for every milestone's live status.`,
  },
  {
    filename: 'ROADMAP.md',
    title: 'Development Roadmap (M1–M9)',
    category: 'Specification',
    summary: 'Sequenced milestones from web validation to signed Android APK release.',
    content: `# Roadmap

- M1: Project foundation & IME shell (Web done; Android project init in Android Studio).
- M2: English & Bangla typing engine (Done on web; port unit tests to Kotlin/JUnit).
- M3: Suggestions, autocorrect & swipe (Done on web; optimize gesture latency for 60fps Canvas).
- M4: Emoji, GIF, stickers & clipboard (Emoji/Stickers/Clipboard done; wire Tenor/Giphy API key).
- M5: AI Writing, Chat & Translation (Live via server-side Gemini Interactions API).
- M6: Voice & Handwriting (Web Speech & Gemini Vision live; investigate Vosk/ML Kit offline on Android).
- M7: Themes, customization & Studio dashboard (Live with 6 presets and JSON backup/restore).
- M8: Privacy, performance & compatibility (Sensitive field lock live; device profiling pending).
- M9: Release preparation & signed APK delivery (Requires JDK 17 + Android SDK 35).`,
  },
  {
    filename: 'TESTING.md',
    title: 'Testing Matrix & QA Checklist',
    category: 'Quality & Privacy',
    summary: 'Automated checks executed vs manual device tests still required.',
    content: `# Testing Matrix

## Target App Matrix (Simulate in Workbench · Verify on Real Android)
- WhatsApp, Messenger, Instagram, Chrome, Email, Notes, Search, Password, Numeric/OTP.

## Functional Checks
- Rapid typing & backspace repeat
- Spacebar cursor movement
- Bangla Unicode conjuncts (ক্ষ, জ্ঞ, শ্র, ন্ত, ষ্ট, হ্ম)
- EN <-> BN Native <-> BN Phonetic switching
- Emoji search & skin-tone modifiers
- Opt-in clipboard duplicate handling & auto-expiry
- AI Writing preview-before-insert/replace flow
- Streaming AI Chat cancellation & regenerate
- Password field lockout verification
- Offline typing resilience when server AI is unreachable`,
  },
  {
    filename: 'DEVELOPMENT_LOG.md',
    title: 'Development Log',
    category: 'Engineering',
    summary: 'Initial environment inspection and milestone execution log.',
    content: `# Development Log

## Initial Execution
1. Inspected runtime: Node v22.24.0, npm 10.9.9, React 19, Vite 8.3, Express 4, @google/genai.
2. Verified Android toolchain absence: ANDROID_HOME unset; java, javac, gradle, adb not found.
3. Built server.ts with stateless Gemini Interactions API routes (store: false).
4. Built offline Bangla phonetic engine, QWERTY swipe matcher, autocorrect, and Web Audio tap synth.
5. Built interactive KeyboardEngine with 8 inline panels and sensitive-field lockdown.
6. Built NEXOKEY Studio customization, language, privacy, storage/backup, diagnostics, and docs views.`,
  },
  {
    filename: 'DECISIONS.md',
    title: 'Architecture Decision Records',
    category: 'Engineering',
    summary: 'Rationale for stateless AI, no-fake-GIF policy, and web-plus-blueprint strategy.',
    content: `# Decisions

- ADR-001: Deliver a full interactive Web Studio & Workbench instead of uncompilable Android files alone, because this runtime has no Android SDK.
- ADR-002: Pass store: false on all Gemini Interactions API requests to honor keyboard privacy principles.
- ADR-003: Never fake GIF search results, handwriting OCR, or APK builds. Empty/error states explicitly disclose missing API keys or toolchains.
- ADR-004: Keep typing engines pure, synchronous, and 100% offline-capable in src/engines/.
- ADR-005: Enforce zero API key input fields in the web UI; use server-side environment secrets.`,
  },
  {
    filename: 'CONTRIBUTING.md',
    title: 'Multi-Agent & Contributor Protocol',
    category: 'Quality & Privacy',
    summary: 'Branching, PR review, and documentation source-of-truth rules.',
    content: `# Contributing

1. Read MASTER_SPEC.md, ARCHITECTURE.md, TASKS.md, and DEVELOPMENT_LOG.md before changing code.
2. Keep ordinary typing independent from AI and network modules.
3. Never commit API keys, keystore files, or user text logs.
4. Never mark a task Completed until tests actually run and pass in the target runtime.`,
  },
];

export const KOTLIN_BLUEPRINTS: KotlinBlueprintFile[] = [
  {
    path: 'ime/src/main/java/com/nexokey/ime/NexokeyInputMethodService.kt',
    module: ':ime',
    description: 'Core Android InputMethodService lifecycle, sensitive-field guard, and offline-first key dispatch.',
    code: `package com.nexokey.ime

import android.inputmethodservice.InputMethodService
import android.view.View
import android.view.inputmethod.EditorInfo
import com.nexokey.core.security.SensitiveFieldGuard

class NexokeyInputMethodService : InputMethodService() {
    private var isSensitiveField = false

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        isSensitiveField = SensitiveFieldGuard.isSensitive(info)
        // Pause AI actions, clipboard capture, and suggestion learning when sensitive
        updateSecurityMode(isSensitiveField)
    }

    override fun onCreateInputView(): View {
        // Render custom NEXOKEY keyboard Canvas/View hierarchy for 60fps low-end perf
        return NexokeyKeyboardView(this).apply {
            onCommitText = { text -> currentInputConnection?.commitText(text, 1) }
            onBackspace = { currentInputConnection?.deleteSurroundingText(1, 0) }
        }
    }

    private fun updateSecurityMode(locked: Boolean) {
        // Enforce strict UI + pipeline isolation for passwords, PINs, and OTP fields
    }
}`,
  },
  {
    path: 'core/security/src/main/java/com/nexokey/core/security/SensitiveFieldGuard.kt',
    module: ':core:security',
    description: 'Detects password, PIN, visible password, and no-personalized-learning EditorInfo flags.',
    code: `package com.nexokey.core.security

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
}`,
  },
  {
    path: 'typing/bangla/src/main/java/com/nexokey/typing/bangla/BanglaPhoneticEngine.kt',
    module: ':typing:bangla',
    description: 'Pure Kotlin interface matching src/engines/banglaPhonetic.ts for unit-testable offline transliteration.',
    code: `package com.nexokey.typing.bangla

interface BanglaPhoneticEngine {
    /** Transliterates a Roman phonetic token into Unicode-safe Bangla script. */
    fun transliterate(buffer: String): String

    /** Returns ranked candidates including original Roman spelling for mixed typing. */
    fun candidates(buffer: String, limit: Int = 4): List<String>
}`,
  },
  {
    path: 'core/security/src/main/java/com/nexokey/core/security/KeystoreCredentialStore.kt',
    module: ':core:security',
    description: 'Contract for Android Keystore-backed encrypted API key storage (zero plaintext preferences).',
    code: `package com.nexokey.core.security

/**
 * Stores user-provided AI provider API keys exclusively via Android Keystore.
 * Never log credentials or include them in Android Auto Backup XML.
 */
interface KeystoreCredentialStore {
    suspend fun saveKey(providerId: String, secret: CharArray)
    suspend fun readKey(providerId: String): CharArray?
    suspend fun deleteKey(providerId: String)
}`,
  },
];
