package com.nexokey.keyboard

/**
 * Multi-language keyboard registry, Hindi phonetic transliterator, real Arabic/Urdu layouts,
 * Latin accent suggestions (Spanish, French, German, Portuguese), and built-in offline
 * AI Fix/Tone fallback so Tone & Fix always deliver a clean single rewrite even without an API key.
 */
object MultilingualEngine {
    enum class Lang(
        val id: String,
        val displayName: String,
        val spaceLabel: String,
        val periodChar: String,
        val isRtl: Boolean = false,
        val aiName: String = displayName,
        val speechLocale: String = "en-US"
    ) {
        EN_US("en_us", "English (US)", "English (US)", ".", false, "English", "en-US"),
        MULTI_ALPHA("multi_alpha", "Multi (ABC → EN/BN/HI/ES)", "Multi · ABC", ".", false, "English/Bangla/Hindi/Spanish", "en-US"),
        BN_PHONETIC("bn_phonetic", "বাংলা Phonetic", "বাংলা Phonetic", "।", false, "Bangla", "bn-BD"),
        BN_NATIVE("bn_native", "বাংলা Native", "বাংলা Native", "।", false, "Bangla", "bn-BD"),
        HI_PHONETIC("hi_phonetic", "हिन्दी Phonetic", "हिन्दी Phonetic", "।", false, "Hindi", "hi-IN"),
        ES("es", "Español", "Español", ".", false, "Spanish", "es-ES"),
        FR("fr", "Français", "Français", ".", false, "French", "fr-FR"),
        DE("de", "Deutsch", "Deutsch", ".", false, "German", "de-DE"),
        PT("pt", "Português", "Português", ".", false, "Portuguese", "pt-BR"),
        AR("ar", "العربية (Arabic)", "العربية", ".", true, "Arabic", "ar-SA"),
        UR("ur", "اردو (Urdu)", "اردو", "۔", true, "Urdu", "ur-PK")
    }

    val defaultEnabledIds: Set<String> = setOf("en_us", "multi_alpha", "bn_phonetic", "bn_native")

    val translateLanguages: List<String> = listOf(
        "Auto", "English", "Bangla", "Spanish", "Hindi", "French", "German", "Portuguese", "Arabic", "Urdu"
    )

    fun translateShortCode(name: String): String = when (name) {
        "Auto" -> "AUTO"
        "English" -> "EN"
        "Bangla" -> "BN"
        "Spanish" -> "ES"
        "Hindi" -> "HI"
        "French" -> "FR"
        "German" -> "DE"
        "Portuguese" -> "PT"
        "Arabic" -> "AR"
        "Urdu" -> "UR"
        else -> name.take(2).uppercase()
    }

    fun byId(id: String): Lang = Lang.values().firstOrNull { it.id == id } ?: Lang.EN_US

    // Real Arabic 10/10/10/7 layout
    val arRow0 = arrayOf("١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩", "٠")
    val arRow1 = arrayOf("ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح")
    val arRow2 = arrayOf("ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك")
    val arRow3 = arrayOf("ئ", "ء", "ؤ", "ر", "لا", "ى", "و")
    val arShiftRow1 = arrayOf("َ", "ً", "ُ", "ٌ", "إ", "أ", "آ", "ة", "ج", "د")
    val arShiftRow2 = arrayOf("ِ", "ٍ", "ْ", "ّ", "ـ", "ذ", "ط", "ظ", "ز", "؟")
    val arShiftRow3 = arrayOf("،", "؛", ":", "!", "«", "»", "ـ")

    // Real Urdu 10/10/10/7 layout
    val urRow0 = arrayOf("۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹", "۰")
    val urRow1 = arrayOf("ق", "و", "ع", "ر", "ت", "ے", "ء", "ی", "ہ", "پ")
    val urRow2 = arrayOf("ا", "س", "د", "ف", "گ", "ح", "ج", "ک", "ل", "م")
    val urRow3 = arrayOf("ز", "ش", "چ", "ط", "ب", "ن", "ھ")
    val urShiftRow1 = arrayOf("خ", "ث", "ص", "ض", "ٹ", "غ", "ژ", "ذ", "ڈ", "ڑ")
    val urShiftRow2 = arrayOf("آ", "ؤ", "ئ", "أ", "ۃ", "ۂ", "ء", "ں", "،", "؟")
    val urShiftRow3 = arrayOf("!", "۔", ":", "؛", "ؓ", "ﷺ", "ْ")

