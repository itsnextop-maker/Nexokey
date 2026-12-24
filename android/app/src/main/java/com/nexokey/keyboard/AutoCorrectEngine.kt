package com.nexokey.keyboard

import kotlin.math.abs
import kotlin.math.min

/**
 * High-precision, fully offline English auto-spelling, suffix-aware validation,
 * contraction restoration, 3-slot prefix suggestions, and next-word predictions.
 * Never invents non-existent words or overwrites valid English words.
 */
object AutoCorrectEngine {
    // High-confidence, unambiguous typos & contractions ONLY (no aggressive slang/2-letter rewrites)
    private val typoMap = mapOf(
        "teh" to "the", "hte" to "the", "tge" to "the", "thw" to "the",
        "adn" to "and", "nad" to "and", "anf" to "and",
        "taht" to "that", "thta" to "that", "thay" to "that", "thet" to "that",
        "waht" to "what", "whta" to "what", "hwat" to "what", "whst" to "what",
        "wiht" to "with", "wtih" to "with",
        "jsut" to "just", "jstu" to "just", "juts" to "just",
        "yuor" to "your", "yuo" to "you", "oyu" to "you", "ypu" to "you", "yiu" to "you",
        "frmo" to "from", "fomr" to "from",
        "ahve" to "have", "hvae" to "have", "hsve" to "have", "hace" to "have",
        "tahnk" to "thank", "thnk" to "thank", "thnks" to "thanks",
        "plase" to "please", "palse" to "please", "pleas" to "please", "plese" to "please",
        "becuase" to "because", "becasue" to "because", "beacuse" to "because", "becaus" to "because",
        "recieve" to "receive", "beleive" to "believe", "acheive" to "achieve", "peice" to "piece",
        "wierd" to "weird", "seperate" to "separate", "definately" to "definitely",
        "definatly" to "definitely", "definetly" to "definitely", "occured" to "occurred",
        "untill" to "until", "tommorow" to "tomorrow", "tomorow" to "tomorrow", "tommorrow" to "tomorrow",
        "mornign" to "morning", "goign" to "going", "doign" to "doing", "comign" to "coming", "beign" to "being",
        "soory" to "sorry", "sory" to "sorry",
        "freind" to "friend", "messege" to "message", "mesage" to "message", "mesagge" to "message",
        "phoen" to "phone", "fien" to "fine",
        "alwys" to "always", "alwasy" to "always", "alwyas" to "always",
        "realy" to "really", "reaaly" to "really", "verry" to "very",
        "godo" to "good", "goood" to "good",
        "beutiful" to "beautiful", "beatiful" to "beautiful", "beutifull" to "beautiful", "butiful" to "beautiful",
        "happpy" to "happy", "hapy" to "happy",
        "wich" to "which", "whihc" to "which", "whcih" to "which",
        "whre" to "where", "whree" to "where",
        "thier" to "their", "tehre" to "there", "threr" to "there",
        "abotu" to "about", "abuot" to "about",
        "knwo" to "know", "konw" to "know",
        "liek" to "like", "lkie" to "like",
        "tiem" to "time", "tmie" to "time",
        "peopel" to "people", "poeple" to "people", "peple" to "people",
        "writting" to "writing", "writng" to "writing", "speling" to "spelling",
        "englsih" to "English", "englsh" to "English",
        "instgram" to "Instagram", "whatsap" to "WhatsApp", "whtsapp" to "WhatsApp",
        "minecrft" to "Minecraft", "mincraft" to "Minecraft", "discrd" to "Discord",
        "youtub" to "YouTube", "googl" to "Google",
        "keybord" to "keyboard", "keybaord" to "keyboard", "keboard" to "keyboard",
        "i" to "I", "im" to "I'm", "ive" to "I've", "id" to "I'd",
        "dont" to "don't", "donot" to "don't", "cant" to "can't", "wont" to "won't",
        "didnt" to "didn't", "isnt" to "isn't", "wasnt" to "wasn't", "werent" to "weren't",
        "doesnt" to "doesn't", "arent" to "aren't", "havent" to "haven't", "hasnt" to "hasn't",
        "wouldnt" to "wouldn't", "shouldnt" to "shouldn't", "couldnt" to "couldn't",
        "youre" to "you're", "youve" to "you've", "youll" to "you'll", "youd" to "you'd",
        "theyre" to "they're", "theyve" to "they've", "thats" to "that's", "whats" to "what's",
        "whos" to "who's", "shes" to "she's", "lets" to "let's", "theres" to "there's",
        "heres" to "here's", "wheres" to "where's",
        "awesoem" to "awesome", "awsome" to "awesome", "amzing" to "amazing", "amazng" to "amazing",
        "probelm" to "problem", "problm" to "problem",
        "answr" to "answer", "anser" to "answer", "queston" to "question", "qustion" to "question",
        "togther" to "together", "togehter" to "together", "buisness" to "business", "bussiness" to "business",
        "exicted" to "excited", "adress" to "address", "addres" to "address",
        "calender" to "calendar", "foriegn" to "foreign", "goverment" to "government",
        "intresting" to "interesting", "intersting" to "interesting", "knowlege" to "knowledge",
        "langauge" to "language", "langugae" to "language", "languag" to "language",
        "neccessary" to "necessary", "necesary" to "necessary", "sucess" to "success", "succes" to "success",
        "suprise" to "surprise", "truely" to "truly", "usefull" to "useful", "helfpul" to "helpful",
        "welcom" to "welcome", "wlecome" to "welcome",
        "evry" to "every", "evryone" to "everyone", "evrybody" to "everybody",
        "somethng" to "something", "somthing" to "something",
        "anythng" to "anything", "nothng" to "nothing",
        "alredy" to "already", "allready" to "already", "agian" to "again",
        "helo" to "hello", "hllo" to "hello", "helllo" to "hello",
        "lvoe" to "love", "thsi" to "this", "tihs" to "this",
        "wnat" to "want", "nedd" to "need", "maek" to "make", "wrok" to "work", "wrko" to "work",
        "paly" to "play", "gmae" to "game", "scren" to "screen", "settngs" to "settings", "setings" to "settings",
        "profesional" to "professional", "proffesional" to "professional",
        "perfct" to "perfect", "perfcet" to "perfect", "diferent" to "different", "diffrent" to "different",
        "imporant" to "important", "importnt" to "important", "favroite" to "favorite",
        "rember" to "remember", "remebmer" to "remember",
        "undestand" to "understand", "understnd" to "understand",
        "actully" to "actually", "actualy" to "actually", "literaly" to "literally", "litrally" to "literally",
        "seriosly" to "seriously", "seriusly" to "seriously", "obviosly" to "obviously",
        "grammer" to "grammar", "sentance" to "sentence",
        "autocorect" to "autocorrect", "autocurrect" to "autocorrect", "corect" to "correct",
        "dismis" to "dismiss", "returnn" to "return", "buton" to "button", "butons" to "buttons",
        "sugestion" to "suggestion", "sugestions" to "suggestions", "translat" to "translate",
        "reccomend" to "recommend", "recomend" to "recommend", "accomodate" to "accommodate",
        "enviroment" to "environment", "begining" to "beginning", "arguement" to "argument",
        "commited" to "committed", "occassion" to "occasion", "embarass" to "embarrass",
        "existance" to "existence", "independant" to "independent", "persistant" to "persistent",
        "prefered" to "preferred", "refered" to "referred", "priviledge" to "privilege",
        "shedule" to "schedule", "scedule" to "schedule", "suceed" to "succeed",
        "therfore" to "therefore", "usualy" to "usually", "visable" to "visible",
        "yesterdy" to "yesterday", "toady" to "today", "tonigh" to "tonight",
        "beacause" to "because", "becouse" to "because"
    )

