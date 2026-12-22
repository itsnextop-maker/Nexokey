package com.nexokey.keyboard

/**
 * Fast, fully offline Avro-style Bangla phonetic transliteration engine.
 * Supports all 26 Latin letters, common conjuncts (juktakkhor), Avro case-sensitive
 * retroflexes (T, D, N, S, R, H, O), and instant 3-slot suggestion lookup.
 */
object BanglaPhoneticEngine {
    private val exact = linkedMapOf(
        "ami" to "আমি",
        "amar" to "আমার",
        "amra" to "আমরা",
        "amader" to "আমাদের",
        "tumi" to "তুমি",
        "tomar" to "তোমার",
        "tomra" to "তোমরা",
        "apni" to "আপনি",
        "apnar" to "আপনার",
        "bangla" to "বাংলা",
        "banglay" to "বাংলায়",
        "bangladesh" to "বাংলাদেশ",
        "kemon" to "কেমন",
        "acho" to "আছো",
        "achen" to "আছেন",
        "achi" to "আছি",
        "ache" to "আছে",
        "ase" to "আছে",
        "ashe" to "আসে",
        "bhalo" to "ভালো",
        "valo" to "ভালো",
        "bhalobashi" to "ভালোবাসি",
        "valobashi" to "ভালোবাসি",
        "dhonnobad" to "ধন্যবাদ",
        "kotha" to "কথা",
        "kothay" to "কোথায়",
        "salam" to "সালাম",
        "assalamu" to "আসসালামু",
        "alaikum" to "আলাইকুম",
        "nomoshkar" to "নমস্কার",
        "inshallah" to "ইনশাআল্লাহ",
        "mashallah" to "মাশাআল্লাহ",
        "alhamdulillah" to "আলহামদুলিল্লাহ",
        "allah" to "আল্লাহ",
        "khuda" to "খুদা",
        "hafez" to "হাফেজ",
        "aaj" to "আজ",
        "aj" to "আজ",
        "ajke" to "আজকে",
        "kal" to "কাল",
        "kalke" to "কালকে",
        "shokal" to "সকাল",
        "bikal" to "বিকাল",
        "rat" to "রাত",
        "din" to "দিন",
        "shomoy" to "সময়",
        "somoy" to "সময়",
        "bondhu" to "বন্ধু",
        "bondhura" to "বন্ধুরা",
        "dhaka" to "ঢাকা",
        "gaan" to "গান",
        "gai" to "গাই",
        "desh" to "দেশ",
        "cha" to "চা",
        "chai" to "চাই",
        "bujhlam" to "বুঝলাম",
        "bujhte" to "বুঝতে",
        "ki" to "কি",
        "keno" to "কেন",
        "kobe" to "কবে",
        "koto" to "কত",
        "kichu" to "কিছু",
        "kisu" to "কিছু",
        "shob" to "সব",
        "sob" to "সব",
        "shobai" to "সবাই",
        "sobai" to "সবাই",
        "jabo" to "যাবো",
        "jachi" to "যাচ্ছি",
        "korbo" to "করবো",
        "korchi" to "করছি",
        "korte" to "করতে",
        "kori" to "করি",
        "hobe" to "হবে",
        "hoyeche" to "হয়েছে",
        "hocche" to "হচ্ছে",
        "nai" to "নাই",
        "nei" to "নেই",
        "ekhon" to "এখন",
        "akhon" to "এখন",
        "pore" to "পরে",
        "age" to "আগে",
        "parchi" to "পারছি",
        "pari" to "পারি",
        "bolo" to "বলো",
        "bolun" to "বলুন",
        "shuno" to "শোনো",
        "dekho" to "দেখো",
        "dekha" to "দেখা",
        "dekhchi" to "দেখছি",
        "khub" to "খুব",
        "onek" to "অনেক",
        "ektu" to "একটু",
        "abar" to "আবার",
        "taka" to "টাকা",
        "bari" to "বাড়ি",
        "ghor" to "ঘর",
        "manush" to "মানুষ",
        "meye" to "মেয়ে",
        "chele" to "ছেলে",
        "bhai" to "ভাই",
        "vai" to "ভাই",
        "apu" to "আপু",
        "ma" to "মা",
        "baba" to "বাবা",
        "dada" to "দাদা",
        "didi" to "দিদি",
        "thik" to "ঠিক",
        "sundor" to "সুন্দর",
        "shundor" to "সুন্দর",
        "kosto" to "কষ্ট",
        "khushi" to "খুশি",
        "prem" to "প্রেম",
        "mon" to "মন",
        "pran" to "প্রাণ",
        "hasi" to "হাসি",
        "kanna" to "কান্না",
        "projukti" to "প্রযুক্তি",
        "shikkha" to "শিক্ষা",
        "kaj" to "কাজ",
        "bajar" to "বাজার",
        "khabar" to "খাবার",
        "pani" to "পানি",
        "jol" to "জল",
        "bhat" to "ভাত",
        "roti" to "রুটি",
        "shuvo" to "শুভ",
        "shuvochha" to "শুভেচ্ছা",
        "shuvoratri" to "শুভরাত্রি",
        "haye" to "হায়",
        "ha" to "হ্যাঁ",
        "na" to "না",
        "ji" to "জি",
        "ok" to "ওকে",
        "hello" to "হ্যালো",
        "hi" to "হাই"
    )

