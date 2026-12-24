import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Lock,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  ActivePanel,
  ChatMessage,
  ClipboardItem,
  DictionaryEntry,
  KeyboardLanguage,
  KeyboardSettings,
  PrivacySettings,
  StudioTab,
  TargetAppId,
  TextShortcut,
  ThemePresetId,
  TranslationRecord,
} from './types/nexokey';
import {
  DEFAULT_SETTINGS,
  INITIAL_CLIPBOARD,
  INITIAL_DICTIONARY,
  INITIAL_SHORTCUTS,
  TARGET_APPS,
  THEME_PRESETS,
} from './data/keyboardData';
import { readStorage, removeStorage, writeStorage } from './utils/storage';
import { KeyboardEngine } from './components/KeyboardEngine';
import {
  AiAndDataView,
  CustomizeView,
  LanguagesView,
  PrivacyView,
  SpecsAndDocsView,
} from './components/StudioViews';

const DEFAULT_PRIVACY: PrivacySettings = {
  clipboardHistoryEnabled: true,
  clipboardExpiryHours: 24,
  saveTranslationHistory: true,
  saveChatHistory: true,
  strictSensitiveLock: true,
};

const NAV_LINKS: Array<{ id: StudioTab; label: string }> = [
  { id: 'workbench', label: 'Workbench' },
  { id: 'customize', label: 'Customize' },
  { id: 'languages', label: 'Languages' },
  { id: 'ai-data', label: 'AI & Data' },
  { id: 'specs', label: 'Specs' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('workbench');
  const [uiTheme, setUiTheme] = useState<'dark' | 'light'>(() => readStorage('ui_theme', 'dark'));
  const [settings, setSettings] = useState<KeyboardSettings>(() => {
    const saved = readStorage<Partial<KeyboardSettings>>('settings', {});
    const needsToolbarMigration =
      !saved.toolbarOrder ||
      !saved.toolbarOrder.includes('tone') ||
      !saved.toolbarOrder.includes('more');
    if (needsToolbarMigration) {
      return {
        ...DEFAULT_SETTINGS,
        ...saved,
        themeId: 'clevertype-dark',
        toolbarOrder: DEFAULT_SETTINGS.toolbarOrder,
        hiddenToolbarActions: DEFAULT_SETTINGS.hiddenToolbarActions,
        keyTransparency: 100,
      };
    }
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
    };
  });
  const [privacy, setPrivacy] = useState<PrivacySettings>(() => ({
    ...DEFAULT_PRIVACY,
    ...readStorage<Partial<PrivacySettings>>('privacy', {}),
  }));
  const [clipboardItems, setClipboardItems] = useState<ClipboardItem[]>(() => {
    const saved = readStorage<ClipboardItem[]>('clipboard', INITIAL_CLIPBOARD);
    const now = Date.now();
    return saved.filter((item) => item.pinned || !item.expiresAt || item.expiresAt > now);
  });
  const [dictionary, setDictionary] = useState<DictionaryEntry[]>(() =>
    readStorage('dictionary', INITIAL_DICTIONARY)
  );
  const [shortcuts, setShortcuts] = useState<TextShortcut[]>(() =>
    readStorage('shortcuts', INITIAL_SHORTCUTS)
  );
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() =>
    readStorage('emoji_recent', ['😊', '💜', '🙏', '🔥', '👍'])
  );
  const [favoriteEmojis, setFavoriteEmojis] = useState<string[]>(() =>
    readStorage('emoji_fav', ['💜', '✨', '🇧🇩'])
  );
  const [favoriteStickers, setFavoriteStickers] = useState<string[]>(() =>
    readStorage('sticker_fav', ['st3'])
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    readStorage('chat_history', [])
  );
  const [translationHistory, setTranslationHistory] = useState<TranslationRecord[]>(() =>
    readStorage('translate_history', [])
  );

  // Target app editor state
  const [targetAppId, setTargetAppId] = useState<TargetAppId>('whatsapp');
  const [drafts, setDrafts] = useState<Record<TargetAppId, string>>(() => {
    const map = {} as Record<TargetAppId, string>;
    for (const app of TARGET_APPS) map[app.id] = app.initialText;
    return map;
  });
  const [sentLog, setSentLog] = useState<Array<{ id: string; app: string; text: string; action: string }>>([]);
  const [cursorPos, setCursorPos] = useState<number>(TARGET_APPS[0].initialText.length);
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [toast, setToast] = useState<string>('');
  const [healthStatus, setHealthStatus] = useState<{
    ok: boolean;
    aiConfigured: boolean;
    defaultModel: string;
  } | null>(null);

  const editorRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const targetApp = useMemo(
    () => TARGET_APPS.find((a) => a.id === targetAppId) || TARGET_APPS[0],
    [targetAppId]
  );
  const activeText = drafts[targetAppId] || '';
  const isLocked = targetApp.sensitive && privacy.strictSensitiveLock;

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (uiTheme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    writeStorage('ui_theme', uiTheme);
  }, [uiTheme]);

  // Persist user preferences and data locally
  useEffect(() => writeStorage('settings', settings), [settings]);
  useEffect(() => writeStorage('privacy', privacy), [privacy]);
  useEffect(() => writeStorage('clipboard', clipboardItems), [clipboardItems]);
  useEffect(() => writeStorage('dictionary', dictionary), [dictionary]);
  useEffect(() => writeStorage('shortcuts', shortcuts), [shortcuts]);
  useEffect(() => writeStorage('emoji_recent', recentEmojis), [recentEmojis]);
  useEffect(() => writeStorage('emoji_fav', favoriteEmojis), [favoriteEmojis]);
  useEffect(() => writeStorage('sticker_fav', favoriteStickers), [favoriteStickers]);
  useEffect(() => {
    if (privacy.saveChatHistory) writeStorage('chat_history', chatMessages);
  }, [chatMessages, privacy.saveChatHistory]);
  useEffect(() => {
    if (privacy.saveTranslationHistory) writeStorage('translate_history', translationHistory);
  }, [translationHistory, privacy.saveTranslationHistory]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = await res.json();
        setHealthStatus({
          ok: Boolean(data.ok),
          aiConfigured: Boolean(data.aiConfigured),
          defaultModel: data.defaultModel || 'gemini-helium',
        });
      } else {
        setHealthStatus({ ok: false, aiConfigured: false, defaultModel: 'gemini-helium' });
      }
    } catch {
      setHealthStatus({ ok: false, aiConfigured: false, defaultModel: 'gemini-helium' });
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  // Sync native DOM cursor position after programmatic keyboard edits
  const updateTextAndCursor = useCallback(
    (nextText: string, nextCursor: number) => {
      setDrafts((prev) => ({ ...prev, [targetAppId]: nextText }));
      setCursorPos(nextCursor);
      requestAnimationFrame(() => {
        const el = editorRef.current;
        if (el) {
          el.focus({ preventScroll: true });
          try {
            el.setSelectionRange(nextCursor, nextCursor);
          } catch {
            // Password/number inputs may restrict selectionRange in some browsers
          }
        }
      });
    },
    [targetAppId]
  );

  const switchTargetApp = (id: TargetAppId) => {
    setTargetAppId(id);
    const nextVal = drafts[id] || '';
    setCursorPos(nextVal.length);
  };

  const handleEnterAction = () => {
    const val = activeText.trim();
    if (!val) {
      notify(`${targetApp.enterLabel} pressed (field empty)`);
      return;
    }
    setSentLog((prev) => [
      {
        id: `log_${Date.now()}`,
        app: targetApp.name,
        text: targetApp.sensitive ? '•••••••• (protected value hidden)' : val,
        action: targetApp.enterLabel,
      },
      ...prev.slice(0, 7),
    ]);
    if (!targetApp.sensitive) {
      updateTextAndCursor('', 0);
    }
    notify(`${targetApp.name}: ${targetApp.enterLabel} triggered`);
  };

  const addClipboardEntry = (val: string, folder: ClipboardItem['folder']) => {
    if (isLocked) {
      notify('Clipboard capture blocked on protected field.');
      return;
    }
    const clean = val.trim();
    if (!clean) return;
    setClipboardItems((prev) => {
      const deduped = prev.filter((item) => item.text !== clean);
      const entry: ClipboardItem = {
        id: `cb_${Date.now()}`,
        text: clean,
        createdAt: Date.now(),
        pinned: false,
        favorite: false,
        folder,
        expiresAt:
          folder === 'Snippets'
            ? undefined
            : Date.now() + privacy.clipboardExpiryHours * 3600 * 1000,
      };
      return [entry, ...deduped].slice(0, 50);
    });
    notify('Saved to clipboard');
  };

  const handleCopyActiveField = async () => {
    if (isLocked) {
      notify('Copying from password/PIN fields is blocked by privacy lock.');
      return;
    }
    if (!activeText.trim()) return;
    await navigator.clipboard.writeText(activeText).catch(() => {});
    if (privacy.clipboardHistoryEnabled) {
      addClipboardEntry(activeText, settings.activeLanguage === 'en' ? 'General' : 'Bangla');
    } else {
      notify('Copied (history paused)');
    }
  };

  const handleExportBackup = () => {
    const payload = {
      app: 'NEXOKEY',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      privacy,
      clipboardItems,
      dictionary,
      shortcuts,
      favoriteEmojis,
      favoriteStickers,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexokey-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup JSON exported');
  };

  const handleImportBackup = (rawJson: string) => {
    try {
      const data = JSON.parse(rawJson);
      if (data.app !== 'NEXOKEY') {
        notify('Invalid backup file.');
        return;
      }
      if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
      if (data.privacy) setPrivacy((prev) => ({ ...prev, ...data.privacy }));
      if (Array.isArray(data.clipboardItems)) setClipboardItems(data.clipboardItems);
      if (Array.isArray(data.dictionary)) setDictionary(data.dictionary);
      if (Array.isArray(data.shortcuts)) setShortcuts(data.shortcuts);
      if (Array.isArray(data.favoriteEmojis)) setFavoriteEmojis(data.favoriteEmojis);
      if (Array.isArray(data.favoriteStickers)) setFavoriteStickers(data.favoriteStickers);
      notify('Backup restored successfully');
    } catch {
      notify('Could not parse backup JSON');
    }
  };

  const handleClearAllData = () => {
    [
      'settings',
      'privacy',
      'clipboard',
      'dictionary',
      'shortcuts',
      'emoji_recent',
      'emoji_fav',
      'sticker_fav',
      'chat_history',
      'translate_history',
    ].forEach(removeStorage);
    setSettings(DEFAULT_SETTINGS);
    setPrivacy(DEFAULT_PRIVACY);
    setClipboardItems([]);
    setDictionary(INITIAL_DICTIONARY);
    setShortcuts(INITIAL_SHORTCUTS);
    setChatMessages([]);
    setTranslationHistory([]);
    notify('Local Studio data cleared and reset');
  };

  const wordCount = activeText.trim() ? activeText.trim().split(/\s+/).length : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f6fa] dark:bg-[#07070c] text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-white/10 bg-[#f6f6fa]/90 dark:bg-[#07070c]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand mark & wordmark */}
          <button
            onClick={() => setActiveTab('workbench')}
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
          >
            <img
              src="/nexokey-logo.png"
              alt="NEXOKEY"
              className="w-7 h-7 rounded-lg object-cover ring-1 ring-white/15"
            />
            <span>NEXOKEY</span>
          </button>

          {/* Zone 2: 5 clean single-line text links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_LINKS.map((link) => {
              const active = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => setActiveTab(link.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-zinc-900 dark:text-white border-violet-500'
                      : 'text-zinc-500 dark:text-zinc-400 border-transparent hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              onClick={() => setActiveTab('privacy')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </button>
          </div>
        </div>

        {/* Compact mobile nav row */}
        <div className="md:hidden border-t border-zinc-200/70 dark:border-white/5 px-3 py-1.5 flex items-center gap-1 overflow-x-auto nexokey-scroll">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              onClick={() => setActiveTab(link.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                activeTab === link.id
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {link.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'workbench' && (
          <div className="space-y-6">
            {/* Compact Hero Lead */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <h1 className="text-2xl sm:text-4xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
                  Your Keyboard. Your AI. Your Language.
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Interactive English & Bangla typing workbench with real offline phonetic composition, swipe matching, preview-first AI writing, and strict sensitive-field isolation.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setSettings((s) => ({ ...s, activeLanguage: 'bn-phonetic' }));
                    notify('Switched to Bangla Phonetic — try typing "ami bangla"');
                  }}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-white/15 hover:border-violet-500/50 transition-colors whitespace-nowrap shrink-0"
                >
                  Try Bangla Phonetic
                </button>
                <a
                  href="/api/android/download-project"
                  download="NEXOKEY-Android-Project.zip"
                  onClick={() => notify('Downloading Android Kotlin APK project ZIP...')}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-indigo-500/40 text-indigo-400 hover:bg-indigo-500/10 transition-colors whitespace-nowrap shrink-0"
                >
                  Download APK Project
                </a>
                <button
                  onClick={() => {
                    if (isLocked) switchTargetApp('whatsapp');
                    setActivePanel('grammar');
                  }}
                  className="px-3 py-2 text-xs font-medium rounded-lg bg-[#5b6ef5] hover:bg-[#4e61e8] text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Fix Grammar
                </button>
              </div>
            </div>

            {/* Workbench Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 8 Cols: Target App Simulator + Live Keyboard Deck */}
              <div className="lg:col-span-8 space-y-4">
                {/* Target App Switcher */}
                <div className="flex items-center gap-1.5 overflow-x-auto nexokey-scroll pb-1">
                  {TARGET_APPS.map((app) => {
                    const active = targetAppId === app.id;
                    return (
                      <button
                        key={app.id}
                        onClick={() => switchTargetApp(app.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                          active
                            ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                            : 'bg-white dark:bg-[#0f0f1a] border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300 hover:border-violet-500/40'
                        }`}
                      >
                        {app.sensitive && <Lock className="w-3 h-3" />}
                        <span>{app.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Simulated App Field */}
                <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0e0e18] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-2">
                        <span>{targetApp.name}</span>
                        <span className="text-zinc-400 font-normal">·</span>
                        <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                          {targetApp.inputLabel}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {targetApp.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={handleCopyActiveField}
                        disabled={!activeText || isLocked}
                        className="p-2 rounded-lg border border-zinc-200 dark:border-white/10 hover:border-violet-500/40 disabled:opacity-35 transition-colors"
                        title={isLocked ? 'Blocked on sensitive field' : 'Copy text'}
                      >
                        <ClipboardCopy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => updateTextAndCursor('', 0)}
                        disabled={!activeText}
                        className="p-2 rounded-lg border border-zinc-200 dark:border-white/10 hover:border-red-500/40 disabled:opacity-35 transition-colors"
                        title="Clear field"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={handleEnterAction}
                        className="px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {targetApp.enterLabel}
                      </button>
                    </div>
                  </div>

                  {targetApp.multiline ? (
                    <textarea
                      ref={(el) => {
                        editorRef.current = el;
                      }}
                      rows={3}
                      value={activeText}
                      placeholder={targetApp.placeholder}
                      onChange={(e) => {
                        setDrafts((prev) => ({ ...prev, [targetAppId]: e.target.value }));
                        setCursorPos(e.target.selectionStart ?? e.target.value.length);
                      }}
                      onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? activeText.length)}
                      onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? activeText.length)}
                      className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/35 px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-violet-500 resize-none"
                    />
                  ) : (
                    <input
                      ref={(el) => {
                        editorRef.current = el;
                      }}
                      type={targetApp.sensitive && !targetApp.numericOnly ? 'password' : 'text'}
                      inputMode={targetApp.numericOnly ? 'numeric' : 'text'}
                      value={activeText}
                      placeholder={targetApp.placeholder}
                      onChange={(e) => {
                        setDrafts((prev) => ({ ...prev, [targetAppId]: e.target.value }));
                        setCursorPos(e.target.selectionStart ?? e.target.value.length);
                      }}
                      onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? activeText.length)}
                      onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? activeText.length)}
                      className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/35 px-3.5 py-2.5 text-sm outline-none focus:border-violet-500"
                    />
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="font-mono text-[11px]">{targetApp.imeOptions}</span>
                    <span className="tabular-nums">
                      {isLocked ? 'Protected input' : `${wordCount} words · ${activeText.length} chars · cursor ${cursorPos}`}
                    </span>
                  </div>
                </div>

                {/* Live Interactive NEXOKEY Keyboard */}
                <KeyboardEngine
                  text={activeText}
                  cursorPos={cursorPos}
                  targetApp={targetApp}
                  settings={settings}
                  privacy={privacy}
                  clipboardItems={clipboardItems}
                  personalDict={dictionary}
                  shortcuts={shortcuts}
                  recentEmojis={recentEmojis}
                  favoriteEmojis={favoriteEmojis}
                  favoriteStickers={favoriteStickers}
                  chatMessages={chatMessages}
                  translationHistory={translationHistory}
                  activePanel={activePanel}
                  onActivePanelChange={setActivePanel}
                  onTextChange={updateTextAndCursor}
                  onEnterAction={handleEnterAction}
                  onSettingsChange={(patch) => setSettings((s) => ({ ...s, ...patch }))}
                  onPrivacyChange={(patch) => setPrivacy((p) => ({ ...p, ...patch }))}
                  onAddClipboard={addClipboardEntry}
                  onToggleClipboardPin={(id) =>
                    setClipboardItems((prev) => prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)))
                  }
                  onToggleClipboardFav={(id) =>
                    setClipboardItems((prev) => prev.map((c) => (c.id === id ? { ...c, favorite: !c.favorite } : c)))
                  }
                  onDeleteClipboard={(id) => setClipboardItems((prev) => prev.filter((c) => c.id !== id))}
                  onClearClipboard={() => setClipboardItems([])}
                  onSelectEmojiRecord={(emoji) =>
                    setRecentEmojis((prev) => [emoji, ...prev.filter((e) => e !== emoji)].slice(0, 18))
                  }
                  onToggleEmojiFav={(emoji) =>
                    setFavoriteEmojis((prev) =>
                      prev.includes(emoji) ? prev.filter((e) => e !== emoji) : [emoji, ...prev]
                    )
                  }
                  onToggleStickerFav={(id) =>
                    setFavoriteStickers((prev) =>
                      prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]
                    )
                  }
                  onChatMessagesChange={setChatMessages}
                  onAddTranslationHistory={(rec) =>
                    setTranslationHistory((prev) => [rec, ...prev].slice(0, 30))
                  }
                  onNotify={notify}
                />
              </div>

              {/* Right 4 Cols: Contextual Quick Controls & Test Scenarios */}
              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0e0e18] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Quick Deck Controls</h2>
                    <button
                      onClick={() => setActiveTab('customize')}
                      className="text-xs text-violet-500 hover:underline"
                    >
                      All settings
                    </button>
                  </div>

                  {/* Quick Language */}
                  <div className="space-y-1.5">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">Active Input Language</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        { id: 'en', label: 'English' },
                        { id: 'bn-phonetic', label: 'BN Phonetic' },
                        { id: 'bn-native', label: 'BN Native' },
                      ] as Array<{ id: KeyboardLanguage; label: string }>).map((lang) => (
                        <button
                          key={lang.id}
                          onClick={() => setSettings((s) => ({ ...s, activeLanguage: lang.id }))}
                          className={`py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                            settings.activeLanguage === lang.id
                              ? 'bg-violet-600 border-violet-600 text-white'
                              : 'border-zinc-200 dark:border-white/10 hover:border-violet-500/40'
                          }`}
                        >
                          {lang.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Theme */}
                  <div className="space-y-1.5">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">Theme Preset</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((id) => (
                        <button
                          key={id}
                          onClick={() => setSettings((s) => ({ ...s, themeId: id, customBgTint: '' }))}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border text-left transition-colors truncate ${
                            settings.themeId === id
                              ? 'bg-violet-600 border-violet-600 text-white'
                              : 'border-zinc-200 dark:border-white/10 hover:border-violet-500/40'
                          }`}
                        >
                          {THEME_PRESETS[id].name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Scenarios */}
                  <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-white/10">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">Try a Scenario</div>
                    <div className="space-y-1.5">
                      <button
                        onClick={() => {
                          setTargetAppId('email');
                          setDrafts((prev) => ({
                            ...prev,
                            email: 'hi sir i cant attend tommorow meeting becuase i am sick plz reschedule it',
                          }));
                          setActivePanel('grammar');
                          notify('Loaded draft — click Grammar or Professional tone');
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs border border-zinc-200 dark:border-white/10 hover:border-violet-500/40 transition-colors"
                      >
                        Fix messy email draft with AI Grammar
                      </button>
                      <button
                        onClick={() => {
                          setTargetAppId('notes');
                          setSettings((s) => ({ ...s, activeLanguage: 'bn-phonetic' }));
                          setDrafts((prev) => ({ ...prev, notes: 'আমি বাংলায় গান গাই। ' }));
                          setCursorPos('আমি বাংলায় গান গাই। '.length);
                          setActivePanel('translate');
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs border border-zinc-200 dark:border-white/10 hover:border-violet-500/40 transition-colors"
                      >
                        Test Bangla Unicode & Translation
                      </button>
                      <button
                        onClick={() => {
                          switchTargetApp('password');
                          notify('Switched to Password field — privacy lockdown active');
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs border border-zinc-200 dark:border-white/10 hover:border-amber-500/40 transition-colors flex items-center justify-between"
                      >
                        <span>Verify Password Field Lockdown</span>
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                      </button>
                      <button
                        onClick={() => {
                          setActiveTab('specs');
                          notify('Opened animated setup & usage guide');
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-medium transition-colors"
                      >
                        Watch Animated Setup & Usage Guide
                      </button>
                    </div>
                  </div>
                </div>

                {/* Recent Action Log (for Enter/Send/Go/Search tests) */}
                <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0e0e18] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Recent Target App Events</h2>
                    {sentLog.length > 0 && (
                      <button
                        onClick={() => setSentLog([])}
                        className="text-xs text-zinc-500 hover:text-zinc-300 flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Clear
                      </button>
                    )}
                  </div>
                  {sentLog.length === 0 ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Press Send, Search, Go, or Done in the active app field to verify IME action routing.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-40 overflow-y-auto nexokey-scroll">
                      {sentLog.map((item) => (
                        <div
                          key={item.id}
                          className="text-xs border-b border-zinc-200/70 dark:border-white/5 pb-2 last:border-b-0 last:pb-0"
                        >
                          <div className="font-medium flex items-center justify-between">
                            <span>{item.app}</span>
                            <span className="text-zinc-400 font-normal">{item.action}</span>
                          </div>
                          <div className="text-zinc-500 dark:text-zinc-400 truncate mt-0.5">{item.text}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'customize' && (
          <CustomizeView
            settings={settings}
            onSettingsChange={(patch) => setSettings((s) => ({ ...s, ...patch }))}
            uiTheme={uiTheme}
            onUiThemeChange={setUiTheme}
          />
        )}

        {activeTab === 'languages' && (
          <LanguagesView
            settings={settings}
            onSettingsChange={(patch) => setSettings((s) => ({ ...s, ...patch }))}
          />
        )}

        {activeTab === 'ai-data' && (
          <AiAndDataView
            healthStatus={healthStatus}
            dictionary={dictionary}
            onAddDict={(word, language) => {
              setDictionary((prev) => [{ id: `d_${Date.now()}`, word, language, frequency: 10 }, ...prev]);
              notify(`Added "${word}" to dictionary`);
            }}
            onDeleteDict={(id) => setDictionary((prev) => prev.filter((d) => d.id !== id))}
            shortcuts={shortcuts}
            onAddShortcut={(trigger, expansion, language) => {
              setShortcuts((prev) => [{ id: `sc_${Date.now()}`, trigger, expansion, language }, ...prev]);
              notify(`Saved shortcut "${trigger}"`);
            }}
            onDeleteShortcut={(id) => setShortcuts((prev) => prev.filter((s) => s.id !== id))}
            clipboardItems={clipboardItems}
            onDeleteClipboard={(id) => setClipboardItems((prev) => prev.filter((c) => c.id !== id))}
            onClearClipboard={() => {
              setClipboardItems([]);
              notify('Clipboard history cleared');
            }}
          />
        )}

        {activeTab === 'privacy' && (
          <PrivacyView
            privacy={privacy}
            onPrivacyChange={(patch) => setPrivacy((p) => ({ ...p, ...patch }))}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onClearAllData={handleClearAllData}
          />
        )}

        {activeTab === 'specs' && (
          <SpecsAndDocsView
            healthStatus={healthStatus}
            onRefreshHealth={fetchHealth}
            onNotify={notify}
          />
        )}
      </main>

      {/* Quiet minimalist footer */}
      <footer className="border-t border-zinc-200 dark:border-white/10 py-4 px-4 sm:px-6 text-xs text-zinc-500 dark:text-zinc-400">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>NEXOKEY — Your Keyboard. Your AI. Your Language.</span>
          <button
            onClick={() => setActiveTab('specs')}
            className="hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
          >
            Documentation & Android Blueprints
          </button>
        </div>
      </footer>

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-violet-400 dark:text-violet-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