    // Large frequency-ordered everyday vocabulary (~900 unique words)
    private val dictionary = arrayOf(
        "the", "be", "to", "of", "and", "a", "in", "that", "have", "I", "it", "for", "not", "on",
        "with", "he", "as", "you", "do", "at", "this", "but", "his", "by", "from", "they", "we",
        "say", "her", "she", "or", "an", "will", "my", "one", "all", "would", "there", "their",
        "what", "so", "up", "out", "if", "about", "who", "get", "which", "go", "me", "when",
        "make", "can", "like", "time", "no", "just", "him", "know", "take", "people", "into",
        "year", "your", "good", "some", "could", "them", "see", "other", "than", "then", "now",
        "look", "only", "come", "its", "over", "think", "also", "back", "after", "use", "two",
        "how", "our", "work", "first", "well", "way", "even", "new", "want", "because", "any",
        "these", "give", "day", "most", "us", "is", "are", "was", "were", "been", "being", "am",
        "has", "had", "did", "does", "done", "got", "going", "went", "gone", "made", "said",
        "hello", "hey", "hi", "bye", "morning", "afternoon", "evening", "night", "sleep", "wake",
        "today", "tomorrow", "yesterday", "week", "month", "tonight", "later", "soon", "always",
        "never", "sometimes", "maybe", "really", "very", "much", "many", "more", "less", "great",
        "awesome", "amazing", "cool", "nice", "fine", "best", "better", "bad", "worse", "sorry",
        "please", "thank", "thanks", "welcome", "happy", "sad", "love", "miss", "hate", "care",
        "need", "help", "call", "text", "send", "message", "photo", "video", "music", "song",
        "phone", "app", "keyboard", "screen", "home", "house", "room", "school", "office", "city",
        "food", "water", "coffee", "tea", "eat", "drink", "play", "game", "movie", "book", "read",
        "write", "talk", "speak", "listen", "watch", "wait", "stop", "start", "open", "close",
        "buy", "pay", "money", "price", "free", "fast", "slow", "big", "small", "long", "short",
        "old", "young", "right", "wrong", "true", "false", "yes", "sure", "okay", "friend",
        "friends", "family", "brother", "sister", "mother", "father", "baby", "boy", "girl", "bro",
        "man", "woman", "name", "place", "world", "life", "heart", "mind", "hope", "dream",
        "smile", "laugh", "cry", "feel", "feeling", "beautiful", "pretty", "cute", "smart", "kind",
        "funny", "easy", "hard", "busy", "ready", "here", "where", "why", "everyone", "everything",
        "something", "anything", "nothing", "someone", "anyone", "already", "again", "before",
        "still", "every", "each", "both", "while", "since", "until", "without", "between",
        "through", "during", "around", "under", "above", "behind", "together", "alone", "birthday",
        "congratulations", "excuse", "problem", "answer", "question", "idea", "plan", "meeting",
        "party", "trip", "car", "bus", "train", "road", "weather", "rain", "sun", "cold", "hot",
        "warm", "language", "English", "Bangla", "Bengali", "Hindi", "Spanish", "French", "German",
        "Portuguese", "Arabic", "Urdu", "translate", "translation", "theme", "color", "light", "dark",
        "settings", "update", "download", "install", "share", "copy", "paste", "cut", "delete",
        "dismiss", "hide", "return", "newline", "enter", "space", "spacebar", "shift", "caps",
        "button", "buttons", "option", "options", "menu", "search", "check", "email", "address",
        "number", "password", "account", "login", "save", "change", "create", "build", "design",
        "style", "custom", "picture", "image", "camera", "post", "story", "comment", "reply",
        "follow", "profile", "status", "chat", "group", "voice", "note", "file", "link", "page",
        "site", "online", "offline", "data", "battery", "sound", "volume", "bright", "power",
        "restart", "working", "looking", "getting", "making", "taking", "coming", "doing", "having",
        "saying", "thinking", "trying", "waiting", "calling", "talking", "asking", "giving",
        "telling", "showing", "keeping", "leaving", "bringing", "turning", "moving", "running",
        "walking", "playing", "eating", "drinking", "sleeping", "studying", "reading", "writing",
        "watching", "listening", "sending", "buying", "missing", "loving", "hating", "hoping",
        "wishing", "editing", "cutting", "typing", "clicking", "pressing", "tapping", "scrolling",
        "professional", "formal", "casual", "polite", "romantic", "sarcastic", "poetic", "perfect",
        "different", "important", "favorite", "remember", "forget", "understand", "probably",
        "actually", "literally", "seriously", "obviously", "definitely", "especially", "finally",
        "however", "though", "almost", "enough", "quite", "rather", "simply", "suddenly",
        "usually", "whether", "within", "join", "team", "server", "Minecraft", "Roblox", "Discord",
        "Instagram", "WhatsApp", "YouTube", "Google", "Android", "diamond", "iron", "gold", "wood",
        "stone", "craft", "mine", "base", "portal", "armor", "sword", "survive", "creative",
        "multiplayer", "clutch", "respawn", "match", "win", "lose", "level", "score", "skill",
        "rank", "pro", "noob", "epic", "insane", "crazy", "wild", "chill", "vibe", "mood", "fire",
        "lit", "based", "real", "facts", "cap", "believe", "receive", "achieve", "separate", "weird",
        "excited", "exited", "interesting", "knowledge", "necessary", "success", "surprise", "truly",
        "useful", "helpful", "business", "calendar", "government", "foreign", "spelling", "grammar",
        "sentence", "paragraph", "meaning", "tone", "fix", "auto", "autocorrect", "smart", "dinner",
        "lunch", "breakfast", "snack", "pizza", "burger", "rice", "curry", "chicken", "fish", "sweet",
        "cake", "ice", "cream", "mango", "banana", "apple", "orange", "juice", "milk", "sugar",
        "salt", "spicy", "tasty", "delicious", "hungry", "thirsty", "tired", "sick", "doctor",
        "medicine", "hospital", "rest", "relax", "enjoy", "fun", "joke", "proud", "lucky", "bless",
        "peace", "safe", "careful", "hurry", "late", "early", "finished", "started", "forgot",
        "remembered", "found", "lost", "broken", "fixed", "clean", "dirty", "loud", "quiet", "strong",
        "weak", "heavy", "soft", "bitter", "fresh", "extra", "special", "normal", "simple", "quick",
        "possible", "impossible", "correct", "mistake", "reason", "result", "moment", "minute",
        "hour", "second", "forever", "add", "allow", "appear", "apply", "area", "arm", "art", "ask",
        "available", "away", "back", "bag", "ball", "bank", "bar", "beach", "bear", "beat", "bed",
        "begin", "behavior", "bend", "bill", "bird", "bit", "black", "block", "blood", "blue",
        "board", "boat", "body", "born", "boss", "box", "brain", "break", "bridge", "bright", "bring",
        "brown", "budget", "bug", "bugs", "burn", "button", "camera", "camp", "card", "carry", "case",
        "cat", "catch", "cause", "center", "certain", "chair", "chance", "chapter", "character",
        "charge", "cheap", "child", "children", "choice", "choose", "church", "circle", "class",
        "clear", "click", "climb", "clock", "clothes", "cloud", "club", "coat", "code", "college",
        "comfort", "common", "company", "compare", "complete", "computer", "concern", "condition",
        "connect", "consider", "contact", "content", "continue", "control", "conversation", "cook",
        "corner", "cost", "count", "country", "couple", "course", "cover", "crash", "credit", "cross",
        "crowd", "cup", "current", "cursor", "customer", "cycle", "dad", "daily", "damage", "dance",
        "danger", "date", "dead", "deal", "dear", "decide", "decision", "deep", "degree", "delay",
        "deliver", "depend", "describe", "desk", "detail", "develop", "device", "dictionary", "die",
        "difference", "difficult", "direction", "discover", "discuss", "distance", "divide", "dog",
        "door", "double", "doubt", "draw", "dress", "drive", "drop", "dry", "due", "earth", "east",
        "edge", "edit", "effect", "effort", "egg", "eight", "either", "else", "emoji", "emojis",
        "empty", "end", "energy", "engine", "ensure", "environment", "equal", "error", "errors",
        "escape", "especially", "event", "ever", "exact", "exam", "example", "excellent", "except",
        "exist", "expect", "experience", "explain", "express", "eye", "eyes", "face", "fact", "fail",
        "fair", "fall", "false", "famous", "fan", "far", "farm", "fear", "feature", "features",
        "feed", "feedback", "field", "fight", "figure", "fill", "film", "final", "find", "finger",
        "finish", "five", "flag", "flat", "flight", "floor", "flower", "fly", "focus", "folder",
        "foot", "football", "force", "forest", "form", "format", "forward", "four", "fresh", "front",
        "fruit", "full", "future", "garden", "gas", "gate", "general", "gift", "glass", "glitch",
        "goal", "god", "grab", "grade", "grand", "grass", "green", "ground", "grow", "guess", "guide",
        "gun", "guy", "guys", "hair", "half", "hall", "hand", "hands", "hang", "happen", "haptic",
        "haptics", "hat", "head", "health", "hear", "heat", "heaven", "hell", "hello", "hero", "high",
        "hill", "history", "hit", "hold", "hole", "holiday", "honest", "horse", "hospital", "hotel",
        "huge", "human", "humor", "hundred", "hurt", "husband", "ice", "icon", "icons", "ignore",
        "ill", "imagine", "immediately", "improve", "include", "increase", "index", "info", "inside",
        "instead", "interest", "internet", "invite", "island", "issue", "issues", "item", "items",
        "jacket", "job", "join", "journey", "joy", "jump", "keep", "key", "keys", "kick", "kid",
        "kids", "kill", "king", "kitchen", "knee", "knife", "lack", "lady", "lake", "land", "large",
        "last", "laugh", "law", "layer", "layout", "lazy", "lead", "learn", "least", "leave", "left",
        "leg", "lend", "letter", "library", "lie", "lift", "line", "lip", "list", "live", "load",
        "local", "lock", "lonely", "loop", "low", "luck", "machine", "mad", "magic", "mail", "main",
        "major", "manage", "map", "mark", "market", "marry", "matter", "maybe", "meal", "mean",
        "measure", "media", "meet", "member", "memory", "mention", "mess", "metal", "middle", "might",
        "mile", "million", "mirror", "mix", "mobile", "mode", "model", "modern", "mom", "mood",
        "moon", "mostly", "mountain", "mouth", "move", "movie", "music", "must", "natural", "nature",
        "near", "nearly", "neck", "negative", "neighbor", "neither", "network", "news", "next",
        "nine", "nobody", "noise", "none", "north", "nose", "notice", "now", "object", "occur",
        "ocean", "offer", "office", "often", "oil", "once", "onto", "opinion", "order", "original",
        "other", "outside", "own", "owner", "pack", "pain", "paint", "pair", "paper", "parent",
        "park", "part", "pass", "past", "path", "pause", "pen", "pencil", "percent", "period",
        "permission", "person", "personal", "pick", "piece", "pink", "pipe", "plan", "plane", "plant",
        "plate", "plus", "pocket", "point", "police", "poor", "popular", "positive", "pour", "practice",
        "pray", "prefer", "prepare", "present", "press", "pressure", "prevent", "print", "private",
        "process", "product", "program", "project", "promise", "proof", "protect", "prove", "provide",
        "public", "pull", "purple", "purpose", "push", "put", "quality", "quarter", "queen", "question",
        "quick", "quite", "race", "radio", "raise", "random", "range", "rate", "reach", "react",
        "ready", "realize", "recent", "recognize", "record", "red", "reduce", "refuse", "region",
        "regular", "relate", "release", "relief", "remain", "remove", "repeat", "replace", "report",
        "request", "require", "research", "reset", "respect", "respond", "response", "result",
        "reveal", "review", "ride", "ring", "rise", "risk", "river", "rock", "role", "roll", "roof",
        "rose", "round", "row", "rule", "rules", "rush", "sad", "safety", "sale", "same", "sand",
        "satisfy", "scene", "science", "scroll", "sea", "season", "seat", "secret", "section",
        "secure", "seem", "select", "self", "sell", "sense", "serious", "serve", "service", "set",
        "seven", "several", "shadow", "shake", "shape", "sharp", "sheet", "shelf", "shell", "shine",
        "ship", "shirt", "shock", "shoe", "shoes", "shoot", "shop", "short", "shot", "shoulder",
        "shout", "show", "shut", "side", "sign", "signal", "silence", "silent", "silly", "silver",
        "similar", "sing", "single", "sink", "sit", "situation", "six", "size", "skin", "sky",
        "slide", "slightly", "slip", "slow", "smell", "smoke", "smooth", "snap", "snow", "social",
        "society", "sock", "solution", "solve", "somebody", "somehow", "song", "soon", "sort",
        "soul", "source", "south", "speak", "speed", "spell", "spend", "spin", "spirit", "spite",
        "split", "sport", "spot", "spread", "spring", "square", "stage", "stairs", "stand", "standard",
        "star", "stars", "state", "station", "stay", "steal", "step", "stick", "sticker", "stickers",
        "stomach", "stop", "store", "storm", "straight", "strange", "street", "stress", "stretch",
        "strike", "string", "student", "study", "stuff", "stupid", "subject", "submit", "such",
        "sudden", "suffer", "suggest", "suggestion", "suggestions", "suit", "summer", "sunday",
        "super", "support", "suppose", "surface", "survive", "switch", "symbol", "symbols", "system",
        "table", "tail", "talk", "tall", "tap", "task", "taste", "teach", "teacher", "tear", "teeth",
        "tell", "temperature", "ten", "tend", "term", "terrible", "test", "than", "thank", "thick",
        "thin", "thing", "things", "third", "thirty", "thousand", "three", "throat", "throw", "thumb",
        "ticket", "tie", "tight", "till", "tiny", "tip", "title", "today", "toe", "toilet", "tone",
        "tongue", "tool", "tools", "tooth", "top", "topic", "total", "touch", "tough", "tour",
        "toward", "towards", "tower", "town", "toy", "track", "trade", "traffic", "trail", "train",
        "travel", "treat", "tree", "trend", "trick", "trouble", "truck", "trust", "truth", "try",
        "turn", "twelve", "twenty", "twice", "type", "ugly", "uncle", "under", "union", "unit",
        "unless", "unlike", "upper", "upset", "urban", "usual", "vacation", "valid", "valley",
        "value", "van", "various", "version", "view", "village", "visit", "visual", "voice", "vote",
        "wait", "wake", "walk", "wall", "war", "warm", "warn", "wash", "waste", "watch", "wave",
        "wear", "weather", "web", "website", "wedding", "weekend", "weight", "west", "wet", "wheel",
        "whenever", "wherever", "whichever", "whisper", "white", "whole", "whom", "whose", "wide",
        "wife", "will", "willing", "wind", "window", "wine", "wing", "winter", "wipe", "wire",
        "wise", "wish", "woman", "women", "wonder", "wonderful", "word", "words", "worker", "worry",
        "worth", "would", "wrap", "wrist", "writer", "wrong", "yard", "yeah", "yellow", "yet",
        "your", "yourself", "zero", "zone"
    )