    val defaultSuggestions: Map<Lang, List<String>> = mapOf(
        Lang.EN_US to listOf("and", "on", "to"),
        Lang.MULTI_ALPHA to listOf("hello", "আমি", "hola"),
        Lang.BN_PHONETIC to listOf("আমি", "কেমন", "ধন্যবাদ"),
        Lang.BN_NATIVE to listOf("আমি", "তুমি", "ধন্যবাদ"),
        Lang.HI_PHONETIC to listOf("नमस्ते", "मैं", "धन्यवाद"),
        Lang.ES to listOf("hola", "ñ", "que"),
        Lang.FR to listOf("bonjour", "é", "merci"),
        Lang.DE to listOf("hallo", "ü", "danke"),
        Lang.PT to listOf("olá", "ç", "obrigado"),
        Lang.AR to listOf("مرحبا", "شكرا", "الله"),
        Lang.UR to listOf("سلام", "شکریہ", "کیسے")
    )

    // Quick accent characters available in the suggestion row for European languages
    val quickAccents: Map<Lang, List<String>> = mapOf(
        Lang.ES to listOf("ñ", "á", "é"),
        Lang.FR to listOf("é", "è", "ç"),
        Lang.DE to listOf("ä", "ö", "ß"),
        Lang.PT to listOf("ã", "ç", "é")
    )

    private val hindiExact = linkedMapOf(
        "namaste" to "नमस्ते",
        "namaskar" to "नमस्कार",
        "main" to "मैं",
        "mai" to "मैं",
        "tum" to "तुम",
        "aap" to "आप",
        "kya" to "क्या",
        "kaise" to "कैसे",
        "kaisa" to "कैसा",
        "kaisi" to "कैसी",
        "ho" to "हो",
        "hai" to "है",
        "hain" to "हैं",
        "hoon" to "हूं",
        "hun" to "हूं",
        "accha" to "अच्छा",
        "achha" to "अच्छा",
        "theek" to "ठीक",
        "thik" to "ठीक",
        "bahut" to "बहुत",
        "shukriya" to "शुक्रिया",
        "dhanyavaad" to "धन्यवाद",
        "dhanyawad" to "धन्यवाद",
        "pyar" to "प्यार",
        "dost" to "दोस्त",
        "bhai" to "भाई",
        "yaar" to "यार",
        "nahi" to "नहीं",
        "haan" to "हां",
        "han" to "हां",
        "kal" to "कल",
        "aaj" to "आज",
        "abhi" to "अभी",
        "chalo" to "चलो",
        "mera" to "मेरा",
        "meri" to "मेरी",
        "tera" to "तेरा",
        "bharat" to "भारत",
        "hindi" to "हिन्दी",
        "subah" to "सुबह",
        "raat" to "रात",
        "khana" to "खाना",
        "pani" to "पानी",
        "ghar" to "घर",
        "dil" to "दिल",
        "khush" to "खुश",
        "suno" to "सुनो",
        "bolo" to "बोलो",
        "dekho" to "देखो",
        "milte" to "मिलते"
    )

    private val hiCons = listOf(
        "chh" to "छ", "sh" to "श", "kh" to "ख", "gh" to "घ", "ch" to "च",
        "jh" to "झ", "th" to "थ", "dh" to "ध", "ph" to "फ", "bh" to "भ",
        "k" to "क", "g" to "ग", "j" to "ज", "t" to "त", "d" to "द",
        "n" to "न", "p" to "प", "f" to "फ", "b" to "ब", "v" to "व",
        "m" to "म", "y" to "य", "r" to "र", "l" to "ल", "s" to "स",
        "h" to "ह", "w" to "व", "z" to "ज", "q" to "क", "c" to "च",
        "x" to "क्स"
    )

    private val hiVowels = listOf(
        Triple("aa", "आ", "ा"), Triple("ee", "ई", "ी"), Triple("oo", "ऊ", "ू"),
        Triple("ai", "ऐ", "ै"), Triple("au", "औ", "ौ"), Triple("a", "अ", "ा"),
        Triple("i", "इ", "ि"), Triple("u", "उ", "ु"), Triple("e", "ए", "े"),
        Triple("o", "ओ", "ो")
    )

