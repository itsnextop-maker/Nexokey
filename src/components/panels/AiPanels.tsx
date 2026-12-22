import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  CornerDownLeft,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { ChatMessage, TranslationRecord } from '../../types/nexokey';
import { CLEVERTYPE_TONES, TRANSLATION_LANGUAGES } from '../../data/keyboardData';

interface SharedPanelProps {
  activeText: string;
  isLight: boolean;
  onInsert: (text: string) => void;
  onReplaceAll: (text: string) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
  initialMode?: 'grammar' | 'tone';
}

const WRITING_ACTIONS: Array<{ id: string; label: string }> = [
  { id: 'grammar', label: 'Fix Grammar' },
  { id: 'spelling', label: 'Spelling' },
  { id: 'punctuation', label: 'Punctuation' },
  { id: 'rewrite', label: 'Paraphrase' },
  { id: 'clarity', label: 'Clarity' },
  { id: 'shorten', label: 'Shorten' },
  { id: 'expand', label: 'Expand' },
  { id: 'summarize', label: 'Summarize' },
  { id: 'continue', label: 'Continue' },
  { id: 'caption', label: 'IG Caption' },
  { id: 'reply', label: 'Clever Reply' },
  { id: 'explain', label: 'Explain' },
];

const TONES = CLEVERTYPE_TONES;

export function AiWritingPanel({
  activeText,
  isLight,
  onInsert,
  onReplaceAll,
  onClose,
  onNotify,
  initialMode = 'grammar',
}: SharedPanelProps) {
  const [selectedAction, setSelectedAction] = useState(initialMode === 'tone' ? 'tone' : 'grammar');
  const [selectedTone, setSelectedTone] = useState('Professional');
  const [customNote, setCustomNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ result: string; summary: string; action: string } | null>(null);
  const autoRanRef = useRef(false);

  const surface = isLight ? 'bg-white/95 border-zinc-200 text-zinc-900' : 'bg-[#0b0c14]/98 border-indigo-500/25 text-zinc-100';
  const muted = isLight ? 'text-zinc-500' : 'text-zinc-400';

  useEffect(() => {
    setSelectedAction(initialMode === 'tone' ? 'tone' : 'grammar');
    if (initialMode === 'grammar' && activeText.trim() && !autoRanRef.current) {
      autoRanRef.current = true;
      void runAction('grammar');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode]);

  const runAction = async (actionOverride?: string, toneOverride?: string) => {
    const targetText = activeText.trim();
    if (!targetText) {
      setError('Type a sentence in the active app field first, then run an AI writing action.');
      return;
    }
    const act = actionOverride || selectedAction;
    const tone = toneOverride || selectedTone;
    setSelectedAction(act);
    if (toneOverride) setSelectedTone(toneOverride);
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/ai/writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: targetText,
          action: act,
          tone: tone.toLowerCase(),
          customInstruction: customNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'AI writing request failed.');
        setPreview(null);
      } else {
        setPreview({ result: data.result, summary: data.summary, action: data.action });
      }
    } catch {
      setError('Network error reaching AI endpoint. Offline typing remains available.');
      setPreview(null);
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      onNotify('Copied to clipboard');
    } catch {
      onNotify('Copy unavailable in this browser context');
    }
  };

  return (
    <div className={`border rounded-xl p-3 space-y-3 ${surface}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">AI Writing & Grammar</h3>
          <p className={`text-xs ${muted}`}>Changes are always previewed before modifying your text.</p>
        </div>
        <button
          onClick={onClose}
          className={`p-1.5 rounded-lg transition-colors ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}
          aria-label="Close AI Writing panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {WRITING_ACTIONS.map((a) => (
          <button
            key={a.id}
            onClick={() => runAction(a.id)}
            disabled={loading}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
              selectedAction === a.id && preview
                ? 'bg-violet-600 text-white'
                : isLight
                ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800'
                : 'bg-white/5 hover:bg-white/10 text-zinc-200'
            }`}
          >
            {a.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`text-xs mr-1 ${muted}`}>Tone:</span>
        {TONES.map((t) => (
          <button
            key={t}
            onClick={() => runAction('tone', t)}
            disabled={loading}
            className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
              selectedAction === 'tone' && selectedTone === t
                ? 'bg-blue-600 text-white'
                : isLight
                ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                : 'bg-white/5 hover:bg-white/10 text-zinc-300'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          placeholder="Optional instruction (e.g., keep it polite in Bangla)..."
          className={`flex-1 min-w-0 text-xs px-3 py-2 rounded-lg border outline-none ${
            isLight
              ? 'bg-zinc-50 border-zinc-200 focus:border-violet-500'
              : 'bg-black/30 border-white/10 focus:border-violet-400'
          }`}
        />
        <button
          onClick={() => runAction(selectedAction)}
          disabled={loading}
          className="px-3 py-2 text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          Run
        </button>
      </div>

      {error && (
        <div className={`text-xs p-2.5 rounded-lg border ${isLight ? 'bg-red-50 border-red-200 text-red-700' : 'bg-red-950/40 border-red-500/30 text-red-200'}`}>
          {error}
        </div>
      )}

      {preview && (
        <div className={`p-3 rounded-lg border space-y-2 ${isLight ? 'bg-violet-50/60 border-violet-200' : 'bg-violet-950/25 border-violet-500/25'}`}>
          <div className={`text-xs ${muted}`}>{preview.summary}</div>
          <div className="text-sm leading-relaxed whitespace-pre-wrap">{preview.result}</div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              onClick={() => {
                onReplaceAll(preview.result);
                setPreview(null);
              }}
              className="px-3 py-1.5 text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Replace Text
            </button>
            <button
              onClick={() => {
                onInsert(preview.action === 'continue' ? ' ' + preview.result : '\n' + preview.result);
                setPreview(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isLight ? 'bg-white border border-zinc-200 hover:bg-zinc-50' : 'bg-white/10 hover:bg-white/15 text-zinc-100'
              }`}
            >
              Insert Below
            </button>
            <button
              onClick={() => copyText(preview.result)}
              className={`px-2.5 py-1.5 text-xs rounded-md transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
                isLight ? 'hover:bg-zinc-200 text-zinc-700' : 'hover:bg-white/10 text-zinc-300'
              }`}
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
            <button
              onClick={() => setPreview(null)}
              className={`px-2.5 py-1.5 text-xs rounded-md transition-colors ml-auto ${muted}`}
            >
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface AiChatPanelProps extends SharedPanelProps {
  messages: ChatMessage[];
  onMessagesChange: (next: ChatMessage[]) => void;
}