    private val dictionarySet = HashSet<String>(dictionary.size * 2).apply {
        for (w in dictionary) add(w.lowercase())
    }

    private val commonSuffixes = arrayOf(
        "ation", "ition", "ement", "ment", "ness", "less", "able", "ible", "tion", "sion",
        "ings", "ally", "ical", "ful", "ing", "est", "ers", "ies", "ied", "ive", "ous", "ize", "ise",
        "ed", "er", "es", "ly", "s"
    )

    // Approximate QWERTY key coordinates for strict proximity typo checks
    private val keyPos: Map<Char, Pair<Int, Int>> = mapOf(
        'q' to (0 to 0), 'w' to (1 to 0), 'e' to (2 to 0), 'r' to (3 to 0), 't' to (4 to 0),
        'y' to (5 to 0), 'u' to (6 to 0), 'i' to (7 to 0), 'o' to (8 to 0), 'p' to (9 to 0),
        'a' to (0 to 1), 's' to (1 to 1), 'd' to (2 to 1), 'f' to (3 to 1), 'g' to (4 to 1),
        'h' to (5 to 1), 'j' to (6 to 1), 'k' to (7 to 1), 'l' to (8 to 1),
        'z' to (1 to 2), 'x' to (2 to 2), 'c' to (3 to 2), 'v' to (4 to 2), 'b' to (5 to 2),
        'n' to (6 to 2), 'm' to (7 to 2)
    )