    fun transliterateHindi(raw: String): String {
        if (raw.isEmpty()) return ""
        val lower = raw.lowercase()
        hindiExact[lower]?.let { return it }
        val out = StringBuilder(raw.length * 2)
        var i = 0
        var afterCons = false
        while (i < lower.length) {
            val rest = lower.substring(i)
            val v = hiVowels.firstOrNull { rest.startsWith(it.first) }
            if (v != null) {
                out.append(if (afterCons) v.third else v.second)
                i += v.first.length
                afterCons = false
                continue
            }
            val c = hiCons.firstOrNull { rest.startsWith(it.first) }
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

    fun getHindiSuggestions(raw: String): List<String> {
        if (raw.isBlank()) return defaultSuggestions[Lang.HI_PHONETIC] ?: listOf("नमस्ते", "मैं", "धन्यवाद")
        val lower = raw.lowercase()
        val primary = transliterateHindi(raw)
        val out = ArrayList<String>(3)
        out.add(primary)
        for ((k, v) in hindiExact) {
            if (k.startsWith(lower) && v != primary) {
                out.add(v)
                if (out.size >= 3) break
            }
        }
        if (out.size < 2 && raw != primary) out.add(raw)
        if (out.size < 3) out.add("हिन्दी")
        return out.take(3)
    }

    private val multiBanglaLexicon = mapOf(
        "ami" to "আমি", "tumi" to "তুমি", "apni" to "আপনি", "amra" to "আমরা",
        "bhalo" to "ভালো", "valo" to "ভালো", "kemon" to "কেমন", "acho" to "আছো",
        "achen" to "আছেন", "dhonnobad" to "ধন্যবাদ", "bhai" to "ভাই", "vai" to "ভাই",
        "dost" to "দোস্ত", "bondhu" to "বন্ধু", "chai" to "চা", "cha" to "চা",
        "bhalobashi" to "ভালোবাসি", "valobashi" to "ভালোবাসি", "salam" to "সালাম",
        "shubho" to "শুভ", "sokal" to "সকাল", "ratri" to "রাত্রি", "khobor" to "খবর",
        "ki" to "কি", "keno" to "কেন", "kothay" to "কোথায়", "ekhon" to "এখন",
        "aj" to "আজ", "kal" to "কাল", "thik" to "ঠিক", "ache" to "আছে",
        "nai" to "নাই", "haan" to "হ্যাঁ", "na" to "না", "bangla" to "বাংলা"
    )

    private val multiSpanishLexicon = mapOf(
        "hola" to "hola", "adios" to "adiós", "gracias" to "gracias", "amigo" to "amigo",
        "buenos" to "buenos", "dias" to "días", "noches" to "noches", "como" to "cómo",
        "estas" to "estás", "manana" to "mañana", "nino" to "niño", "nina" to "niña",
        "corazon" to "corazón", "si" to "sí", "que" to "qué", "por" to "por",
        "favor" to "favor", "amor" to "amor", "te" to "te", "quiero" to "quiero",
        "bien" to "bien", "espanol" to "español", "perdon" to "perdón", "salud" to "salud"
    )

    fun isKnownMultiForeignWord(word: String): Boolean {
        val lower = word.lowercase()
        return multiBanglaLexicon.containsKey(lower) ||
            multiSpanishLexicon.containsKey(lower) ||
            hindiExact.containsKey(lower)
    }

    /**
     * Multi-language typing using standard Latin alphabets:
     * offers English + Bangla phonetic + Hindi/Spanish matches simultaneously.
     */
    fun getMultiAlphabetSuggestions(currentWord: String, previousWord: String): List<String> {
        if (currentWord.isBlank()) {
            return defaultSuggestions[Lang.MULTI_ALPHA] ?: listOf("hello", "আমি", "hola")
        }
        val lower = currentWord.lowercase()
        val enList = AutoCorrectEngine.getSuggestions(currentWord, previousWord)
        val out = ArrayList<String>(3)

        // Slot 1: English / typed word
        out.add(enList.firstOrNull() ?: currentWord)

        // Slot 2: Bangla phonetic match (exact first, then fallback transliteration for longer words)
        val bnHit = multiBanglaLexicon[lower]
            ?: if (lower.length >= 2) BanglaPhoneticEngine.transliterate(currentWord) else null
        if (!bnHit.isNullOrBlank() && !out.contains(bnHit)) {
            out.add(bnHit)
        }

        // Slot 3: Hindi phonetic or Spanish accented match, else second English suggestion
        val third = hindiExact[lower]
            ?: multiSpanishLexicon[lower]?.takeIf { !it.equals(out[0], ignoreCase = true) }
            ?: enList.getOrNull(1)
            ?: currentWord
        if (!out.contains(third)) out.add(third)

        if (out.size < 3) {
            for (cand in enList) {
                if (!out.contains(cand)) {
                    out.add(cand)
                    if (out.size >= 3) break
                }
            }
        }
        return out.take(3)
    }

    private val offlinePhrasebook: Map<String, Map<String, String>> = mapOf(
        "Bangla" to mapOf(
            "hello" to "হ্যালো", "hi" to "হাই", "good morning" to "শুভ সকাল",
            "good night" to "শুভ রাত্রি", "thank you" to "ধন্যবাদ", "thanks" to "ধন্যবাদ",
            "how are you" to "কেমন আছো?", "i am fine" to "আমি ভালো আছি",
            "i love you" to "আমি তোমাকে ভালোবাসি", "sorry" to "দুঃখিত",
            "please" to "দয়া করে", "yes" to "হ্যাঁ", "no" to "না",
            "what is your name" to "তোমার নাম কি?", "see you later" to "পরে দেখা হবে"
        ),
        "Spanish" to mapOf(
            "hello" to "Hola", "hi" to "Hola", "good morning" to "Buenos días",
            "good night" to "Buenas noches", "thank you" to "Gracias", "thanks" to "Gracias",
            "how are you" to "¿Cómo estás?", "i am fine" to "Estoy bien",
            "i love you" to "Te quiero", "sorry" to "Lo siento",
            "please" to "Por favor", "yes" to "Sí", "no" to "No",
            "what is your name" to "¿Cómo te llamas?", "see you later" to "Hasta luego"
        ),
        "Hindi" to mapOf(
            "hello" to "नमस्ते", "hi" to "नमस्ते", "good morning" to "सुप्रभात",
            "good night" to "शुभ रात्रि", "thank you" to "धन्यवाद", "thanks" to "धन्यवाद",
            "how are you" to "कैसे हो?", "i am fine" to "मैं ठीक हूं",
            "i love you" to "मैं तुमसे प्यार करता हूं", "sorry" to "माफ़ कीजिए",
            "please" to "कृपया", "yes" to "हां", "no" to "नहीं",
            "see you later" to "फिर मिलेंगे"
        ),
        "French" to mapOf(
            "hello" to "Bonjour", "hi" to "Salut", "good morning" to "Bonjour",
            "good night" to "Bonne nuit", "thank you" to "Merci", "thanks" to "Merci",
            "how are you" to "Comment ça va ?", "i am fine" to "Je vais bien",
            "i love you" to "Je t'aime", "sorry" to "Désolé", "please" to "S'il vous plaît"
        ),
        "Arabic" to mapOf(
            "hello" to "مرحبا", "good morning" to "صباح الخير", "good night" to "تصبح على خير",
            "thank you" to "شكرا", "thanks" to "شكرا", "how are you" to "كيف حالك؟",
            "sorry" to "آسف", "please" to "من فضلك", "yes" to "نعم", "no" to "لا"
        ),
        "Urdu" to mapOf(
            "hello" to "سلام", "good morning" to "صبح بخیر", "good night" to "شب بخیر",
            "thank you" to "شکریہ", "thanks" to "شکریہ", "how are you" to "کیسے ہو؟",
            "sorry" to "معاف کیجیے", "please" to "براہ کرم", "yes" to "ہاں", "no" to "نہیں"
        ),
        "English" to mapOf(
            "আমি ভালো আছি" to "I am fine", "কেমন আছো" to "How are you?",
            "ধন্যবাদ" to "Thank you", "শুভ সকাল" to "Good morning", "শুভ রাত্রি" to "Good night",
            "hola" to "Hello", "gracias" to "Thank you", "buenos días" to "Good morning",
            "namaste" to "Hello", "नमस्ते" to "Hello", "धन्यवाद" to "Thank you",
            "bonjour" to "Hello", "merci" to "Thank you", "مرحبا" to "Hello", "شكرا" to "Thank you"
        )
    )

    fun offlineTranslate(input: String, toLang: String): String? {
        val norm = input.trim().lowercase().trimEnd('.', '!', '?', '।')
        if (norm.isEmpty()) return null
        return offlinePhrasebook[toLang]?.get(norm)
    }

    /**
     * Built-in zero-key offline polish so Fix & Tone work immediately on every friend's phone
     * even before adding an API key. Always returns EXACTLY ONE clean text with ZERO hashtags.
     */
    fun offlineFix(input: String): String {
        val cleaned = input.trim().replace(Regex("\\s+"), " ")
        if (cleaned.isEmpty()) return input
        val words = cleaned.split(" ").map { token ->
            val lead = token.takeWhile { !it.isLetterOrDigit() }
            val trail = token.takeLastWhile { !it.isLetterOrDigit() }
            val core = token.substring(lead.length, (token.length - trail.length).coerceAtLeast(lead.length))
            val fixed = if (core.isNotEmpty()) AutoCorrectEngine.autoCorrectWord(core) ?: core else core
            "$lead$fixed$trail"
        }
        var result = words.joinToString(" ")
        if (result.isNotEmpty() && result[0].isLowerCase()) {
            result = result.replaceFirstChar { it.uppercaseChar() }
        }
        if (result.isNotEmpty() && result.last().isLetterOrDigit()) {
            result += "."
        }
        return result
    }

    fun offlineTone(input: String, tone: String): String {
        val base = offlineFix(input).trimEnd('.', '!', '?')
        if (base.isEmpty()) return input
        return when (tone.lowercase()) {
            "professional" -> {
                val polished = base
                    .replace(Regex("\\b(gonna)\\b", RegexOption.IGNORE_CASE), "going to")
                    .replace(Regex("\\b(wanna)\\b", RegexOption.IGNORE_CASE), "would like to")
                    .replace(Regex("\\b(kinda|sorta)\\b", RegexOption.IGNORE_CASE), "somewhat")
                    .replace(Regex("\\b(thx|thanks bro|ty)\\b", RegexOption.IGNORE_CASE), "thank you")
                    .replace(Regex("\\b(pls|plz)\\b", RegexOption.IGNORE_CASE), "please")
                    .replace(Regex("\\b(u)\\b", RegexOption.IGNORE_CASE), "you")
                    .replace(Regex("\\b(ur)\\b", RegexOption.IGNORE_CASE), "your")
                    .replace(Regex("\\b(bro|dude|yo|hey)\\b", RegexOption.IGNORE_CASE), "hello")
                if (polished.endsWith(".")) polished else "$polished."
            }
            "formal" -> {
                val f = base
                    .replace(Regex("\\b(can't)\\b", RegexOption.IGNORE_CASE), "cannot")
                    .replace(Regex("\\b(don't)\\b", RegexOption.IGNORE_CASE), "do not")
                    .replace(Regex("\\b(won't)\\b", RegexOption.IGNORE_CASE), "will not")
                    .replace(Regex("\\b(i'm)\\b", RegexOption.IGNORE_CASE), "I am")
                    .replace(Regex("\\b(pls|plz)\\b", RegexOption.IGNORE_CASE), "kindly")
                    .replace(Regex("\\b(hey|hi|yo)\\b", RegexOption.IGNORE_CASE), "Greetings")
                if (f.endsWith(".")) f else "$f."
            }
            "polite" -> "Please, ${base.replaceFirstChar { it.lowercaseChar() }}. Thank you! 🙏"
            "casual" -> "$base 😊"
            "funny" -> "$base 😂"
            "romantic" -> "$base ❤️✨"
            "sarcastic" -> "Oh totally, ${base.replaceFirstChar { it.lowercaseChar() }} 🙄"
            "poetic" -> "$base ✨🌙"
            "gen-z" -> "${base.replaceFirstChar { it.lowercaseChar() }} fr ngl 😭🔥"
            else -> "$base."
        }
    }

    /**
     * Strips any hashtags, markdown bolding, quotes, or "Option 1:" prefixes that an LLM might emit.
     */
    fun cleanAiOutput(raw: String): String {
        var s = raw.trim()
        // If model ignored instructions and returned numbered options, keep ONLY the first option.
        val firstLine = s.lines().map { it.trim() }.firstOrNull { line ->
            line.isNotEmpty() && !line.lowercase().startsWith("here ") && !line.lowercase().startsWith("option ")
        }
        if (s.contains("\n1.") || s.contains("\n- ") || s.contains("Option 1", ignoreCase = true)) {
            if (!firstLine.isNullOrBlank()) s = firstLine
        }
        // Strip leading numbering/bullet/Option labels
        s = s.replace(Regex("^(Option\\s*\\d+[:.)\\-]*|\\d+[.)]\\s+|[-*]\\s+)", RegexOption.IGNORE_CASE), "")
        // Strip ALL hashtags (#word)
        s = s.replace(Regex("\\s*#[\\p{L}\\p{N}_]+"), "")
        // Strip wrapping quotes/backticks/bold markers
        s = s.trim().removeSurrounding("\"").removeSurrounding("'")
            .replace("**", "")
            .replace(Regex("\\s{2,}"), " ")
            .trim()
        return s
    }
}