export function AiChatPanel({
  activeText,
  isLight,
  messages,
  onMessagesChange,
  onInsert,
  onClose,
  onNotify,
}: AiChatPanelProps) {
  const [prompt, setPrompt] = useState('');
  const [includeContext, setIncludeContext] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const surface = isLight ? 'bg-white/95 border-zinc-200 text-zinc-900' : 'bg-[#121020]/95 border-violet-500/20 text-zinc-100';
  const muted = isLight ? 'text-zinc-500' : 'text-zinc-400';

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streaming]);

  const sendStream = async (conversation: ChatMessage[]) => {
    setStreaming(true);
    setError('');

    const assistantId = `ast_${Date.now()}`;
    const withPlaceholder: ChatMessage[] = [
      ...conversation,
      { id: assistantId, role: 'assistant', text: '', createdAt: Date.now() },
    ];
    onMessagesChange(withPlaceholder);

    try {
      const res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: conversation.map((m) => ({ role: m.role, text: m.text })),
          contextText: includeContext ? activeText : '',
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Chat stream failed.' }));
        setError(data.error || 'Unable to connect to AI chat.');
        onMessagesChange(conversation);
        setStreaming(false);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        setError('Streaming reader unavailable in this browser.');
        onMessagesChange(conversation);
        setStreaming(false);
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const chunk of events) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          try {
            const payload = JSON.parse(line.slice(5).trim());
            if (payload.type === 'delta' && payload.text) {
              accumulated += payload.text;
              onMessagesChange([
                ...conversation,
                { id: assistantId, role: 'assistant', text: accumulated, createdAt: Date.now() },
              ]);
            } else if (payload.type === 'error') {
              setError(payload.error || 'Streaming error occurred.');
            } else if (payload.type === 'done') {
              onMessagesChange([
                ...conversation,
                { id: assistantId, role: 'assistant', text: accumulated, createdAt: Date.now(), model: payload.model },
              ]);
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }
    } catch {
      setError('Connection failed. Offline typing remains active.');
      onMessagesChange(conversation);
    } finally {
      setStreaming(false);
    }
  };

  const handleSend = () => {
    const clean = prompt.trim();
    if (!clean || streaming) return;
    const next: ChatMessage[] = [
      ...messages,
      { id: `usr_${Date.now()}`, role: 'user', text: clean, createdAt: Date.now() },
    ];
    setPrompt('');
    sendStream(next);
  };

  const handleRegenerate = () => {
    if (streaming || messages.length === 0) return;
    const lastUserIdx = [...messages].map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx === -1) return;
    sendStream(messages.slice(0, lastUserIdx + 1));
  };

  return (
    <div className={`border rounded-xl p-3 space-y-2.5 ${surface}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">AI Chat</h3>
          <p className={`text-xs ${muted}`}>Stateless streaming replies · Context is only attached when toggled on.</p>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              onClick={() => onMessagesChange([])}
              className={`p-1.5 rounded-lg text-xs flex items-center gap-1 ${isLight ? 'hover:bg-zinc-100 text-zinc-600' : 'hover:bg-white/10 text-zinc-300'}`}
              title="Clear conversation"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onClose}
            className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}
            aria-label="Close AI Chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className={`max-h-48 overflow-y-auto nexokey-scroll space-y-2 pr-1`}>
        {messages.length === 0 ? (
          <div className={`text-xs py-6 text-center ${muted}`}>
            Ask a question in English or Bangla, or attach the active editor text below.
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`text-xs rounded-lg p-2.5 space-y-1.5 ${
                m.role === 'user'
                  ? 'bg-violet-600/20 ml-8 border border-violet-500/20'
                  : isLight
                  ? 'bg-zinc-100 mr-4'
                  : 'bg-white/5 mr-4'
              }`}
            >
              <div className="whitespace-pre-wrap leading-relaxed">
                {m.text || (streaming && m.role === 'assistant' ? 'Thinking...' : '')}
              </div>
              {m.role === 'assistant' && m.text && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => onInsert(m.text)}
                    className="text-[11px] font-medium text-violet-400 hover:underline flex items-center gap-1"
                  >
                    <CornerDownLeft className="w-3 h-3" />
                    Insert
                  </button>
                  <button
                    onClick={async () => {
                      await navigator.clipboard.writeText(m.text).catch(() => {});
                      onNotify('Response copied');
                    }}
                    className={`text-[11px] hover:underline flex items-center gap-1 ${muted}`}
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </div>
              )}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div className={`text-xs p-2 rounded-lg border ${isLight ? 'bg-red-50 border-red-200 text-red-700' : 'bg-red-950/40 border-red-500/30 text-red-200'}`}>
          {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-xs">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeContext}
            onChange={(e) => setIncludeContext(e.target.checked)}
            className="accent-violet-600"
          />
          <span className={muted}>Attach active editor text ({activeText.trim().length} chars)</span>
        </label>
        {messages.some((m) => m.role === 'user') && !streaming && (
          <button
            onClick={handleRegenerate}
            className={`text-xs flex items-center gap-1 hover:text-violet-400 ${muted}`}
          >
            <RefreshCw className="w-3 h-3" />
            Regenerate
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Ask anything in English or Bangla..."
          className={`flex-1 min-w-0 text-xs px-3 py-2 rounded-lg border outline-none ${
            isLight
              ? 'bg-zinc-50 border-zinc-200 focus:border-violet-500'
              : 'bg-black/30 border-white/10 focus:border-violet-400'
          }`}
        />
        <button
          onClick={handleSend}
          disabled={streaming || !prompt.trim()}
          className="px-3 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {streaming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          Send
        </button>
      </div>
    </div>
  );
}

interface TranslatePanelProps extends SharedPanelProps {
  saveHistory: boolean;
  history: TranslationRecord[];
  onAddHistory: (rec: TranslationRecord) => void;
}

export function TranslatePanel({
  activeText,
  isLight,
  saveHistory,
  history,
  onAddHistory,
  onInsert,
  onReplaceAll,
  onClose,
  onNotify,
}: TranslatePanelProps) {
  const [sourceLang, setSourceLang] = useState('Auto-detect');
  const [targetLang, setTargetLang] = useState('Bangla');
  const [inputText, setInputText] = useState(activeText);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ translatedText: string; detectedLanguage: string; transliteration: string } | null>(null);

  const surface = isLight ? 'bg-white/95 border-zinc-200 text-zinc-900' : 'bg-[#121020]/95 border-violet-500/20 text-zinc-100';
  const muted = isLight ? 'text-zinc-500' : 'text-zinc-400';

  useEffect(() => {
    if (!inputText && activeText) {
      setInputText(activeText);
    }
  }, [activeText, inputText]);

  const handleSwap = () => {
    if (sourceLang === 'Auto-detect') return;
    const prevSrc = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prevSrc);
  };

  const runTranslate = async () => {
    const clean = (inputText || activeText).trim();
    if (!clean) {
      setError('Enter or type text to translate.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, sourceLang, targetLang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Translation failed.');
        setResult(null);
      } else {
        setResult({
          translatedText: data.translatedText,
          detectedLanguage: data.detectedLanguage,
          transliteration: data.transliteration,
        });
        if (saveHistory) {
          onAddHistory({
            id: `tr_${Date.now()}`,
            sourceText: clean,
            translatedText: data.translatedText,
            sourceLang: data.detectedLanguage || sourceLang,
            targetLang,
            transliteration: data.transliteration || '',
            createdAt: Date.now(),
          });
        }
      }
    } catch {
      setError('Network error during translation. Offline typing remains available.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`border rounded-xl p-3 space-y-2.5 ${surface}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Translate</h3>
          <p className={`text-xs ${muted}`}>English ↔ Bangla and international languages with preview.</p>
        </div>
        <button
          onClick={onClose}
          className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}
          aria-label="Close Translate"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={sourceLang}
          onChange={(e) => setSourceLang(e.target.value)}
          className={`flex-1 min-w-0 text-xs px-2.5 py-2 rounded-lg border outline-none ${
            isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/40 border-white/10 text-zinc-100'
          }`}
        >
          {TRANSLATION_LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <button
          onClick={handleSwap}
          disabled={sourceLang === 'Auto-detect'}
          className={`p-2 rounded-lg disabled:opacity-40 ${isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}
          title="Swap languages"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
        </button>
        <select
          value={targetLang}
          onChange={(e) => setTargetLang(e.target.value)}
          className={`flex-1 min-w-0 text-xs px-2.5 py-2 rounded-lg border outline-none ${
            isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/40 border-white/10 text-zinc-100'
          }`}
        >
          {TRANSLATION_LANGUAGES.filter((l) => l !== 'Auto-detect').map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Text to translate..."
          className={`flex-1 min-w-0 text-xs px-3 py-2 rounded-lg border outline-none ${
            isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-black/30 border-white/10'
          }`}
        />
        <button
          onClick={runTranslate}
          disabled={loading}
          className="px-3 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          Translate
        </button>
      </div>

      {error && (
        <div className={`text-xs p-2 rounded-lg border ${isLight ? 'bg-red-50 border-red-200 text-red-700' : 'bg-red-950/40 border-red-500/30 text-red-200'}`}>
          {error}
        </div>
      )}

      {result && (
        <div className={`p-3 rounded-lg border space-y-1.5 ${isLight ? 'bg-blue-50/60 border-blue-200' : 'bg-blue-950/25 border-blue-500/25'}`}>
          <div className={`text-[11px] ${muted}`}>Detected: {result.detectedLanguage}</div>
          <div className="text-sm font-medium leading-relaxed">{result.translatedText}</div>
          {result.transliteration && (
            <div className={`text-xs italic ${muted}`}>Pronunciation: {result.transliteration}</div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={() => onReplaceAll(result.translatedText)}
              className="px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md"
            >
              Replace
            </button>
            <button
              onClick={() => onInsert(result.translatedText)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                isLight ? 'bg-white border border-zinc-200' : 'bg-white/10 text-zinc-100'
              }`}
            >
              Insert
            </button>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(result.translatedText).catch(() => {});
                onNotify('Translation copied');
              }}
              className={`px-2.5 py-1.5 text-xs rounded-md ${muted}`}
            >
              Copy
            </button>
          </div>
        </div>
      )}

      {saveHistory && history.length > 0 && (
        <div className="pt-1 border-t border-white/10 space-y-1">
          <div className={`text-[11px] ${muted}`}>Recent Translations</div>
          <div className="max-h-20 overflow-y-auto nexokey-scroll space-y-1">
            {history.slice(0, 3).map((h) => (
              <button
                key={h.id}
                onClick={() => onInsert(h.translatedText)}
                className={`w-full text-left text-xs px-2 py-1 rounded-md truncate ${
                  isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/5'
                }`}
              >
                {h.sourceLang} → {h.targetLang}: {h.translatedText}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