    private val nextWords = mapOf(
        "i" to listOf("am", "will", "have"),
        "i'm" to listOf("good", "on", "so"),
        "how" to listOf("are", "is", "about"),
        "are" to listOf("you", "we", "they"),
        "thank" to listOf("you", "so", "god"),
        "thanks" to listOf("for", "a", "bro"),
        "good" to listOf("morning", "night", "job"),
        "see" to listOf("you", "ya", "soon"),
        "love" to listOf("you", "it", "this"),
        "what" to listOf("are", "is", "do"),
        "where" to listOf("are", "is", "do"),
        "can" to listOf("you", "I", "we"),
        "do" to listOf("you", "not", "it"),
        "have" to listOf("a", "to", "you"),
        "on" to listOf("my", "the", "time"),
        "in" to listOf("the", "a", "my"),
        "to" to listOf("the", "you", "be"),
        "for" to listOf("you", "the", "me"),
        "with" to listOf("you", "me", "the"),
        "happy" to listOf("birthday", "to", "for"),
        "my" to listOf("friend", "phone", "name"),
        "your" to listOf("name", "phone", "day"),
        "please" to listOf("send", "let", "check"),
        "let" to listOf("me", "us", "it"),
        "don't" to listOf("know", "worry", "think"),
        "yes" to listOf("I", "sure", "please"),
        "no" to listOf("problem", "worries", "way"),
        "sorry" to listOf("for", "I", "bro"),
        "want" to listOf("to", "some", "a"),
        "going" to listOf("to", "home", "out"),
        "come" to listOf("here", "to", "on"),
        "miss" to listOf("you", "it", "my"),
        "you" to listOf("are", "can", "know"),
        "bro" to listOf("come", "how", "what")
    )

