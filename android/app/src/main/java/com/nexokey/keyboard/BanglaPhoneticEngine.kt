package com.nexokey.keyboard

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