    // Ordered longest-first so conjuncts and digraphs match before single letters.
    private val consonants = listOf(
        "chh" to "ছ",
        "ndh" to "ন্ধ",
        "nth" to "ন্থ",
        "ngk" to "ঙ্ক",
        "shh" to "ষ",
        "Sh" to "ষ",
        "sh" to "শ",
        "kh" to "খ",
        "gh" to "ঘ",
        "ch" to "চ",
        "jh" to "ঝ",
        "th" to "থ",
        "dh" to "ধ",
        "Th" to "ঠ",
        "Dh" to "ঢ",
        "ph" to "ফ",
        "bh" to "ভ",
        "ng" to "ং",
        "ny" to "ঞ",
        "nk" to "ঙ্ক",
        "nt" to "ন্ত",
        "nd" to "ন্দ",
        "kt" to "ক্ত",
        "pt" to "প্ত",
        "st" to "স্ত",
        "tr" to "ত্র",
        "kr" to "ক্র",
        "pr" to "প্র",
        "br" to "ব্র",
        "gr" to "গ্র",
        "dr" to "দ্র",
        "tt" to "ত্ত",
        "kk" to "ক্ক",
        "ll" to "ল্ল",
        "mm" to "ম্ম",
        "nn" to "ন্ন",
        "pp" to "প্প",
        "ss" to "স্স",
        "T" to "ট",
        "D" to "ড",
        "N" to "ণ",
        "R" to "ড়",
        "S" to "ষ",
        "H" to "ঃ",
        "G" to "ঙ",
        "k" to "ক",
        "g" to "গ",
        "c" to "চ",
        "j" to "জ",
        "t" to "ত",
        "d" to "দ",
        "n" to "ন",
        "p" to "প",
        "f" to "ফ",
        "b" to "ব",
        "v" to "ভ",
        "m" to "ম",
        "z" to "য",
        "y" to "য়",
        "r" to "র",
        "l" to "ল",
        "s" to "স",
        "h" to "হ",
        "q" to "ক",
        "w" to "ও",
        "x" to "ক্স",
        "^" to "ঁ",
        ":" to "ঃ"
    )

    // Triple(token, standaloneVowel, karSignAfterConsonant)
    private val vowels = listOf(
        Triple("rri", "ঋ", "ৃ"),
        Triple("oi", "ঐ", "ৈ"),
        Triple("ou", "ঔ", "ৌ"),
        Triple("aa", "আ", "া"),
        Triple("ee", "ঈ", "ী"),
        Triple("oo", "উ", "ু"),
        Triple("OI", "ঐ", "ৈ"),
        Triple("OU", "ঔ", "ৌ"),
        Triple("O", "ও", "ো"),
        Triple("I", "ঈ", "ী"),
        Triple("U", "ঊ", "ূ"),
        Triple("a", "আ", "া"),
        Triple("i", "ই", "ি"),
        Triple("u", "উ", "ু"),
        Triple("e", "এ", "ে"),
        Triple("o", "অ", "")
    )

    fun transliterate(raw: String): String {
        if (raw.isEmpty()) return ""
        val lower = raw.lowercase()
        exact[lower]?.let { return it }

        val out = StringBuilder(raw.length * 2)
        var i = 0
        var afterCons = false
        val len = raw.length
        while (i < len) {
            val restCase = raw.substring(i)
            val restLower = lower.substring(i)

            val v = vowels.firstOrNull { restCase.startsWith(it.first) }
                ?: vowels.firstOrNull { restLower.startsWith(it.first) }
            if (v != null) {
                out.append(if (afterCons) v.third else v.second)
                i += v.first.length
                afterCons = false
                continue
            }

            val c = consonants.firstOrNull { restCase.startsWith(it.first) }
                ?: consonants.firstOrNull { restLower.startsWith(it.first) }
            if (c != null) {
                out.append(c.second)
                i += c.first.length
                afterCons = c.first != "^" && c.first != ":" && c.first != "H" && c.first != "ng"
                continue
            }

            val ch = raw[i]
            out.append(
                when (ch) {
                    '.' -> '।'
                    '~' -> '্'
                    else -> ch
                }
            )
            i++
            afterCons = false
        }
        return out.toString()
    }

    fun getSuggestions(raw: String): List<String> {
        if (raw.isBlank()) return listOf("আমি", "কেমন", "ধন্যবাদ")
        val lower = raw.lowercase()
        val primary = transliterate(raw)
        val result = ArrayList<String>(3)
        result.add(primary)

        for ((k, v) in exact) {
            if (k.startsWith(lower) && v != primary) {
                result.add(v)
                if (result.size >= 3) break
            }
        }
        if (result.size < 2 && raw != primary) result.add(raw)
        if (result.size < 3) result.add("বাংলা")
        return result.take(3)
    }
}