    fun isKnownWord(rawLower: String): Boolean {
        if (rawLower.isEmpty()) return true
        if (dictionarySet.contains(rawLower)) return true
        // Simple English morphological suffix check to avoid replacing valid inflected words
        for (suf in commonSuffixes) {
            if (rawLower.length > suf.length + 2 && rawLower.endsWith(suf)) {
                val stem = rawLower.substring(0, rawLower.length - suf.length)
                if (dictionarySet.contains(stem)) return true
                if (dictionarySet.contains(stem + "e")) return true
                if (stem.length >= 3 && stem.last() == stem[stem.length - 2] &&
                    dictionarySet.contains(stem.substring(0, stem.length - 1))
                ) return true
                if ((suf == "es" || suf == "ed" || suf == "er") && stem.endsWith("i")) {
                    val yStem = stem.substring(0, stem.length - 1) + "y"
                    if (dictionarySet.contains(yStem)) return true
                }
            }
        }
        return false
    }

    /**
     * @param level 0 = Off, 1 = Conservative (exact known typos & contractions only),
     *              2 = Smart (exact typos + strict distance-1 transposition/adjacent-key for len >= 5)
     */
    fun autoCorrectWord(word: String, level: Int = 1): String? {
        if (level <= 0 || word.isEmpty()) return null
        val lower = word.lowercase()

        // Don't touch ALL-CAPS acronyms (e.g. NASA, API, APK, OK)
        if (word.length >= 2 && word.all { !it.isLetter() || it.isUpperCase() }) return null

        // Leave known valid English words (including common inflections) untouched, except standalone "i"
        if (lower != "i" && isKnownWord(lower)) return null

        // 1. High-confidence exact typo / contraction map
        typoMap[lower]?.let { replacement ->
            val styled = applyCasing(word, replacement)
            return if (styled != word) styled else null
        }

        // Conservative mode stops here: NEVER guesses or rewrites unknown words (names, slang, etc.)
        if (level < 2) return null

        // 2. Smart mode: strict distance-1 ONLY for lowercase words length >= 5
        //    (must be an adjacent transposition OR a 1-key QWERTY-neighbor substitution)
        if (word.length < 5) return null
        if (word[0].isUpperCase()) return null // Protect proper nouns / names
        for (ch in word) {
            if (!ch.isLetter()) return null
        }

        var best: String? = null
        var bestScore = Float.MAX_VALUE
        val len = lower.length

        for (idx in dictionary.indices) {
            val cand = dictionary[idx]
            val cl = cand.lowercase()
            if (cl.length != len) continue // Same-length substitution or adjacent swap only (very high precision)
            val d = damerauDistanceLimit1(lower, cl)
            if (d == 1) {
                val isSwap = isSingleAdjacentTransposition(lower, cl)
                val proxPenalty = if (isSwap) 0.05f else keyboardMismatchPenalty(lower, cl)
                // Reject distant unrelated key substitutions
                if (!isSwap && proxPenalty > 0.25f) continue
                val score = proxPenalty + idx * 0.0005f
                if (score < bestScore) {
                    bestScore = score
                    best = cand
                }
            }
        }
        if (best == null) return null
        val styled = applyCasing(word, best)
        return if (styled != word) styled else null
    }

