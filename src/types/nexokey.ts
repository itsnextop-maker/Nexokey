export type KeyboardLanguage = 'en' | 'bn-native' | 'bn-phonetic';

export type KeyboardLayer = 'alpha' | 'shift' | 'symbols1' | 'symbols2' | 'numeric';

export type ThemePresetId =
  | 'clevertype-dark'
  | 'purple-neon'
  | 'black-violet'
  | 'blue-neon'
  | 'rgb'
  | 'minimal-dark'
  | 'minimal-light';

export type KeyboardMode = 'full' | 'one-handed-left' | 'one-handed-right' | 'floating';

export type FontOption = 'sans' | 'display' | 'mono';

export type ToolbarActionId =
  | 'grammar'
  | 'tone'
  | 'ai'
  | 'translate'
  | 'emoji'
  | 'clipboard'
  | 'more'
  | 'voice'
  | 'stickers'
  | 'handwriting'
  | 'theme'
  | 'onehand';

export type ActivePanel =
  | 'none'
  | 'ai'
  | 'grammar'
  | 'tone'
  | 'translate'
  | 'clipboard'
  | 'emoji'
  | 'stickers'
  | 'voice'
  | 'handwriting'
  | 'more';

export type StudioTab =
  | 'workbench'
  | 'customize'
  | 'languages'
  | 'ai-data'
  | 'privacy'
  | 'specs';

export type TargetAppId =
  | 'whatsapp'
  | 'messenger'
  | 'instagram'
  | 'chrome'
  | 'email'
  | 'notes'
  | 'search'
  | 'password'
  | 'numeric';

export interface TargetAppConfig {
  id: TargetAppId;
  name: string;
  inputLabel: string;
  placeholder: string;
  enterLabel: string;
  multiline: boolean;
  sensitive: boolean;
  numericOnly: boolean;
  initialText: string;
  description: string;
  imeOptions: string;
}

export interface KeyboardSettings {
  themeId: ThemePresetId;
  keyRadius: number;
  keyTransparency: number;
  keyboardHeight: number;
  borderIntensity: 'none' | 'subtle' | 'crisp' | 'glow';
  font: FontOption;
  animations: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  showNumberRow: boolean;
  showLongPressHints: boolean;
  autoCapitalize: boolean;
  autoCorrect: boolean;
  nextWordPrediction: boolean;
  swipeTyping: boolean;
  mode: KeyboardMode;
  landscapePreview: boolean;
  activeLanguage: KeyboardLanguage;
  enabledLanguages: KeyboardLanguage[];
  toolbarOrder: ToolbarActionId[];
  hiddenToolbarActions: ToolbarActionId[];
  customBgTint: string;
}

export interface ClipboardItem {
  id: string;
  text: string;
  createdAt: number;
  pinned: boolean;
  favorite: boolean;
  folder: 'General' | 'Snippets' | 'Work' | 'Bangla';
  expiresAt?: number;
}

export interface DictionaryEntry {
  id: string;
  word: string;
  language: 'en' | 'bn';
  frequency: number;
}

export interface TextShortcut {
  id: string;
  trigger: string;
  expansion: string;
  language: 'en' | 'bn' | 'any';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
  model?: string;
}

export interface TranslationRecord {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  transliteration: string;
  createdAt: number;
}

export interface PrivacySettings {
  clipboardHistoryEnabled: boolean;
  clipboardExpiryHours: number;
  saveTranslationHistory: boolean;
  saveChatHistory: boolean;
  strictSensitiveLock: boolean;
}

export interface EmojiItem {
  char: string;
  name: string;
  keywords: string[];
  category: 'Smileys' | 'Gestures' | 'Hearts' | 'People' | 'Nature' | 'Food' | 'Objects' | 'Symbols';
  supportsSkinTone?: boolean;
}

export interface StickerItem {
  id: string;
  label: string;
  pack: string;
  keywords: string[];
  accentA: string;
  accentB: string;
  glyph: string;
}

export interface DocEntry {
  filename: string;
  title: string;
  category: 'Specification' | 'Engineering' | 'Quality & Privacy';
  summary: string;
  content: string;
}

export interface MilestoneTask {
  id: string;
  milestone: string;
  feature: string;
  webStatus: 'Completed' | 'Needs testing' | 'Limited' | 'Blocked';
  androidStatus: 'Pending' | 'In progress' | 'Blocked';
  notes: string;
}

export interface KotlinBlueprintFile {
  path: string;
  module: string;
  description: string;
  code: string;
}
