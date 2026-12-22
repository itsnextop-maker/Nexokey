import { useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Heart,
  Loader2,
  Mic,
  MicOff,
  Pin,
  Plus,
  Search,
  Star,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { ClipboardItem, EmojiItem, StickerItem } from '../../types/nexokey';
import { EMOJI_CATALOG, SKIN_TONES, STICKER_CATALOG, STICKER_PACKS } from '../../data/keyboardData';

interface EmojiPanelProps {
  isLight: boolean;
  recentEmojis: string[];
  favoriteEmojis: string[];
  lastWord: string;
  onSelectEmoji: (emoji: string) => void;
  onToggleFavorite: (emoji: string) => void;
  onClose: () => void;
}

const EMOJI_CATEGORIES = ['All', 'Recent', 'Favorites', 'Smileys', 'Gestures', 'Hearts', 'Nature', 'Food', 'Objects', 'Symbols'] as const;

export function EmojiPanel({
  isLight,
  recentEmojis,
  favoriteEmojis,
  lastWord,
  onSelectEmoji,
  onToggleFavorite,
  onClose,
}: EmojiPanelProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof EMOJI_CATEGORIES)[number]>('All');
  const [skinToneIdx, setSkinToneIdx] = useState(0);

  const surface = isLight ? 'bg-white/95 border-zinc-200 text-zinc-900' : 'bg-[#121020]/95 border-violet-500/20 text-zinc-100';
  const muted = isLight ? 'text-zinc-500' : 'text-zinc-400';

  const applyTone = (item: EmojiItem) => {
    const mod = SKIN_TONES[skinToneIdx]?.mod || '';
    return item.supportsSkinTone && mod ? item.char + mod : item.char;
  };

  const suggested = lastWord
    ? EMOJI_CATALOG.filter((e) =>
        e.keywords.some((k) => lastWord.toLowerCase().includes(k)) || e.name.includes(lastWord.toLowerCase())
      ).slice(0, 6)
    : [];

  const filtered = (() => {
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return EMOJI_CATALOG.filter(
        (e) => e.name.includes(q) || e.keywords.some((k) => k.includes(q)) || e.category.toLowerCase().includes(q)
      );
    }
    if (category === 'Recent') {
      return recentEmojis.map((c) => EMOJI_CATALOG.find((e) => e.char === c) || { char: c, name: c, keywords: [], category: 'Smileys' as const });
    }
    if (category === 'Favorites') {
      return favoriteEmojis.map((c) => EMOJI_CATALOG.find((e) => e.char === c) || { char: c, name: c, keywords: [], category: 'Smileys' as const });
    }
    if (category === 'All') return EMOJI_CATALOG;
    return EMOJI_CATALOG.filter((e) => e.category === category);
  })();

  return (
    <div className={`border rounded-xl p-3 space-y-2.5 ${surface}`}>
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${muted}`} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search emoji (e.g. love, tea, dhonnobad)..."
            className={`w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border outline-none ${
              isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/30 border-white/10'
            }`}
          />
        </div>
        <div className="flex items-center gap-1" title="Skin tone">
          {SKIN_TONES.map((t, idx) => (
            <button
              key={t.label}
              onClick={() => setSkinToneIdx(idx)}
              className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center border ${
                skinToneIdx === idx ? 'border-violet-500 scale-110' : 'border-transparent opacity-70'
              }`}
              title={`Skin tone: ${t.label}`}
            >
              {'👋' + t.mod}
            </button>
          ))}
        </div>
        <button onClick={onClose} className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}>
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto nexokey-scroll pb-0.5">
        {EMOJI_CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => {
              setCategory(c);
              setQuery('');
            }}
            className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap shrink-0 transition-colors ${
              category === c && !query
                ? 'bg-violet-600 text-white'
                : isLight
                ? 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                : 'bg-white/5 text-zinc-300 hover:bg-white/10'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {suggested.length > 0 && !query && (
        <div className="flex items-center gap-2 text-xs">
          <span className={muted}>Suggested:</span>
          {suggested.map((s) => (
            <button
              key={s.char}
              onClick={() => onSelectEmoji(applyTone(s))}
              className="text-lg hover:scale-125 transition-transform"
              title={s.name}
            >
              {applyTone(s)}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className={`text-xs py-6 text-center ${muted}`}>No matching emojis yet.</div>
      ) : (
        <div className="grid grid-cols-8 sm:grid-cols-10 gap-1 max-h-40 overflow-y-auto nexokey-scroll">
          {filtered.map((item) => {
            const glyph = applyTone(item);
            const isFav = favoriteEmojis.includes(item.char);
            return (
              <div key={item.char + item.name} className="relative group">
                <button
                  onClick={() => onSelectEmoji(glyph)}
                  className={`w-full h-10 rounded-lg text-xl flex items-center justify-center transition-colors ${
                    isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'
                  }`}
                  title={`${item.name} (click star to favorite)`}
                >
                  {glyph}
                </button>
                <button
                  onClick={() => onToggleFavorite(item.char)}
                  className={`absolute top-0.5 right-0.5 w-4 h-4 rounded-full items-center justify-center ${
                    isFav ? 'flex text-amber-400' : 'hidden group-hover:flex text-zinc-400'
                  }`}
                  aria-label="Toggle emoji favorite"
                >
                  <Star className={`w-2.5 h-2.5 ${isFav ? 'fill-amber-400' : ''}`} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface StickersPanelProps {
  isLight: boolean;
  favoriteStickers: string[];
  onToggleFavorite: (id: string) => void;
  onInsertSticker: (sticker: StickerItem) => void;
  onClose: () => void;
}

export function StickersAndGifPanel({
  isLight,
  favoriteStickers,
  onToggleFavorite,
  onInsertSticker,
  onClose,
}: StickersPanelProps) {
  const [tab, setTab] = useState<'stickers' | 'gif'>('stickers');
  const [pack, setPack] = useState('All');
  const [search, setSearch] = useState('');

  const surface = isLight ? 'bg-white/95 border-zinc-200 text-zinc-900' : 'bg-[#121020]/95 border-violet-500/20 text-zinc-100';
  const muted = isLight ? 'text-zinc-500' : 'text-zinc-400';

  const items = STICKER_CATALOG.filter((s) => {
    const matchPack = pack === 'All' || (pack === 'Favorites' ? favoriteStickers.includes(s.id) : s.pack === pack);
    const q = search.trim().toLowerCase();
    const matchSearch = !q || s.label.toLowerCase().includes(q) || s.keywords.some((k) => k.includes(q));
    return matchPack && matchSearch;
  });

  return (
    <div className={`border rounded-xl p-3 space-y-2.5 ${surface}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/10 dark:bg-white/5">
          <button
            onClick={() => setTab('stickers')}
            className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              tab === 'stickers' ? 'bg-violet-600 text-white' : muted
            }`}
          >
            Stickers
          </button>
          <button
            onClick={() => setTab('gif')}
            className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              tab === 'gif' ? 'bg-violet-600 text-white' : muted
            }`}
          >
            GIF Search
          </button>
        </div>
        <button onClick={onClose} className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}>
          <X className="w-4 h-4" />
        </button>
      </div>

      {tab === 'stickers' ? (
        <>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stickers..."
              className={`flex-1 min-w-0 text-xs px-3 py-1.5 rounded-lg border outline-none ${
                isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/30 border-white/10'
              }`}
            />
            <div className="flex items-center gap-1 overflow-x-auto nexokey-scroll">
              {[...STICKER_PACKS, 'Favorites'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPack(p)}
                  className={`px-2 py-1 text-xs rounded-md whitespace-nowrap shrink-0 ${
                    pack === p ? 'bg-violet-600 text-white' : isLight ? 'bg-zinc-100 text-zinc-700' : 'bg-white/5 text-zinc-300'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto nexokey-scroll">
            {items.map((st) => {
              const isFav = favoriteStickers.includes(st.id);
              return (
                <div key={st.id} className="relative group">
                  <button
                    onClick={() => onInsertSticker(st)}
                    className="w-full h-20 rounded-xl p-2 flex flex-col items-center justify-center text-white transition-transform active:scale-95"
                    style={{ background: `linear-gradient(135deg, ${st.accentA}, ${st.accentB})` }}
                    title={`Insert sticker "${st.label}"`}
                  >
                    <span className="font-display font-bold text-lg tracking-tight">{st.glyph}</span>
                    <span className="text-[11px] opacity-85 truncate max-w-full">{st.label}</span>
                  </button>
                  <button
                    onClick={() => onToggleFavorite(st.id)}
                    className={`absolute top-1.5 right-1.5 p-1 rounded-full bg-black/35 text-white`}
                    aria-label="Favorite sticker"
                  >
                    <Heart className={`w-3 h-3 ${isFav ? 'fill-pink-400 text-pink-400' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
          <p className={`text-[11px] ${muted}`}>
            Target apps that reject rich image commits receive a clean text fallback token automatically.
          </p>
        </>
      ) : (
        <div className={`py-6 px-4 text-center rounded-lg border space-y-2 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/25 border-white/10'}`}>
          <div className="text-sm font-semibold">Live GIF Search Not Configured</div>
          <p className={`text-xs max-w-md mx-auto leading-relaxed ${muted}`}>
            NEXOKEY never displays fake GIF results. To enable trending and live GIF search, attach a Tenor or Giphy API key to the backend proxy route on your deployment. In Android Studio, connect Media3/Coil with the IME <code className="font-mono">commitContent</code> API and a share fallback.
          </p>
        </div>
      )}
    </div>
  );
}

interface ClipboardPanelProps {
  isLight: boolean;
  enabled: boolean;
  onToggleEnabled: (val: boolean) => void;
  items: ClipboardItem[];
  onInsert: (text: string) => void;
  onAdd: (text: string, folder: ClipboardItem['folder']) => void;
  onTogglePin: (id: string) => void;
  onToggleFav: (id: string) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}

export function ClipboardPanel({
  isLight,
  enabled,
  onToggleEnabled,
  items,
  onInsert,
  onAdd,
  onTogglePin,
  onToggleFav,
  onDelete,
  onClear,
  onClose,
}: ClipboardPanelProps) {
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState<'All' | 'Pinned' | 'Favorites' | ClipboardItem['folder']>('All');
  const [newSnippet, setNewSnippet] = useState('');
  const [newFolder, setNewFolder] = useState<ClipboardItem['folder']>('Snippets');

  const surface = isLight ? 'bg-white/95 border-zinc-200 text-zinc-900' : 'bg-[#121020]/95 border-violet-500/20 text-zinc-100';
  const muted = isLight ? 'text-zinc-500' : 'text-zinc-400';

  const filtered = items
    .filter((item) => {
      if (folder === 'Pinned' && !item.pinned) return false;
      if (folder === 'Favorites' && !item.favorite) return false;
      if (folder !== 'All' && folder !== 'Pinned' && folder !== 'Favorites' && item.folder !== folder) return false;
      if (search.trim() && !item.text.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);

  return (
    <div className={`border rounded-xl p-3 space-y-2.5 ${surface}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold">Clipboard</h3>
          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => onToggleEnabled(e.target.checked)}
              className="accent-violet-600"
            />
            <span className={muted}>Opt-in history</span>
          </label>
        </div>
        <div className="flex items-center gap-1">
          {items.length > 0 && (
            <button onClick={onClear} className={`text-xs px-2 py-1 rounded-md ${muted} hover:text-red-400`}>
              Clear all
            </button>
          )}
          <button onClick={onClose} className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}>
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search clipboard & snippets..."
          className={`flex-1 min-w-0 text-xs px-3 py-1.5 rounded-lg border outline-none ${
            isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/30 border-white/10'
          }`}
        />
        <div className="flex items-center gap-1 overflow-x-auto nexokey-scroll">
          {(['All', 'Pinned', 'Favorites', 'Snippets', 'Bangla', 'Work'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFolder(f)}
              className={`px-2 py-1 text-xs rounded-md whitespace-nowrap shrink-0 ${
                folder === f ? 'bg-violet-600 text-white' : isLight ? 'bg-zinc-100 text-zinc-700' : 'bg-white/5 text-zinc-300'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={newSnippet}
          onChange={(e) => setNewSnippet(e.target.value)}
          placeholder="Save a reusable snippet..."
          className={`flex-1 min-w-0 text-xs px-3 py-1.5 rounded-lg border outline-none ${
            isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/30 border-white/10'
          }`}
        />
        <select
          value={newFolder}
          onChange={(e) => setNewFolder(e.target.value as ClipboardItem['folder'])}
          className={`text-xs px-2 py-1.5 rounded-lg border ${
            isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/40 border-white/10 text-zinc-100'
          }`}
        >
          <option value="Snippets">Snippets</option>
          <option value="General">General</option>
          <option value="Work">Work</option>
          <option value="Bangla">Bangla</option>
        </select>
        <button
          onClick={() => {
            if (!newSnippet.trim()) return;
            onAdd(newSnippet.trim(), newFolder);
            setNewSnippet('');
          }}
          className="px-2.5 py-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Save
        </button>
      </div>

      <div className="max-h-36 overflow-y-auto nexokey-scroll space-y-1.5">
        {filtered.length === 0 ? (
          <div className={`text-xs py-5 text-center ${muted}`}>
            {enabled ? 'No clipboard entries match this filter.' : 'Clipboard history is paused. Enable opt-in history above or save manual snippets.'}
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className={`flex items-start justify-between gap-2 p-2 rounded-lg border ${
                isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/25 border-white/10'
              }`}
            >
              <button onClick={() => onInsert(item.text)} className="text-left flex-1 min-w-0">
                <div className="text-xs line-clamp-2">{item.text}</div>
                <div className={`text-[11px] mt-0.5 ${muted}`}>
                  {item.folder} {item.pinned ? '· Pinned' : ''}
                </div>
              </button>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => onTogglePin(item.id)}
                  className={`p-1 rounded hover:bg-white/10 ${item.pinned ? 'text-violet-400' : muted}`}
                  title="Pin entry"
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onToggleFav(item.id)}
                  className={`p-1 rounded hover:bg-white/10 ${item.favorite ? 'text-amber-400' : muted}`}
                  title="Favorite entry"
                >
                  <Star className={`w-3.5 h-3.5 ${item.favorite ? 'fill-amber-400' : ''}`} />
                </button>
                <button
                  onClick={() => onDelete(item.id)}
                  className={`p-1 rounded hover:bg-white/10 hover:text-red-400 ${muted}`}
                  title="Delete entry"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

interface VoicePanelProps {
  isLight: boolean;
  onInsert: (text: string) => void;
  onClose: () => void;
}

export function VoicePanel({ isLight, onInsert, onClose }: VoicePanelProps) {
  const [lang, setLang] = useState<'en-US' | 'bn-BD'>('en-US');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [cleaning, setCleaning] = useState(false);
  const [error, setError] = useState('');
  const recRef = useRef<any>(null);

  const runVoiceCleanup = async () => {
    if (!transcript.trim() || cleaning) return;
    setCleaning(true);
    setError('');
    try {
      const res = await fetch('/api/ai/writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: transcript.trim(), action: 'cleanup' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Voice cleanup failed.');
      } else if (data.result) {
        setTranscript(data.result);
      }
    } catch {
      setError('Network error during AI cleanup. You can still insert your raw transcript.');
    } finally {
      setCleaning(false);
    }
  };

  const surface = isLight ? 'bg-white/95 border-zinc-200 text-zinc-900' : 'bg-[#0b0c14]/98 border-indigo-500/25 text-zinc-100';
  const muted = isLight ? 'text-zinc-500' : 'text-zinc-400';

  const SpeechRec =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // noop
      }
    };
  }, []);

  const toggleListen = () => {
    if (!SpeechRec) {
      setError('Speech recognition is not supported in this browser. Try Chromium/Chrome, or Android SpeechRecognizer in the native app.');
      return;
    }
    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        // noop
      }
      setListening(false);
      return;
    }

    setError('');
    try {
      const rec = new SpeechRec();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event: any) => {
        let text = '';
        for (let i = 0; i < event.results.length; i++) {
          text += event.results[i][0].transcript;
        }
        setTranscript(text.trim());
      };

      rec.onerror = (event: any) => {
        const code = event?.error || 'unknown';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setError('Microphone permission denied. Allow mic access in your browser settings to dictate.');
        } else if (code === 'network') {
          setError('Browser speech service requires a network connection. Android offline alternatives: Vosk or on-device SpeechRecognizer.');
        } else {
          setError(`Voice recognition stopped (${code}).`);
        }
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
      };

      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setError('Could not start microphone session.');
      setListening(false);
    }
  };

  return (
    <div className={`border rounded-xl p-3 space-y-3 ${surface}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Voice Typing</h3>
          <p className={`text-xs ${muted}`}>Starts only when you tap Speak · Zero background listening.</p>
        </div>
        <button onClick={onClose} className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}>
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setLang('en-US')}
          className={`px-3 py-1.5 text-xs rounded-lg ${lang === 'en-US' ? 'bg-violet-600 text-white' : isLight ? 'bg-zinc-100' : 'bg-white/5'}`}
        >
          English (US)
        </button>
        <button
          onClick={() => setLang('bn-BD')}
          className={`px-3 py-1.5 text-xs rounded-lg ${lang === 'bn-BD' ? 'bg-violet-600 text-white' : isLight ? 'bg-zinc-100' : 'bg-white/5'}`}
        >
          Bangla (BD)
        </button>
        <button
          onClick={toggleListen}
          className={`ml-auto px-4 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 text-white ${
            listening ? 'bg-red-600 hover:bg-red-500' : 'bg-violet-600 hover:bg-violet-500'
          }`}
        >
          {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          {listening ? 'Stop' : 'Speak'}
        </button>
      </div>

      {error && (
        <div className={`text-xs p-2.5 rounded-lg border ${isLight ? 'bg-red-50 border-red-200 text-red-700' : 'bg-red-950/40 border-red-500/30 text-red-200'}`}>
          {error}
        </div>
      )}

      <div className={`min-h-14 p-2.5 rounded-lg border text-sm ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/30 border-white/10'}`}>
        {transcript || <span className={`text-xs ${muted}`}>{listening ? 'Listening...' : 'Transcript preview will appear here.'}</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => {
            if (!transcript.trim()) return;
            onInsert(transcript.trim());
            setTranscript('');
          }}
          disabled={!transcript.trim()}
          className="px-3 py-1.5 text-xs font-medium bg-[#5b6ef5] hover:bg-[#4e61e8] text-white rounded-md disabled:opacity-40"
        >
          Insert Transcript
        </button>
        <button
          onClick={runVoiceCleanup}
          disabled={!transcript.trim() || cleaning}
          className="px-3 py-1.5 text-xs font-medium border border-indigo-500/40 text-indigo-300 hover:bg-indigo-500/15 rounded-md disabled:opacity-40 flex items-center gap-1"
        >
          {cleaning && <Loader2 className="w-3 h-3 animate-spin" />}
          AI Clean Up
        </button>
        <button
          onClick={() => setTranscript('')}
          disabled={!transcript}
          className={`px-2.5 py-1.5 text-xs rounded-md disabled:opacity-40 ${muted}`}
        >
          Clear
        </button>
      </div>
    </div>
  );
}

interface HandwritingPanelProps {
  isLight: boolean;
  onInsert: (text: string) => void;
  onClose: () => void;
}

export function HandwritingPanel({ isLight, onInsert, onClose }: HandwritingPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Array<Array<{ x: number; y: number }>>>([]);
  const [activeStroke, setActiveStroke] = useState<Array<{ x: number; y: number }>>([]);
  const [lang, setLang] = useState<'auto' | 'en' | 'bn'>('auto');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [candidates, setCandidates] = useState<string[]>([]);
  const [note, setNote] = useState('');

  const surface = isLight ? 'bg-white/95 border-zinc-200 text-zinc-900' : 'bg-[#121020]/95 border-violet-500/20 text-zinc-100';
  const muted = isLight ? 'text-zinc-500' : 'text-zinc-400';

  const redraw = (allStrokes: Array<Array<{ x: number; y: number }>>, current: Array<{ x: number; y: number }>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = isLight ? '#ffffff' : '#0c0b16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle baseline guide
    ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(16, canvas.height * 0.72);
    ctx.lineTo(canvas.width - 16, canvas.height * 0.72);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = isLight ? '#18181b' : '#f5f3ff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawPath = (pts: Array<{ x: number; y: number }>) => {
      if (pts.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    };

    allStrokes.forEach(drawPath);
    if (current.length > 0) drawPath(current);
  };

  useEffect(() => {
    redraw(strokes, activeStroke);
  });

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleRecognize = async () => {
    if (strokes.length === 0) {
      setError('Draw a letter or word on the pad first.');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    setLoading(true);
    setError('');
    setCandidates([]);
    setNote('');

    try {
      const imageBase64 = canvas.toDataURL('image/png');
      const res = await fetch('/api/ai/handwriting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mimeType: 'image/png', language: lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Recognition failed.');
      } else {
        setCandidates(data.candidates || []);
        setNote(data.note || (data.candidates?.length ? '' : 'No legible text detected. Try writing larger strokes.'));
      }
    } catch {
      setError('Network error during handwriting recognition. Never faked offline.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`border rounded-xl p-3 space-y-2.5 ${surface}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Handwriting Pad</h3>
          <p className={`text-xs ${muted}`}>Draw letters or words · Sent to server vision recognition only when you click Recognize.</p>
        </div>
        <button onClick={onClose} className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}>
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {([
          { id: 'auto', label: 'Auto (EN/BN)' },
          { id: 'en', label: 'English' },
          { id: 'bn', label: 'Bangla' },
        ] as const).map((item) => (
          <button
            key={item.id}
            onClick={() => setLang(item.id)}
            className={`px-2.5 py-1 text-xs rounded-md ${
              lang === item.id ? 'bg-violet-600 text-white' : isLight ? 'bg-zinc-100' : 'bg-white/5'
            }`}
          >
            {item.label}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => setStrokes((s) => s.slice(0, -1))}
            disabled={strokes.length === 0}
            className={`px-2 py-1 text-xs rounded-md flex items-center gap-1 disabled:opacity-40 ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            onClick={() => {
              setStrokes([]);
              setCandidates([]);
              setNote('');
              setError('');
            }}
            className={`px-2 py-1 text-xs rounded-md flex items-center gap-1 ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}
          >
            <Eraser className="w-3.5 h-3.5" />
            Clear
          </button>
          <button
            onClick={handleRecognize}
            disabled={loading || strokes.length === 0}
            className="px-3 py-1 text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white rounded-md flex items-center gap-1 disabled:opacity-40"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Recognize
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={160}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setActiveStroke([getPoint(e)]);
        }}
        onPointerMove={(e) => {
          if (activeStroke.length === 0) return;
          setActiveStroke((prev) => [...prev, getPoint(e)]);
        }}
        onPointerUp={() => {
          if (activeStroke.length > 0) {
            setStrokes((prev) => [...prev, activeStroke]);
            setActiveStroke([]);
          }
        }}
        className={`w-full h-36 rounded-lg border cursor-crosshair touch-none ${
          isLight ? 'border-zinc-300' : 'border-white/15'
        }`}
      />

      {error && (
        <div className={`text-xs p-2 rounded-lg border ${isLight ? 'bg-red-50 border-red-200 text-red-700' : 'bg-red-950/40 border-red-500/30 text-red-200'}`}>
          {error}
        </div>
      )}

      {(candidates.length > 0 || note) && (
        <div className="space-y-1.5">
          {candidates.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-xs ${muted}`}>Candidates:</span>
              {candidates.map((cand) => (
                <button
                  key={cand}
                  onClick={() => onInsert(cand)}
                  className="px-3 py-1.5 text-sm font-medium rounded-lg bg-violet-600/20 hover:bg-violet-600 hover:text-white border border-violet-500/30 transition-colors"
                >
                  {cand}
                </button>
              ))}
            </div>
          )}
          {note && <div className={`text-xs ${muted}`}>{note}</div>}
        </div>
      )}
    </div>
  );
}