    fun getSuggestions(currentWord: String, previousWord: String): List<String> {
        if (currentWord.isBlank()) {
            val prevKey = previousWord.lowercase().trim()
            return nextWords[prevKey] ?: listOf("the", "I", "you")
        }

        val lower = currentWord.lowercase()
        val out = ArrayList<String>(3)

        // Slot 1: direct high-confidence typo correction first
        typoMap[lower]?.let { rep ->
            val styled = applyCasing(currentWord, rep)
            if (!out.any { it.equals(styled, ignoreCase = true) }) out.add(styled)
        }

        // Exact prefix matches ordered by frequency
        for (w in dictionary) {
            val wl = w.lowercase()
            if (wl.startsWith(lower)) {
                val styled = if (currentWord[0].isUpperCase() && w[0].isLowerCase()) {
                    w.replaceFirstChar { it.uppercaseChar() }
                } else {
                    w
                }
                if (!out.any { it.equals(styled, ignoreCase = true) }) {
                    out.add(styled)
                    if (out.size >= 3) break
                }
            }
        }

        // Keep typed word itself visible if valid or no better exact match exists
        if (!out.any { it.equals(currentWord, ignoreCase = true) } && out.size < 3) {
            out.add(currentWord)
        }

        // Strict distance-1 suggestion fallback only for words >= 4 chars when fewer than 3 matches
        if (out.size < 3 && lower.length >= 4 && lower.all { it.isLetter() }) {
            for (w in dictionary) {
                val wl = w.lowercase()
                if (wl.length == lower.length && damerauDistanceLimit1(lower, wl) == 1) {
                    val isSwap = isSingleAdjacentTransposition(lower, wl)
                    val ok = isSwap || keyboardMismatchPenalty(lower, wl) <= 0.25f
                    if (ok && !out.any { it.equals(w, ignoreCase = true) }) {
                        out.add(w)
                        if (out.size >= 3) break
                    }
                }
            }
        }

        // Never pad with random unrelated words or duplicate currentWord
        while (out.size < 3) out.add("")
        return out.take(3)
    }

