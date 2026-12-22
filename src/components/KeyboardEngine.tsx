import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CornerDownLeft,
  Delete,
  Globe,
  Languages,
  Lock,
  Mic,
  MoreHorizontal,
  Palette,
  PanelLeftClose,
  PenTool,
  Smile,
  Sparkles,
  Sticker,
  X,
} from 'lucide-react';
import {
  ActivePanel,
  ChatMessage,
  ClipboardItem,
  DictionaryEntry,
  KeyboardLanguage,
  KeyboardLayer,
  KeyboardSettings,
  PrivacySettings,
  StickerItem,
  TargetAppConfig,
  TextShortcut,
  ThemePresetId,
  ToolbarActionId,
  TranslationRecord,
} from '../types/nexokey';
import {
  BANGLA_NUMBER_ROW,
  BASE_WORDS_BN,
  BASE_WORDS_EN,
  BN_NATIVE_ROWS,
  BN_NATIVE_SHIFT_ROWS,
  EN_ALPHA_ROWS,
  LONG_PRESS_MAP,
  NUMBER_ROW,
  SYMBOLS_1_ROWS,
  SYMBOLS_2_ROWS,
  THEME_PRESETS,
  TOOLBAR_META,
} from '../data/keyboardData';
import { getPhoneticCandidates, transliterateWord } from '../engines/banglaPhonetic';
import { getActiveWordToken, getSuggestions, matchSwipeGesture, Point } from '../engines/swipeAndPredict';
import { playKeyFeedback } from '../engines/soundEngine';
import { AiChatPanel, AiWritingPanel, TranslatePanel } from './panels/AiPanels';
import {
  ClipboardPanel,
  EmojiPanel,
  HandwritingPanel,
  StickersAndGifPanel,
  VoicePanel,
} from './panels/MediaAndInputPanels';

interface KeyboardEngineProps {
  text: string;
  cursorPos: number;
  targetApp: TargetAppConfig;
  settings: KeyboardSettings;
  privacy: PrivacySettings;
  clipboardItems: ClipboardItem[];
  personalDict: DictionaryEntry[];
  shortcuts: TextShortcut[];
  recentEmojis: string[];
  favoriteEmojis: string[];
  favoriteStickers: string[];
  chatMessages: ChatMessage[];
  translationHistory: TranslationRecord[];
  activePanel: ActivePanel;
  onActivePanelChange: (panel: ActivePanel) => void;
  onTextChange: (nextText: string, nextCursor: number) => void;
  onEnterAction: () => void;
  onSettingsChange: (patch: Partial<KeyboardSettings>) => void;
  onPrivacyChange: (patch: Partial<PrivacySettings>) => void;
  onAddClipboard: (text: string, folder: ClipboardItem['folder']) => void;
  onToggleClipboardPin: (id: string) => void;
  onToggleClipboardFav: (id: string) => void;
  onDeleteClipboard: (id: string) => void;
  onClearClipboard: () => void;
  onSelectEmojiRecord: (emoji: string) => void;
  onToggleEmojiFav: (emoji: string) => void;
  onToggleStickerFav: (id: string) => void;
  onChatMessagesChange: (next: ChatMessage[]) => void;
  onAddTranslationHistory: (rec: TranslationRecord) => void;
  onNotify: (msg: string) => void;
}

const THEME_CYCLE: ThemePresetId[] = [
  'clevertype-dark',
  'purple-neon',
  'black-violet',
  'blue-neon',
  'rgb',
  'minimal-dark',
  'minimal-light',
];

const LANG_LABEL: Record<KeyboardLanguage, string> = {
  en: 'English (United States)',
  'bn-phonetic': 'বাংলা Phonetic',
  'bn-native': 'বাংলা Native',
};

const AutoFixIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 11a8 8 0 0 0-14.3-4.9" />
    <path d="M4 4v4h4" />
    <path d="M4 13a8 8 0 0 0 14.3 4.9" />
    <path d="M20 20v-4h-4" />
    <path d="M9.6 15.2 12 8.8l2.4 6.4" strokeWidth="1.9" />
    <path d="M10.4 13.4h3.2" strokeWidth="1.9" />
  </svg>
);

const AiSwirlIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M12 4a4.5 4.5 0 0 1 4.3 3.2A4.5 4.5 0 0 1 19 12a4.5 4.5 0 0 1-2.7 4.8A4.5 4.5 0 0 1 12 20a4.5 4.5 0 0 1-4.3-3.2A4.5 4.5 0 0 1 5 12a4.5 4.5 0 0 1 2.7-4.8A4.5 4.5 0 0 1 12 4z" />
    <path d="M12 4v5M18.9 8l-4.3 2.5M18.9 16l-4.3-2.5M12 20v-5M5.1 16l4.3-2.5M5.1 8l4.3 2.5" strokeOpacity="0.85" />
  </svg>
);

const TOOLBAR_ICON: Record<ToolbarActionId, React.ReactNode> = {
  grammar: <AutoFixIcon />,
  tone: <Sparkles className="w-[18px] h-[18px]" />,
  ai: <AiSwirlIcon />,
  translate: <Languages className="w-[18px] h-[18px]" />,
  emoji: <Smile className="w-[20px] h-[20px]" />,
  clipboard: <ClipboardList className="w-[20px] h-[20px]" />,
  more: <MoreHorizontal className="w-[20px] h-[20px]" />,
  voice: <Mic className="w-[18px] h-[18px]" />,
  stickers: <Sticker className="w-[18px] h-[18px]" />,
  handwriting: <PenTool className="w-[18px] h-[18px]" />,
  theme: <Palette className="w-[18px] h-[18px]" />,
  onehand: <PanelLeftClose className="w-[18px] h-[18px]" />,
};