    private fun isSingleAdjacentTransposition(a: String, b: String): Boolean {
        if (a.length != b.length) return false
        val diffs = ArrayList<Int>(3)
        for (i in a.indices) {
            if (a[i] != b[i]) {
                diffs.add(i)
                if (diffs.size > 2) return false
            }
        }
        if (diffs.size != 2) return false
        val i = diffs[0]
        val j = diffs[1]
        return j == i + 1 && a[i] == b[j] && a[j] == b[i]
    }

    private fun keyboardMismatchPenalty(a: String, b: String): Float {
        var total = 0f
        for (i in a.indices) {
            if (a[i] != b[i]) {
                val p1 = keyPos[a[i]]
                val p2 = keyPos[b[i]]
                if (p1 != null && p2 != null) {
                    val dist = abs(p1.first - p2.first) + abs(p1.second - p2.second)
                    total += if (dist <= 1) 0.10f else if (dist == 2) 0.22f else 0.70f
                } else {
                    total += 0.70f
                }
            }
        }
        return total
    }

    private fun applyCasing(original: String, target: String): String {
        if (original.isEmpty()) return target
        if (target[0].isUpperCase() && (target == "I" || target.startsWith("I'") || target == "OK")) {
            return target
        }
        val allUpper = original.length > 1 && original.all { !it.isLetter() || it.isUpperCase() }
        if (allUpper) return target.uppercase()
        if (original[0].isUpperCase() && target[0].isLowerCase()) {
            return target.replaceFirstChar { it.uppercaseChar() }
        }
        return target
    }

    private fun damerauDistanceLimit1(a: String, b: String): Int {
        if (a == b) return 0
        val m = a.length
        val n = b.length
        if (abs(m - n) > 1) return 2
        val dp = Array(m + 1) { IntArray(n + 1) }
        for (i in 0..m) dp[i][0] = i
        for (j in 0..n) dp[0][j] = j
        for (i in 1..m) {
            var rowMin = Int.MAX_VALUE
            for (j in 1..n) {
                val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                var v = min(min(dp[i - 1][j] + 1, dp[i][j - 1] + 1), dp[i - 1][j - 1] + cost)
                if (i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) {
                    v = min(v, dp[i - 2][j - 2] + 1)
                }
                dp[i][j] = v
                if (v < rowMin) rowMin = v
            }
            if (rowMin > 1) return 2
        }
        return dp[m][n]
    }
}