export function KeyboardEngine({
  text,
  cursorPos,
  targetApp,
  settings,
  privacy,
  clipboardItems,
  personalDict,
  shortcuts,
  recentEmojis,
  favoriteEmojis,
  favoriteStickers,
  chatMessages,
  translationHistory,
  activePanel,
  onActivePanelChange,
  onTextChange,
  onEnterAction,
  onSettingsChange,
  onPrivacyChange,
  onAddClipboard,
  onToggleClipboardPin,
  onToggleClipboardFav,
  onDeleteClipboard,
  onClearClipboard,
  onSelectEmojiRecord,
  onToggleEmojiFav,
  onToggleStickerFav,
  onChatMessagesChange,
  onAddTranslationHistory,
  onNotify,
}: KeyboardEngineProps) {
  const theme = THEME_PRESETS[settings.themeId];
  const isLocked = targetApp.sensitive && privacy.strictSensitiveLock;

  const [layer, setLayer] = useState<KeyboardLayer>(targetApp.numericOnly ? 'numeric' : 'alpha');
  const [shiftMode, setShiftMode] = useState<'off' | 'once' | 'caps'>('off');
  const [phoneticBuffer, setPhoneticBuffer] = useState('');
  const [swipeCandidates, setSwipeCandidates] = useState<string[]>([]);
  const [swipeTrail, setSwipeTrail] = useState<Array<{ x: number; y: number }>>([]);
  const [altPopup, setAltPopup] = useState<{ key: string; options: string[] } | null>(null);

  const lastShiftTapRef = useRef(0);
  const longPressTimerRef = useRef<number | null>(null);
  const backspaceTimerRef = useRef<number | null>(null);
  const backspaceIntervalRef = useRef<number | null>(null);
  const spaceDragStartRef = useRef<{ x: number; cursor: number } | null>(null);
  const alphaGridRef = useRef<HTMLDivElement | null>(null);
  const swipeStateRef = useRef<{
    active: boolean;
    startedKey: string;
    pointsPx: Array<{ x: number; y: number }>;
    pointsNorm: Point[];
    moved: boolean;
  }>({ active: false, startedKey: '', pointsPx: [], pointsNorm: [], moved: false });

  useEffect(() => {
    setLayer(targetApp.numericOnly ? 'numeric' : 'alpha');
    setPhoneticBuffer('');
    setSwipeCandidates([]);
    if (isLocked && (activePanel === 'ai' || activePanel === 'grammar' || activePanel === 'translate' || activePanel === 'clipboard' || activePanel === 'handwriting' || activePanel === 'voice')) {
      onActivePanelChange('none');
    }
  }, [targetApp.id, targetApp.numericOnly, isLocked, activePanel, onActivePanelChange]);

  const insertAtCursor = useCallback(
    (snippet: string) => {
      const nextText = text.slice(0, cursorPos) + snippet + text.slice(cursorPos);
      onTextChange(nextText, cursorPos + snippet.length);
    },
    [text, cursorPos, onTextChange]
  );

  const commitPhoneticBuffer = useCallback(
    (forced?: string, appendSpace = false) => {
      if (!phoneticBuffer) return;
      const resolved = forced ?? transliterateWord(phoneticBuffer);
      const addition = appendSpace ? resolved + ' ' : resolved;
      const nextText = text.slice(0, cursorPos) + addition + text.slice(cursorPos);
      onTextChange(nextText, cursorPos + addition.length);
      setPhoneticBuffer('');
    },
    [phoneticBuffer, text, cursorPos, onTextChange]
  );

  const replaceCurrentWord = useCallback(
    (replacement: string, appendSpace = true) => {
      if (settings.activeLanguage === 'bn-phonetic' && phoneticBuffer) {
        commitPhoneticBuffer(replacement, appendSpace);
        return;
      }
      const { start, end } = getActiveWordToken(text, cursorPos);
      const suffix = appendSpace && (end === text.length || text[end] !== ' ') ? ' ' : '';
      const nextText = text.slice(0, start) + replacement + suffix + text.slice(end);
      onTextChange(nextText, start + replacement.length + suffix.length);
      setSwipeCandidates([]);
    },
    [text, cursorPos, settings.activeLanguage, phoneticBuffer, commitPhoneticBuffer, onTextChange]
  );

  const handleBackspace = useCallback(() => {
    playKeyFeedback('backspace', settings.soundEnabled, settings.vibrationEnabled);
    if (phoneticBuffer.length > 0) {
      setPhoneticBuffer((p) => p.slice(0, -1));
      return;
    }
    if (cursorPos === 0) return;
    // Handle Unicode surrogate pairs (emojis) cleanly
    const before = text.slice(0, cursorPos);
    const chars = Array.from(before);
    const removed = chars.pop() || '';
    const nextText = chars.join('') + text.slice(cursorPos);
    onTextChange(nextText, cursorPos - removed.length);
  }, [phoneticBuffer, cursorPos, text, onTextChange, settings.soundEnabled, settings.vibrationEnabled]);

  const stopBackspaceRepeat = () => {
    if (backspaceTimerRef.current) {
      window.clearTimeout(backspaceTimerRef.current);
      backspaceTimerRef.current = null;
    }
    if (backspaceIntervalRef.current) {
      window.clearInterval(backspaceIntervalRef.current);
      backspaceIntervalRef.current = null;
    }
  };

  const handleKeyPress = useCallback(
    (rawKey: string) => {
      playKeyFeedback('tap', settings.soundEnabled, settings.vibrationEnabled);
      setSwipeCandidates([]);

      // Bangla Phonetic composing buffer
      if (
        settings.activeLanguage === 'bn-phonetic' &&
        layer === 'alpha' &&
        !isLocked &&
        /^[a-zA-Z]$/.test(rawKey)
      ) {
        setPhoneticBuffer((prev) => prev + rawKey);
        return;
      }

      if (settings.activeLanguage === 'bn-phonetic' && phoneticBuffer) {
        commitPhoneticBuffer(undefined, false);
      }

      let char = rawKey;
      if (settings.activeLanguage === 'en' && layer === 'alpha' && /^[a-z]$/.test(rawKey)) {
        const shouldAutoCap =
          settings.autoCapitalize &&
          !isLocked &&
          (cursorPos === 0 || /[.!?]\s+$/.test(text.slice(0, cursorPos)));
        if (shiftMode !== 'off' || shouldAutoCap) {
          char = rawKey.toUpperCase();
        }
        if (shiftMode === 'once') setShiftMode('off');
      }

      insertAtCursor(char);
    },
    [
      settings.soundEnabled,
      settings.vibrationEnabled,
      settings.activeLanguage,
      settings.autoCapitalize,
      layer,
      isLocked,
      phoneticBuffer,
      commitPhoneticBuffer,
      shiftMode,
      cursorPos,
      text,
      insertAtCursor,
    ]
  );

  const handleSpace = () => {
    playKeyFeedback('space', settings.soundEnabled, settings.vibrationEnabled);
    if (phoneticBuffer) {
      commitPhoneticBuffer(undefined, true);
      return;
    }

    if (!isLocked && settings.activeLanguage === 'en') {
      const { token } = getActiveWordToken(text, cursorPos);
      if (token) {
        const { autoCorrection, shortcutExpansion } = getSuggestions({
          token,
          prevWord: '',
          language: settings.activeLanguage,
          baseWordsEn: BASE_WORDS_EN,
          baseWordsBn: BASE_WORDS_BN,
          personalDict,
          shortcuts,
          autoCorrect: settings.autoCorrect,
          nextWordPrediction: settings.nextWordPrediction,
        });
        if (shortcutExpansion) {
          replaceCurrentWord(shortcutExpansion, true);
          return;
        }
        if (autoCorrection) {
          replaceCurrentWord(autoCorrection, true);
          return;
        }
      }
    }

    insertAtCursor(' ');
  };

  const handleEnter = () => {
    playKeyFeedback('enter', settings.soundEnabled, settings.vibrationEnabled);
    if (phoneticBuffer) {
      commitPhoneticBuffer(undefined, false);
    }
    if (targetApp.multiline) {
      insertAtCursor('\n');
    } else {
      onEnterAction();
    }
  };

  const handleShiftClick = () => {
    const now = Date.now();
    if (now - lastShiftTapRef.current < 320) {
      setShiftMode((prev) => (prev === 'caps' ? 'off' : 'caps'));
    } else {
      setShiftMode((prev) => (prev === 'off' ? 'once' : 'off'));
    }
    lastShiftTapRef.current = now;
  };

  const cycleLanguage = () => {
    if (phoneticBuffer) commitPhoneticBuffer(undefined, false);
    const list = settings.enabledLanguages.length > 0 ? settings.enabledLanguages : (['en'] as KeyboardLanguage[]);
    const idx = list.indexOf(settings.activeLanguage);
    const next = list[(idx + 1) % list.length];
    onSettingsChange({ activeLanguage: next });
    setLayer(targetApp.numericOnly ? 'numeric' : 'alpha');
    onNotify(`Language: ${LANG_LABEL[next]}`);
  };

  const activeTokenInfo = useMemo(() => getActiveWordToken(text, cursorPos), [text, cursorPos]);

  const suggestionState = useMemo(() => {
    if (isLocked) return { items: [] as string[], autoCorrection: undefined as string | undefined };
    if (settings.activeLanguage === 'bn-phonetic' && phoneticBuffer) {
      return { items: getPhoneticCandidates(phoneticBuffer), autoCorrection: undefined };
    }
    if (swipeCandidates.length > 0) {
      return { items: swipeCandidates, autoCorrection: undefined };
    }
    return getSuggestions({
      token: activeTokenInfo.token,
      prevWord: activeTokenInfo.prevWord,
      language: settings.activeLanguage,
      baseWordsEn: BASE_WORDS_EN,
      baseWordsBn: BASE_WORDS_BN,
      personalDict,
      shortcuts,
      autoCorrect: settings.autoCorrect,
      nextWordPrediction: settings.nextWordPrediction,
    });
  }, [
    isLocked,
    settings.activeLanguage,
    phoneticBuffer,
    swipeCandidates,
    activeTokenInfo,
    personalDict,
    shortcuts,
    settings.autoCorrect,
    settings.nextWordPrediction,
  ]);

  const handleToolbarAction = (action: ToolbarActionId) => {
    if (action === 'theme') {
      const idx = THEME_CYCLE.indexOf(settings.themeId);
      const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
      onSettingsChange({ themeId: next });
      onNotify(`Theme: ${THEME_PRESETS[next].name}`);
      return;
    }
    if (action === 'onehand') {
      const cycle: KeyboardSettings['mode'][] = ['full', 'one-handed-right', 'one-handed-left', 'floating'];
      const next = cycle[(cycle.indexOf(settings.mode) + 1) % cycle.length];
      onSettingsChange({ mode: next });
      onNotify(`Mode: ${next}`);
      return;
    }
    if (
      isLocked &&
      (action === 'ai' || action === 'grammar' || action === 'tone' || action === 'translate' || action === 'clipboard' || action === 'voice' || action === 'handwriting')
    ) {
      onNotify('Protected field: AI, clipboard, voice, and handwriting are paused.');
      return;
    }
    onActivePanelChange(activePanel === action ? 'none' : action);
  };

  // Swipe pointer tracking on alpha grid
  const onGridPointerDown = (e: React.PointerEvent<HTMLElement>, keyChar: string) => {
    if (settings.activeLanguage !== 'en' || layer !== 'alpha' || !settings.swipeTyping || isLocked) return;
    if (!alphaGridRef.current) return;
    const rect = alphaGridRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const norm: Point = { x: (x / rect.width) * 10, y: (y / rect.height) * 3 };
    swipeStateRef.current = {
      active: true,
      startedKey: keyChar,
      pointsPx: [{ x, y }],
      pointsNorm: [norm],
      moved: false,
    };
  };

  const onGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = swipeStateRef.current;
    if (!st.active || !alphaGridRef.current) return;
    const rect = alphaGridRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const first = st.pointsPx[0];
    const travel = Math.hypot(x - first.x, y - first.y);
    if (travel > 28) {
      st.moved = true;
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      const norm: Point = { x: (x / rect.width) * 10, y: (y / rect.height) * 3 };
      st.pointsPx.push({ x, y });
      st.pointsNorm.push(norm);
      setSwipeTrail([...st.pointsPx]);
    }
  };

  const onGridPointerUp = () => {
    const st = swipeStateRef.current;
    if (!st.active) return;
    if (st.moved && st.pointsNorm.length >= 4) {
      const pool = [...personalDict.filter((d) => d.language === 'en').map((d) => d.word), ...BASE_WORDS_EN];
      const matches = matchSwipeGesture(st.pointsNorm, pool, 4);
      if (matches.length > 0) {
        setSwipeCandidates(matches);
        insertAtCursor((cursorPos > 0 && text[cursorPos - 1] !== ' ' && text[cursorPos - 1] !== '\n' ? ' ' : '') + matches[0] + ' ');
        playKeyFeedback('space', settings.soundEnabled, settings.vibrationEnabled);
      }
      setTimeout(() => setSwipeTrail([]), settings.animations ? 160 : 0);
    }
    swipeStateRef.current = { active: false, startedKey: '', pointsPx: [], pointsNorm: [], moved: false };
  };

  const startLongPress = (keyChar: string) => {
    const alts = LONG_PRESS_MAP[keyChar.toLowerCase()] || LONG_PRESS_MAP[keyChar];
    if (!alts || alts.length === 0) return;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      setAltPopup({ key: keyChar, options: alts });
      swipeStateRef.current.active = false;
    }, 360);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const fontClass =
    settings.font === 'display'
      ? 'font-display'
      : settings.font === 'mono'
      ? 'font-mono'
      : 'font-sans';

  const keyBorder =
    settings.borderIntensity === 'none'
      ? 'none'
      : settings.borderIntensity === 'glow'
      ? `1px solid ${theme.borderColor}`
      : settings.borderIntensity === 'crisp'
      ? `1px solid ${theme.isLight ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.18)'}`
      : `1px solid ${theme.borderColor}`;

  const keyStyle = (accent = false, alt = false): React.CSSProperties => ({
    backgroundColor: accent ? theme.keyAccentBg : alt ? theme.keyAltBg : theme.keyBg,
    color: accent ? theme.keyAccentText : theme.keyText,
    borderRadius: `${settings.keyRadius}px`,
    border: accent ? 'none' : keyBorder,
    opacity: accent ? 1 : Math.max(0.55, settings.keyTransparency / 100),
    boxShadow: settings.borderIntensity === 'glow' && !theme.isLight ? theme.activeGlow : undefined,
  });

  const rowHeight = Math.max(38, Math.round((settings.keyboardHeight - (settings.showNumberRow ? 105 : 70)) / 4));

  const alphaRows = useMemo(() => {
    if (layer === 'symbols1') return SYMBOLS_1_ROWS;
    if (layer === 'symbols2') return SYMBOLS_2_ROWS;
    if (settings.activeLanguage === 'bn-native') {
      return shiftMode !== 'off' ? BN_NATIVE_SHIFT_ROWS : BN_NATIVE_ROWS;
    }
    return EN_ALPHA_ROWS;
  }, [layer, settings.activeLanguage, shiftMode]);

  const visibleToolbar = settings.toolbarOrder.filter((id) => !settings.hiddenToolbarActions.includes(id));

  const widthModeClass =
    settings.mode === 'one-handed-left'
      ? 'max-w-[420px] mr-auto'
      : settings.mode === 'one-handed-right'
      ? 'max-w-[420px] ml-auto'
      : settings.mode === 'floating'
      ? 'max-w-[520px] mx-auto shadow-2xl shadow-violet-950/50'
      : settings.landscapePreview
      ? 'w-full'
      : 'w-full';

  const handleStickerInsert = (st: StickerItem) => {
    insertAtCursor(`[Sticker: ${st.label}] `);
    onNotify(`Inserted "${st.label}" (rich image fallback token)`);
  };

  const keyboardShellStyle: React.CSSProperties = {
    backgroundColor: settings.customBgTint || theme.panelBg,
  };

  return (
    <div className={`${widthModeClass} ${fontClass} transition-all duration-200`}>
      <div className={theme.isRgb ? 'p-[1.5px] rounded-2xl nexokey-rgb-frame' : ''}>
        <div
          style={keyboardShellStyle}
          className={`rounded-2xl border overflow-hidden ${
            theme.isLight ? 'border-zinc-300/80 text-zinc-900' : 'border-white/10 text-zinc-100'
          } p-2 sm:p-2.5 space-y-2 select-none`}
        >
          {/* Exact 8-Button Screenshot Toolbar: 4 AI Accent Tiles | Emoji, Clipboard, More, Voice Accent Tile */}
          <div className="flex items-center justify-between gap-1.5 px-1 pt-0.5 overflow-x-auto nexokey-scroll">
            {visibleToolbar.map((actionId, idx) => {
              const isActive = activePanel === actionId;
              const isAccentTile =
                actionId === 'grammar' ||
                actionId === 'tone' ||
                actionId === 'ai' ||
                actionId === 'translate' ||
                actionId === 'voice';
              const lockedAction =
                isLocked &&
                (actionId === 'ai' ||
                  actionId === 'grammar' ||
                  actionId === 'tone' ||
                  actionId === 'translate' ||
                  actionId === 'clipboard' ||
                  actionId === 'voice' ||
                  actionId === 'handwriting');
              const showDivider = idx === 4;
              return (
                <React.Fragment key={actionId}>
                  {showDivider && (
                    <span
                      aria-hidden="true"
                      className={`h-6 w-px shrink-0 mx-0.5 ${
                        theme.isLight ? 'bg-zinc-300' : 'bg-white/20'
                      }`}
                    />
                  )}
                  <button
                    onClick={() => handleToolbarAction(actionId)}
                    style={
                      isAccentTile && !lockedAction
                        ? { backgroundColor: theme.keyAccentBg, color: theme.keyAccentText }
                        : undefined
                    }
                    className={`h-9 min-w-[38px] flex-1 max-w-[46px] rounded-[9px] flex items-center justify-center shrink-0 transition-all ${
                      isActive
                        ? 'ring-2 ring-white/75 scale-[0.96]'
                        : lockedAction
                        ? 'opacity-30 cursor-not-allowed'
                        : isAccentTile
                        ? 'hover:brightness-110 active:scale-95'
                        : theme.isLight
                        ? 'hover:bg-black/5 text-zinc-800 active:scale-95'
                        : 'hover:bg-white/10 text-zinc-100 active:scale-95'
                    }`}
                    title={lockedAction ? 'Disabled on protected password/PIN field' : TOOLBAR_META[actionId].label}
                    aria-label={TOOLBAR_META[actionId].label}
                  >
                    {TOOLBAR_ICON[actionId]}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Sensitive Field Notice OR Exact 3-Slot Suggestion Strip (and | on | to) */}
          {isLocked ? (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  Sensitive field protected · Suggestions, clipboard capture, and AI actions paused.
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {settings.activeLanguage === 'bn-phonetic' && phoneticBuffer && (
                <div className="px-2.5 py-1 rounded-md bg-indigo-500/15 border border-indigo-400/30 text-xs font-mono text-indigo-300 text-center">
                  {phoneticBuffer} → {transliterateWord(phoneticBuffer)}
                </div>
              )}
              {(() => {
                const slots =
                  suggestionState.items.length > 0
                    ? suggestionState.items.slice(0, 3)
                    : settings.activeLanguage === 'en'
                    ? ['and', 'on', 'to']
                    : ['আমি', 'কেমন', 'ধন্যবাদ'];
                while (slots.length < 3) slots.push('');
                return (
                  <div className="grid grid-cols-3 items-center min-h-[34px]">
                    {slots.map((word, idx) => (
                      <div
                        key={`${word}_${idx}`}
                        className={`flex items-center justify-center ${
                          idx > 0
                            ? theme.isLight
                              ? 'border-l border-zinc-300'
                              : 'border-l border-white/15'
                            : ''
                        }`}
                      >
                        <button
                          disabled={!word}
                          onClick={() => {
                            if (!word) return;
                            if (suggestionState.items.length === 0) {
                              insertAtCursor((cursorPos > 0 && text[cursorPos - 1] !== ' ' && text[cursorPos - 1] !== '\n' ? ' ' : '') + word + ' ');
                            } else {
                              replaceCurrentWord(word, true);
                            }
                          }}
                          className={`w-full py-1.5 text-sm font-medium rounded-md transition-colors truncate px-2 disabled:opacity-0 ${
                            idx === 0 && (suggestionState.autoCorrection || phoneticBuffer)
                              ? 'text-indigo-300 font-semibold'
                              : theme.isLight
                              ? 'text-zinc-900 hover:bg-black/5'
                              : 'text-zinc-100 hover:bg-white/10'
                          }`}
                        >
                          {word}
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Active Inline Panel Drawer */}
          {(activePanel === 'grammar' || activePanel === 'tone') && !isLocked && (
            <AiWritingPanel
              activeText={text}
              isLight={theme.isLight}
              initialMode={activePanel === 'tone' ? 'tone' : 'grammar'}
              onInsert={insertAtCursor}
              onReplaceAll={(val) => onTextChange(val, val.length)}
              onClose={() => onActivePanelChange('none')}
              onNotify={onNotify}
            />
          )}
          {activePanel === 'more' && (
            <div
              className={`border rounded-xl p-3 space-y-3 ${
                theme.isLight ? 'bg-white border-zinc-200 text-zinc-900' : 'bg-[#0b0c14] border-white/10 text-zinc-100'
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">More Tools</h3>
                <button
                  onClick={() => onActivePanelChange('none')}
                  className={`p-1.5 rounded-lg ${theme.isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  onClick={() => onActivePanelChange('stickers')}
                  className={`p-2.5 rounded-lg text-xs font-medium flex flex-col items-center gap-1.5 ${
                    theme.isLight ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <Sticker className="w-4 h-4" />
                  <span>Stickers & GIF</span>
                </button>
                <button
                  onClick={() => {
                    if (isLocked) return;
                    onActivePanelChange('handwriting');
                  }}
                  disabled={isLocked}
                  className={`p-2.5 rounded-lg text-xs font-medium flex flex-col items-center gap-1.5 disabled:opacity-35 ${
                    theme.isLight ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <PenTool className="w-4 h-4" />
                  <span>Handwriting</span>
                </button>
                <button
                  onClick={() => handleToolbarAction('theme')}
                  className={`p-2.5 rounded-lg text-xs font-medium flex flex-col items-center gap-1.5 ${
                    theme.isLight ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <Palette className="w-4 h-4" />
                  <span>Theme: {THEME_PRESETS[settings.themeId].name}</span>
                </button>
                <button
                  onClick={() => handleToolbarAction('onehand')}
                  className={`p-2.5 rounded-lg text-xs font-medium flex flex-col items-center gap-1.5 ${
                    theme.isLight ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <PanelLeftClose className="w-4 h-4" />
                  <span>One-Handed</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
                <button
                  onClick={() => onTextChange(text, Math.max(0, cursorPos - 1))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 ${
                    theme.isLight ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Cursor Left
                </button>
                <button
                  onClick={() => onTextChange(text, Math.min(text.length, cursorPos + 1))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 ${
                    theme.isLight ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  Cursor Right
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onSettingsChange({ showNumberRow: !settings.showNumberRow })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    theme.isLight ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  Number Row: {settings.showNumberRow ? 'On' : 'Off'}
                </button>
                <button
                  onClick={cycleLanguage}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ml-auto ${
                    theme.isLight ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  {settings.activeLanguage === 'en' ? 'Switch to বাংলা' : 'Switch to English'}
                </button>
              </div>
            </div>
          )}
          {activePanel === 'ai' && !isLocked && (
            <AiChatPanel
              activeText={text}
              isLight={theme.isLight}
              messages={chatMessages}
              onMessagesChange={onChatMessagesChange}
              onInsert={insertAtCursor}
              onReplaceAll={(val) => onTextChange(val, val.length)}
              onClose={() => onActivePanelChange('none')}
              onNotify={onNotify}
            />
          )}
          {activePanel === 'translate' && !isLocked && (
            <TranslatePanel
              activeText={text}
              isLight={theme.isLight}
              saveHistory={privacy.saveTranslationHistory}
              history={translationHistory}
              onAddHistory={onAddTranslationHistory}
              onInsert={insertAtCursor}
              onReplaceAll={(val) => onTextChange(val, val.length)}
              onClose={() => onActivePanelChange('none')}
              onNotify={onNotify}
            />
          )}
          {activePanel === 'clipboard' && !isLocked && (
            <ClipboardPanel
              isLight={theme.isLight}
              enabled={privacy.clipboardHistoryEnabled}
              onToggleEnabled={(val) => onPrivacyChange({ clipboardHistoryEnabled: val })}
              items={clipboardItems}
              onInsert={insertAtCursor}
              onAdd={onAddClipboard}
              onTogglePin={onToggleClipboardPin}
              onToggleFav={onToggleClipboardFav}
              onDelete={onDeleteClipboard}
              onClear={onClearClipboard}
              onClose={() => onActivePanelChange('none')}
            />
          )}
          {activePanel === 'emoji' && (
            <EmojiPanel
              isLight={theme.isLight}
              recentEmojis={recentEmojis}
              favoriteEmojis={favoriteEmojis}
              lastWord={activeTokenInfo.prevWord || activeTokenInfo.token}
              onSelectEmoji={(em) => {
                insertAtCursor(em);
                onSelectEmojiRecord(em);
              }}
              onToggleFavorite={onToggleEmojiFav}
              onClose={() => onActivePanelChange('none')}
            />
          )}
          {activePanel === 'stickers' && (
            <StickersAndGifPanel
              isLight={theme.isLight}
              favoriteStickers={favoriteStickers}
              onToggleFavorite={onToggleStickerFav}
              onInsertSticker={handleStickerInsert}
              onClose={() => onActivePanelChange('none')}
            />
          )}
          {activePanel === 'voice' && !isLocked && (
            <VoicePanel
              isLight={theme.isLight}
              onInsert={(val) => insertAtCursor((cursorPos > 0 && text[cursorPos - 1] !== ' ' ? ' ' : '') + val)}
              onClose={() => onActivePanelChange('none')}
            />
          )}
          {activePanel === 'handwriting' && !isLocked && (
            <HandwritingPanel
              isLight={theme.isLight}
              onInsert={(val) => insertAtCursor((cursorPos > 0 && text[cursorPos - 1] !== ' ' ? ' ' : '') + val)}
              onClose={() => onActivePanelChange('none')}
            />
          )}

          {/* Long-press Alternate Characters Popup */}
          {altPopup && (
            <div
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
                theme.isLight ? 'bg-white border-zinc-300 shadow-lg' : 'bg-[#1a1530] border-violet-500/40 shadow-lg'
              }`}
            >
              <div className="flex items-center gap-1 overflow-x-auto nexokey-scroll">
                <span className="text-[11px] opacity-60 mr-1">Alternates:</span>
                {altPopup.options.map((alt) => (
                  <button
                    key={alt}
                    onClick={() => {
                      insertAtCursor(alt);
                      setAltPopup(null);
                    }}
                    className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                      theme.isLight ? 'hover:bg-zinc-100' : 'hover:bg-violet-600/40'
                    }`}
                  >
                    {alt}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setAltPopup(null)}
                className="text-xs px-2 py-1 opacity-70 hover:opacity-100"
              >
                Close
              </button>
            </div>
          )}

          {/* Numeric Keypad Mode */}
          {layer === 'numeric' ? (
            <div className="grid grid-cols-3 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((num) => (
                <button
                  key={num}
                  onClick={() => handleKeyPress(num)}
                  style={{ ...keyStyle(false, false), height: `${rowHeight + 6}px` }}
                  className="text-lg font-medium tabular-nums active:scale-95 transition-transform"
                >
                  {num}
                </button>
              ))}
              <button
                onClick={handleBackspace}
                style={{ ...keyStyle(false, true), height: `${rowHeight + 6}px` }}
                className="flex items-center justify-center active:scale-95 transition-transform"
                aria-label="Backspace"
              >
                <Delete className="w-5 h-5" />
              </button>
              <button
                onClick={() => setLayer('alpha')}
                style={{ ...keyStyle(false, true), height: `${rowHeight}px` }}
                className="text-xs font-medium col-span-1"
              >
                ABC
              </button>
              <button
                onClick={() => onTextChange('', 0)}
                style={{ ...keyStyle(false, true), height: `${rowHeight}px` }}
                className="text-xs font-medium col-span-1"
              >
                Clear
              </button>
              <button
                onClick={handleEnter}
                style={{ ...keyStyle(true, false), height: `${rowHeight}px` }}
                className="text-sm font-medium col-span-1 flex items-center justify-center gap-1"
              >
                {targetApp.enterLabel}
              </button>
            </div>
          ) : (
            <div className="space-y-1.5 relative">
              {/* Optional Number Row */}
              {settings.showNumberRow && layer === 'alpha' && (
                <div className="grid grid-cols-10 gap-1">
                  {(settings.activeLanguage === 'bn-native' ? BANGLA_NUMBER_ROW : NUMBER_ROW).map((num) => (
                    <button
                      key={num}
                      onClick={() => handleKeyPress(num)}
                      style={{ ...keyStyle(false, false), height: `${Math.max(32, rowHeight - 8)}px` }}
                      className="text-sm font-medium tabular-nums active:scale-95 transition-transform"
                    >
                      {num}
                    </button>
                  ))}
                </div>
              )}

              {/* Alpha / Symbol Key Matrix + Swipe Trail Overlay */}
              <div
                ref={alphaGridRef}
                onPointerMove={onGridPointerMove}
                onPointerUp={onGridPointerUp}
                onPointerCancel={onGridPointerUp}
                className="space-y-1.5 relative touch-none"
              >
                {swipeTrail.length > 1 && (
                  <svg className="absolute inset-0 w-full h-full pointer-events-none z-20">
                    <polyline
                      fill="none"
                      stroke={theme.trailColor}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeOpacity="0.85"
                      points={swipeTrail.map((p) => `${p.x},${p.y}`).join(' ')}
                    />
                  </svg>
                )}

                {alphaRows.map((row, rowIdx) => (
                  <div
                    key={rowIdx}
                    className={`flex items-center justify-center gap-1 ${rowIdx === 1 && row.length === 9 ? 'px-3 sm:px-5' : ''}`}
                  >
                    {rowIdx === 2 && (
                      <button
                        onClick={
                          layer === 'alpha'
                            ? handleShiftClick
                            : () => setLayer(layer === 'symbols1' ? 'symbols2' : 'symbols1')
                        }
                        style={{
                          ...keyStyle(shiftMode === 'caps' && layer === 'alpha', true),
                          height: `${rowHeight}px`,
                        }}
                        className="flex-[1.35] flex items-center justify-center text-xs font-semibold active:scale-95 transition-transform"
                        aria-label={layer === 'alpha' ? 'Shift' : 'More symbols'}
                      >
                        {layer === 'alpha' ? (
                          <ArrowUp className={`w-4 h-4 ${shiftMode !== 'off' ? 'text-violet-300' : ''}`} />
                        ) : layer === 'symbols1' ? (
                          '=\\<'
                        ) : (
                          '?123'
                        )}
                      </button>
                    )}

                    {row.map((keyChar) => {
                      const display =
                        layer === 'alpha' && settings.activeLanguage === 'en' && shiftMode !== 'off'
                          ? keyChar.toUpperCase()
                          : keyChar;
                      const hint =
                        settings.showLongPressHints && LONG_PRESS_MAP[keyChar]?.[0]
                          ? LONG_PRESS_MAP[keyChar][0]
                          : '';
                      return (
                        <button
                          key={keyChar}
                          onPointerDown={(e) => {
                            onGridPointerDown(e, keyChar);
                            startLongPress(keyChar);
                          }}
                          onPointerUp={() => {
                            cancelLongPress();
                            if (!swipeStateRef.current.moved) {
                              handleKeyPress(keyChar);
                            }
                          }}
                          onPointerLeave={cancelLongPress}
                          style={{ ...keyStyle(false, false), height: `${rowHeight}px` }}
                          className={`flex-1 min-w-0 relative flex items-center justify-center text-[15px] sm:text-base font-medium ${
                            settings.animations ? 'active:scale-95 transition-transform' : ''
                          }`}
                        >
                          {hint && (
                            <span
                              style={{ color: theme.keySubtext }}
                              className="absolute top-0.5 right-1 text-[9px] leading-none opacity-65 pointer-events-none"
                            >
                              {hint}
                            </span>
                          )}
                          <span>{display}</span>
                        </button>
                      );
                    })}

                    {rowIdx === 2 && (
                      <button
                        onPointerDown={() => {
                          handleBackspace();
                          stopBackspaceRepeat();
                          backspaceTimerRef.current = window.setTimeout(() => {
                            backspaceIntervalRef.current = window.setInterval(handleBackspace, 75);
                          }, 380);
                        }}
                        onPointerUp={stopBackspaceRepeat}
                        onPointerLeave={stopBackspaceRepeat}
                        onPointerCancel={stopBackspaceRepeat}
                        style={{ ...keyStyle(false, true), height: `${rowHeight}px` }}
                        className="flex-[1.35] flex items-center justify-center active:scale-95 transition-transform"
                        aria-label="Backspace"
                      >
                        <Delete className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Bottom Control Row */}
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setLayer(layer === 'alpha' ? 'symbols1' : 'alpha')}
                  style={{ ...keyStyle(false, true), height: `${rowHeight}px` }}
                  className="flex-[1.2] text-xs font-semibold flex items-center justify-center whitespace-nowrap"
                >
                  {layer === 'alpha' ? '?123' : settings.activeLanguage === 'en' ? 'ABC' : 'কখগ'}
                </button>

                <button
                  onClick={cycleLanguage}
                  style={{ ...keyStyle(false, true), height: `${rowHeight}px` }}
                  className="flex-[0.95] flex items-center justify-center"
                  title="Switch language (English / Bangla Phonetic / Bangla Native)"
                  aria-label="Switch keyboard language"
                >
                  <Globe className="w-4 h-4" />
                </button>

                <button
                  onClick={() => handleKeyPress(',')}
                  style={{ ...keyStyle(false, true), height: `${rowHeight}px` }}
                  className="flex-[0.75] text-base font-medium flex items-center justify-center"
                >
                  ,
                </button>

                {/* Spacebar with drag-to-move-cursor */}
                <button
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    spaceDragStartRef.current = { x: e.clientX, cursor: cursorPos };
                  }}
                  onPointerMove={(e) => {
                    const start = spaceDragStartRef.current;
                    if (!start) return;
                    const deltaPx = e.clientX - start.x;
                    if (Math.abs(deltaPx) >= 14) {
                      const charShift = Math.round(deltaPx / 14);
                      const nextCursor = Math.max(0, Math.min(text.length, start.cursor + charShift));
                      if (nextCursor !== cursorPos) {
                        onTextChange(text, nextCursor);
                      }
                    }
                  }}
                  onPointerUp={(e) => {
                    const start = spaceDragStartRef.current;
                    spaceDragStartRef.current = null;
                    if (start && Math.abs(e.clientX - start.x) < 14) {
                      handleSpace();
                    }
                  }}
                  onPointerCancel={() => {
                    spaceDragStartRef.current = null;
                  }}
                  style={{ ...keyStyle(false, false), height: `${rowHeight}px` }}
                  className="flex-[4.2] flex items-center justify-center gap-1.5 text-xs font-medium cursor-ew-resize"
                  title="Tap for space · Drag left/right to move cursor"
                >
                  <ChevronLeft className="w-3 h-3 opacity-35" />
                  <span className="truncate opacity-80">{LANG_LABEL[settings.activeLanguage]}</span>
                  <ChevronRight className="w-3 h-3 opacity-35" />
                </button>

                <button
                  onClick={() =>
                    handleKeyPress(settings.activeLanguage === 'en' ? '.' : '।')
                  }
                  style={{ ...keyStyle(false, true), height: `${rowHeight}px` }}
                  className="flex-[0.75] text-base font-medium flex items-center justify-center"
                  title={settings.activeLanguage === 'en' ? 'Period' : 'Bangla Dari (।)'}
                >
                  {settings.activeLanguage === 'en' ? '.' : '।'}
                </button>

                <button
                  onClick={handleEnter}
                  style={{ ...keyStyle(true, false), height: `${rowHeight}px` }}
                  className="flex-[1.55] flex items-center justify-center gap-1 text-xs font-semibold whitespace-nowrap px-2 active:scale-95 transition-transform hover:brightness-110"
                  title={targetApp.enterLabel}
                  aria-label={targetApp.enterLabel}
                >
                  <CornerDownLeft className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
