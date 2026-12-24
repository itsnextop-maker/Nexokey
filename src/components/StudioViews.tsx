import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  Moon,
  Plus,
  RefreshCw,
  Shield,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ClipboardItem,
  DictionaryEntry,
  FontOption,
  KeyboardLanguage,
  KeyboardMode,
  KeyboardSettings,
  PrivacySettings,
  TextShortcut,
  ThemePresetId,
} from '../types/nexokey';
import { ROADMAP_LANGUAGES, THEME_PRESETS, TOOLBAR_META } from '../data/keyboardData';
import { DOC_ENTRIES, ENVIRONMENT_ASSESSMENT, KOTLIN_BLUEPRINTS, MILESTONE_TASKS } from '../data/docsData';
import { getStorageBreakdown } from '../utils/storage';
import { SetupWalkthrough } from './SetupWalkthrough';

const cardClass =
  'rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0e0e18] p-5';
const mutedText = 'text-zinc-500 dark:text-zinc-400';

export function CustomizeView({
  settings,
  onSettingsChange,
  uiTheme,
  onUiThemeChange,
}: {
  settings: KeyboardSettings;
  onSettingsChange: (patch: Partial<KeyboardSettings>) => void;
  uiTheme: 'dark' | 'light';
  onUiThemeChange: (t: 'dark' | 'light') => void;
}) {
  const moveToolbar = (index: number, delta: number) => {
    const next = [...settings.toolbarOrder];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onSettingsChange({ toolbarOrder: next });
  };

  const toggleToolbarHidden = (id: KeyboardSettings['toolbarOrder'][number]) => {
    const isHidden = settings.hiddenToolbarActions.includes(id);
    const next = isHidden
      ? settings.hiddenToolbarActions.filter((x) => x !== id)
      : [...settings.hiddenToolbarActions, id];
    onSettingsChange({ hiddenToolbarActions: next });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Themes & Customization</h1>
          <p className={`text-sm mt-1 ${mutedText}`}>
            Adjust keyboard presets, geometry, feedback, layout modes, and toolbar ordering. Changes apply live in the Workbench.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-white/5">
          <button
            onClick={() => onUiThemeChange('dark')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              uiTheme === 'dark' ? 'bg-violet-600 text-white' : mutedText
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Studio Dark
          </button>
          <button
            onClick={() => onUiThemeChange('light')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              uiTheme === 'light' ? 'bg-violet-600 text-white' : mutedText
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Studio Light
          </button>
        </div>
      </div>

      {/* 6 Theme Presets */}
      <div className={cardClass}>
        <h2 className="text-base font-semibold mb-4">Keyboard Theme Presets</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((id) => {
            const preset = THEME_PRESETS[id];
            const active = settings.themeId === id;
            return (
              <button
                key={id}
                onClick={() => onSettingsChange({ themeId: id, customBgTint: '' })}
                className={`text-left rounded-xl p-3 border transition-all ${
                  active
                    ? 'border-violet-500 ring-1 ring-violet-500/40'
                    : 'border-zinc-200 dark:border-white/10 hover:border-violet-500/40'
                }`}
              >
                <div
                  className={`h-16 rounded-lg p-2 flex flex-col justify-between mb-3 border border-black/10 ${
                    preset.isRgb ? 'nexokey-rgb-frame' : ''
                  }`}
                  style={preset.isRgb ? undefined : { backgroundColor: preset.panelBg }}
                >
                  <div className="grid grid-cols-6 gap-1">
                    {['Q', 'W', 'E', 'R', 'T', 'Y'].map((k) => (
                      <div
                        key={k}
                        className="h-5 rounded flex items-center justify-center text-[10px] font-medium"
                        style={{
                          backgroundColor: preset.keyBg,
                          color: preset.keyText,
                          border: `1px solid ${preset.borderColor}`,
                        }}
                      >
                        {k}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <div className="h-4 flex-1 rounded" style={{ backgroundColor: preset.keyAltBg }} />
                    <div className="h-4 flex-[2.5] rounded" style={{ backgroundColor: preset.keyBg }} />
                    <div className="h-4 flex-1 rounded" style={{ backgroundColor: preset.keyAccentBg }} />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{preset.name}</span>
                  {active && <Check className="w-4 h-4 text-violet-500" />}
                </div>
                <p className={`text-xs mt-1 ${mutedText}`}>{preset.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Geometry, Borders, Feedback & Mode */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${cardClass} space-y-5`}>
          <h2 className="text-base font-semibold">Keycap Geometry & Surface</h2>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span>Key Radius</span>
              <span className="font-mono tabular-nums">{settings.keyRadius}px</span>
            </div>
            <input
              type="range"
              min={2}
              max={18}
              value={settings.keyRadius}
              onChange={(e) => onSettingsChange({ keyRadius: Number(e.target.value) })}
              className="w-full accent-violet-600"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span>Key Opacity</span>
              <span className="font-mono tabular-nums">{settings.keyTransparency}%</span>
            </div>
            <input
              type="range"
              min={60}
              max={100}
              value={settings.keyTransparency}
              onChange={(e) => onSettingsChange({ keyTransparency: Number(e.target.value) })}
              className="w-full accent-violet-600"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span>Keyboard Height</span>
              <span className="font-mono tabular-nums">{settings.keyboardHeight}px</span>
            </div>
            <input
              type="range"
              min={230}
              max={350}
              step={5}
              value={settings.keyboardHeight}
              onChange={(e) => onSettingsChange({ keyboardHeight: Number(e.target.value) })}
              className="w-full accent-violet-600"
            />
          </label>

          <div className="space-y-2">
            <div className="text-xs font-medium">Key Border Style</div>
            <div className="grid grid-cols-4 gap-2">
              {(['none', 'subtle', 'crisp', 'glow'] as const).map((b) => (
                <button
                  key={b}
                  onClick={() => onSettingsChange({ borderIntensity: b })}
                  className={`py-2 text-xs font-medium rounded-lg capitalize border transition-colors ${
                    settings.borderIntensity === b
                      ? 'bg-violet-600 border-violet-600 text-white'
                      : 'border-zinc-200 dark:border-white/10 hover:border-violet-500/40'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium">Keyboard Font</div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'sans', label: 'Plus Jakarta' },
                { id: 'display', label: 'Bricolage' },
                { id: 'mono', label: 'JetBrains Mono' },
              ] as Array<{ id: FontOption; label: string }>).map((f) => (
                <button
                  key={f.id}
                  onClick={() => onSettingsChange({ font: f.id })}
                  className={`py-2 text-xs font-medium rounded-lg border transition-colors ${
                    settings.font === f.id
                      ? 'bg-violet-600 border-violet-600 text-white'
                      : 'border-zinc-200 dark:border-white/10 hover:border-violet-500/40'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div>
              <div className="text-xs font-medium">Custom Background Tint</div>
              <div className={`text-[11px] ${mutedText}`}>Optional hex override for the keyboard deck.</div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={settings.customBgTint || '#0d0a1a'}
                onChange={(e) => onSettingsChange({ customBgTint: e.target.value })}
                className="w-9 h-8 rounded border border-zinc-300 dark:border-white/15 bg-transparent cursor-pointer"
              />
              {settings.customBgTint && (
                <button
                  onClick={() => onSettingsChange({ customBgTint: '' })}
                  className={`text-xs hover:underline ${mutedText}`}
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        <div className={`${cardClass} space-y-5`}>
          <h2 className="text-base font-semibold">Layout Mode & Feedback</h2>

          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'full', label: 'Full Width' },
              { id: 'one-handed-left', label: 'One-Handed Left' },
              { id: 'one-handed-right', label: 'One-Handed Right' },
              { id: 'floating', label: 'Floating Deck' },
            ] as Array<{ id: KeyboardMode; label: string }>).map((m) => (
              <button
                key={m.id}
                onClick={() => onSettingsChange({ mode: m.id })}
                className={`py-2.5 text-xs font-medium rounded-lg border transition-colors ${
                  settings.mode === m.id
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'border-zinc-200 dark:border-white/10 hover:border-violet-500/40'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="divide-y divide-zinc-200 dark:divide-white/10">
            {[
              { key: 'showNumberRow', label: 'Persistent Number Row', desc: 'Displays 1–0 (or ১–০ in Bangla) above alpha keys.' },
              { key: 'showLongPressHints', label: 'Long-Press Hint Labels', desc: 'Shows alternate diacritics and conjunct hints.' },
              { key: 'animations', label: 'Key Press Animations', desc: 'Smooth scale settle and swipe trail fade.' },
              { key: 'soundEnabled', label: 'Synthesized Key Clicks', desc: 'Subtle offline Web Audio click feedback.' },
              { key: 'vibrationEnabled', label: 'Haptic Vibration', desc: 'Uses device vibration API where supported.' },
              { key: 'landscapePreview', label: 'Wide / Landscape Preview', desc: 'Expands Workbench frame to full container width.' },
            ].map((item) => {
              const checked = Boolean(settings[item.key as keyof KeyboardSettings]);
              return (
                <label key={item.key} className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">{item.label}</div>
                    <div className={`text-xs ${mutedText}`}>{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => onSettingsChange({ [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-violet-600 shrink-0"
                  />
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Customizable Toolbar */}
      <div className={cardClass}>
        <h2 className="text-base font-semibold mb-1">Customizable Toolbar</h2>
        <p className={`text-xs mb-4 ${mutedText}`}>Reorder or hide actions displayed along the top strip of the keyboard.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {settings.toolbarOrder.map((id, idx) => {
            const hidden = settings.hiddenToolbarActions.includes(id);
            return (
              <div
                key={id}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
                  hidden
                    ? 'border-zinc-200/60 dark:border-white/5 opacity-50'
                    : 'border-zinc-200 dark:border-white/10'
                }`}
              >
                <span className="text-xs font-medium truncate">{TOOLBAR_META[id].label}</span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    onClick={() => moveToolbar(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-25"
                    aria-label="Move left"
                  >
                    <ArrowUp className="w-3 h-3 -rotate-90" />
                  </button>
                  <button
                    onClick={() => moveToolbar(idx, 1)}
                    disabled={idx === settings.toolbarOrder.length - 1}
                    className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-25"
                    aria-label="Move right"
                  >
                    <ArrowDown className="w-3 h-3 -rotate-90" />
                  </button>
                  <button
                    onClick={() => toggleToolbarHidden(id)}
                    className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                    title={hidden ? 'Show action' : 'Hide action'}
                  >
                    {hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function LanguagesView({
  settings,
  onSettingsChange,
}: {
  settings: KeyboardSettings;
  onSettingsChange: (patch: Partial<KeyboardSettings>) => void;
}) {
  const toggleLang = (code: KeyboardLanguage) => {
    const exists = settings.enabledLanguages.includes(code);
    if (exists && settings.enabledLanguages.length === 1) return;
    const next = exists
      ? settings.enabledLanguages.filter((l) => l !== code)
      : [...settings.enabledLanguages, code];
    onSettingsChange({
      enabledLanguages: next,
      activeLanguage: next.includes(settings.activeLanguage) ? settings.activeLanguage : next[0],
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Languages & Typing Engine</h1>
        <p className={`text-sm mt-1 ${mutedText}`}>
          Configure active offline typing layouts, Bangla Unicode handling, and prediction behavior.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${cardClass} space-y-3`}>
          <h2 className="text-base font-semibold">Enabled Keyboard Layouts</h2>
          {([
            { id: 'en' as KeyboardLanguage, name: 'English (US QWERTY)', detail: 'Autocorrect, swipe typing, next-word prediction, shortcuts.' },
            { id: 'bn-phonetic' as KeyboardLanguage, name: 'বাংলা Phonetic (Banglish)', detail: 'Type "ami banglay gaan gai" to compose Unicode Bangla offline.' },
            { id: 'bn-native' as KeyboardLanguage, name: 'বাংলা Native Unicode', detail: 'Direct Bengali script keys with shifted vowels and hasanta (্).' },
          ]).map((lang) => {
            const enabled = settings.enabledLanguages.includes(lang.id);
            const active = settings.activeLanguage === lang.id;
            return (
              <div
                key={lang.id}
                className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-white/10"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold">{lang.name}</div>
                  <div className={`text-xs ${mutedText}`}>{lang.detail}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {enabled && (
                    <button
                      onClick={() => onSettingsChange({ activeLanguage: lang.id })}
                      className={`px-2.5 py-1 text-xs rounded-md font-medium ${
                        active
                          ? 'bg-violet-600 text-white'
                          : 'border border-zinc-200 dark:border-white/15 hover:border-violet-500/40'
                      }`}
                    >
                      {active ? 'Active' : 'Use'}
                    </button>
                  )}
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={() => toggleLang(lang.id)}
                    className="w-4 h-4 accent-violet-600"
                    aria-label={`Enable ${lang.name}`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className={`${cardClass} space-y-2`}>
          <h2 className="text-base font-semibold mb-2">Typing Preferences</h2>
          <div className="divide-y divide-zinc-200 dark:divide-white/10">
            {[
              { key: 'autoCapitalize', label: 'Auto-Capitalization', desc: 'Capitalizes the first letter of a new sentence in English.' },
              { key: 'autoCorrect', label: 'Offline Autocorrection', desc: 'Fixes common typos automatically when pressing Space.' },
              { key: 'nextWordPrediction', label: 'Next-Word Prediction', desc: 'Suggests contextual follow-up words in English and Bangla.' },
              { key: 'swipeTyping', label: 'Swipe / Gesture Typing', desc: 'Glide across English alpha keys to match words by path geometry.' },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
                <div>
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className={`text-xs ${mutedText}`}>{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(settings[item.key as keyof KeyboardSettings])}
                  onChange={(e) => onSettingsChange({ [item.key]: e.target.checked })}
                  className="w-4 h-4 accent-violet-600 shrink-0"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className={cardClass}>
        <h2 className="text-base font-semibold mb-3">International Language Matrix</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className={`border-b border-zinc-200 dark:border-white/10 text-xs ${mutedText}`}>
                <th className="py-2.5 pr-4 font-medium">Language</th>
                <th className="py-2.5 pr-4 font-medium">Script</th>
                <th className="py-2.5 pr-4 font-medium">Current Status</th>
                <th className="py-2.5 font-medium">Implementation Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
              {ROADMAP_LANGUAGES.map((lang) => (
                <tr key={lang.code} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-4 font-medium whitespace-nowrap">{lang.name}</td>
                  <td className={`py-2.5 pr-4 text-xs whitespace-nowrap ${mutedText}`}>{lang.script}</td>
                  <td className="py-2.5 pr-4 text-xs whitespace-nowrap">
                    <span className={lang.status === 'Live' ? 'text-emerald-600 dark:text-emerald-400 font-medium' : mutedText}>
                      {lang.status}
                    </span>
                  </td>
                  <td className={`py-2.5 text-xs ${mutedText}`}>{lang.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AiAndDataView({
  healthStatus,
  dictionary,
  onAddDict,
  onDeleteDict,
  shortcuts,
  onAddShortcut,
  onDeleteShortcut,
  clipboardItems,
  onDeleteClipboard,
  onClearClipboard,
}: {
  healthStatus: { ok: boolean; aiConfigured: boolean; defaultModel: string } | null;
  dictionary: DictionaryEntry[];
  onAddDict: (word: string, language: 'en' | 'bn') => void;
  onDeleteDict: (id: string) => void;
  shortcuts: TextShortcut[];
  onAddShortcut: (trigger: string, expansion: string, language: 'en' | 'bn' | 'any') => void;
  onDeleteShortcut: (id: string) => void;
  clipboardItems: ClipboardItem[];
  onDeleteClipboard: (id: string) => void;
  onClearClipboard: () => void;
}) {
  const [dictWord, setDictWord] = useState('');
  const [dictLang, setDictLang] = useState<'en' | 'bn'>('en');
  const [trigger, setTrigger] = useState('');
  const [expansion, setExpansion] = useState('');
  const [scLang, setScLang] = useState<'en' | 'bn' | 'any'>('any');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI Architecture & Productivity Data</h1>
        <p className={`text-sm mt-1 ${mutedText}`}>
          Manage server-side AI task routing, personal dictionary entries, text shortcuts, and saved clipboard snippets.
        </p>
      </div>

      {/* AI Provider Status (NO API Key Input UI!) */}
      <div className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold">Server-Side AI Provider Configuration</h2>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Credentials are managed externally by the server environment (Settings &gt; Secrets) and never exposed to browser storage or UI inputs.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-right">
            <div>Model: {healthStatus?.defaultModel || 'gemini-helium'}</div>
            <div className={healthStatus?.aiConfigured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
              {healthStatus
                ? healthStatus.aiConfigured
                  ? 'Server API Ready · Stateless (no-store)'
                  : 'Server key missing · Offline typing only'
                : 'Checking server health...'}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className={`border-b border-zinc-200 dark:border-white/10 text-xs ${mutedText}`}>
                <th className="py-2 pr-4 font-medium">Task</th>
                <th className="py-2 pr-4 font-medium">Server Route</th>
                <th className="py-2 pr-4 font-medium">Retention</th>
                <th className="py-2 font-medium">Execution Trigger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5 text-xs">
              <tr>
                <td className="py-2.5 pr-4 font-medium">Writing, Grammar & Tone</td>
                <td className="py-2.5 pr-4 font-mono">/api/ai/writing</td>
                <td className={`py-2.5 pr-4 ${mutedText}`}>Stateless (store: false)</td>
                <td className={mutedText}>Explicit user click · Preview required</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Multilingual Translation</td>
                <td className="py-2.5 pr-4 font-mono">/api/ai/translate</td>
                <td className={`py-2.5 pr-4 ${mutedText}`}>Stateless (store: false)</td>
                <td className={mutedText}>Explicit user click · EN/BN + 9 langs</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">AI Chat Assistant</td>
                <td className="py-2.5 pr-4 font-mono">/api/ai/chat/stream</td>
                <td className={`py-2.5 pr-4 ${mutedText}`}>Stateless SSE stream</td>
                <td className={mutedText}>Context attached only when toggled on</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Handwriting Recognition</td>
                <td className="py-2.5 pr-4 font-mono">/api/ai/handwriting</td>
                <td className={`py-2.5 pr-4 ${mutedText}`}>Stateless (store: false)</td>
                <td className={mutedText}>Explicit Recognize click on canvas strokes</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Dictionary + Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${cardClass} space-y-4`}>
          <div>
            <h2 className="text-base font-semibold">Personal Dictionary</h2>
            <p className={`text-xs ${mutedText}`}>Custom words prioritized in offline suggestions and swipe matching.</p>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={dictWord}
              onChange={(e) => setDictWord(e.target.value)}
              placeholder="Add word (English or বাংলা)..."
              className="flex-1 min-w-0 text-xs px-3 py-2 rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/30 outline-none"
            />
            <select
              value={dictLang}
              onChange={(e) => setDictLang(e.target.value as 'en' | 'bn')}
              className="text-xs px-2.5 py-2 rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/40"
            >
              <option value="en">EN</option>
              <option value="bn">BN</option>
            </select>
            <button
              onClick={() => {
                if (!dictWord.trim()) return;
                onAddDict(dictWord.trim(), dictLang);
                setDictWord('');
              }}
              className="px-3 py-2 text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
          <div className="divide-y divide-zinc-200/70 dark:divide-white/5 max-h-60 overflow-y-auto nexokey-scroll">
            {dictionary.length === 0 ? (
              <div className={`text-xs py-6 text-center ${mutedText}`}>No custom dictionary words yet.</div>
            ) : (
              dictionary.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-medium">{d.word}</span>
                    <span className={`text-xs ml-2 ${mutedText}`}>{d.language.toUpperCase()}</span>
                  </div>
                  <button
                    onClick={() => onDeleteDict(d.id)}
                    className={`p-1.5 rounded hover:text-red-400 ${mutedText}`}
                    aria-label={`Remove ${d.word}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className={`${cardClass} space-y-4`}>
          <div>
            <h2 className="text-base font-semibold">Text Shortcuts</h2>
            <p className={`text-xs ${mutedText}`}>Type a short trigger and press Space to expand automatically.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              placeholder="Trigger (e.g. addr)"
              className="sm:col-span-3 text-xs px-3 py-2 rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/30 outline-none"
            />
            <input
              type="text"
              value={expansion}
              onChange={(e) => setExpansion(e.target.value)}
              placeholder="Expanded text or phrase..."
              className="sm:col-span-6 text-xs px-3 py-2 rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/30 outline-none"
            />
            <select
              value={scLang}
              onChange={(e) => setScLang(e.target.value as 'en' | 'bn' | 'any')}
              className="sm:col-span-1 text-xs px-1.5 py-2 rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/40"
            >
              <option value="any">Any</option>
              <option value="en">EN</option>
              <option value="bn">BN</option>
            </select>
            <button
              onClick={() => {
                if (!trigger.trim() || !expansion.trim()) return;
                onAddShortcut(trigger.trim(), expansion.trim(), scLang);
                setTrigger('');
                setExpansion('');
              }}
              className="sm:col-span-2 px-3 py-2 text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white rounded-lg flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
          <div className="divide-y divide-zinc-200/70 dark:divide-white/5 max-h-60 overflow-y-auto nexokey-scroll">
            {shortcuts.length === 0 ? (
              <div className={`text-xs py-6 text-center ${mutedText}`}>No shortcuts saved yet.</div>
            ) : (
              shortcuts.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <span className="font-mono text-xs text-violet-500 dark:text-violet-400 mr-2">{s.trigger}</span>
                    <span className="text-xs truncate">{s.expansion}</span>
                  </div>
                  <button
                    onClick={() => onDeleteShortcut(s.id)}
                    className={`p-1.5 rounded hover:text-red-400 shrink-0 ${mutedText}`}
                    aria-label={`Delete shortcut ${s.trigger}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Clipboard Archive Overview */}
      <div className={cardClass}>
        <div className="flex items-center justify-between gap-4 mb-3">
          <div>
            <h2 className="text-base font-semibold">Saved Clipboard & Snippets</h2>
            <p className={`text-xs ${mutedText}`}>{clipboardItems.length} entries stored locally on this device.</p>
          </div>
          {clipboardItems.length > 0 && (
            <button onClick={onClearClipboard} className="text-xs text-red-500 hover:underline">
              Clear all entries
            </button>
          )}
        </div>
        <div className="divide-y divide-zinc-200/70 dark:divide-white/5 max-h-56 overflow-y-auto nexokey-scroll">
          {clipboardItems.length === 0 ? (
            <div className={`text-xs py-6 text-center ${mutedText}`}>Clipboard store is empty.</div>
          ) : (
            clipboardItems.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-4 py-2.5">
                <div className="min-w-0">
                  <div className="text-sm truncate">{c.text}</div>
                  <div className={`text-xs ${mutedText}`}>
                    {c.folder} {c.pinned ? '· Pinned' : ''} {c.favorite ? '· Favorite' : ''}
                  </div>
                </div>
                <button
                  onClick={() => onDeleteClipboard(c.id)}
                  className={`p-1.5 rounded hover:text-red-400 shrink-0 ${mutedText}`}
                  aria-label="Delete clipboard entry"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function PrivacyView({
  privacy,
  onPrivacyChange,
  onExportBackup,
  onImportBackup,
  onClearAllData,
}: {
  privacy: PrivacySettings;
  onPrivacyChange: (patch: Partial<PrivacySettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (json: string) => void;
  onClearAllData: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const breakdown = useMemo(() => getStorageBreakdown(), [privacy]);
  const totalBytes = breakdown.reduce((sum, item) => sum + item.bytes, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Privacy, Storage & Backup</h1>
        <p className={`text-sm mt-1 ${mutedText}`}>
          Control local retention, verify sensitive-field isolation, inspect storage usage, and export or restore your configuration.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${cardClass} space-y-2`}>
          <div className="flex items-center gap-2 mb-2">
            <Shield className="w-4 h-4 text-violet-500" />
            <h2 className="text-base font-semibold">Active Privacy Guards</h2>
          </div>
          <div className="divide-y divide-zinc-200 dark:divide-white/10">
            {[
              { key: 'strictSensitiveLock', label: 'Strict Password & PIN Lockdown', desc: 'Disables AI, suggestions, clipboard capture, and voice on protected fields.' },
              { key: 'clipboardHistoryEnabled', label: 'Opt-in Clipboard History', desc: 'Saves copied entries locally only when enabled.' },
              { key: 'saveTranslationHistory', label: 'Save Local Translation History', desc: 'Keeps recent translations in browser storage for quick reuse.' },
              { key: 'saveChatHistory', label: 'Save Local AI Chat History', desc: 'Persists AI assistant messages locally across reloads.' },
            ].map((row) => (
              <label key={row.key} className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
                <div>
                  <div className="text-sm font-medium">{row.label}</div>
                  <div className={`text-xs ${mutedText}`}>{row.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(privacy[row.key as keyof PrivacySettings])}
                  onChange={(e) => onPrivacyChange({ [row.key]: e.target.checked })}
                  className="w-4 h-4 accent-violet-600 shrink-0"
                />
              </label>
            ))}
          </div>

          <div className="pt-3 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium">Clipboard Auto-Expiry</div>
              <div className={`text-xs ${mutedText}`}>Unpinned entries expire automatically after this window.</div>
            </div>
            <select
              value={privacy.clipboardExpiryHours}
              onChange={(e) => onPrivacyChange({ clipboardExpiryHours: Number(e.target.value) })}
              className="text-xs px-3 py-2 rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/40"
            >
              <option value={1}>1 hour</option>
              <option value={12}>12 hours</option>
              <option value={24}>24 hours</option>
              <option value={168}>7 days</option>
            </select>
          </div>
        </div>

        <div className={`${cardClass} space-y-5`}>
          <div>
            <h2 className="text-base font-semibold">Data Flow Transparency</h2>
            <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
              Normal English and Bangla typing runs exclusively in your browser with zero background network traffic. When you explicitly press Run, Translate, Send, or Recognize Handwriting, only that submitted snippet is forwarded via the NEXOKEY server to the configured third-party Gemini API provider with <code className="font-mono">store: false</code>. Never paste passwords or secrets into AI panels.
            </p>
          </div>

          <div className="border-t border-zinc-200 dark:border-white/10 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Local Storage Breakdown</h3>
              <span className="text-xs font-mono tabular-nums">{(totalBytes / 1024).toFixed(2)} KB total</span>
            </div>
            <div className="space-y-1.5">
              {breakdown.map((b) => (
                <div key={b.key} className="flex items-center justify-between text-xs py-1">
                  <span className={mutedText}>{b.label}</span>
                  <span className="font-mono tabular-nums">{b.bytes} B</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-zinc-200 dark:border-white/10 pt-4 flex flex-wrap gap-2.5">
            <button
              onClick={onExportBackup}
              className="px-3.5 py-2 text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white rounded-lg flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export Backup JSON
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 text-xs font-medium border border-zinc-200 dark:border-white/15 hover:border-violet-500/40 rounded-lg flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              Restore Backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') onImportBackup(reader.result);
                };
                reader.readAsText(file);
                e.target.value = '';
              }}
            />
            <button
              onClick={onClearAllData}
              className="px-3.5 py-2 text-xs font-medium text-red-500 border border-red-500/25 hover:bg-red-500/10 rounded-lg ml-auto"
            >
              Reset All Local Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SpecsAndDocsView({
  healthStatus,
  onRefreshHealth,
  onNotify,
}: {
  healthStatus: { ok: boolean; aiConfigured: boolean; defaultModel: string } | null;
  onRefreshHealth: () => void;
  onNotify: (msg: string) => void;
}) {
  const [selectedDoc, setSelectedDoc] = useState(DOC_ENTRIES[0].filename);
  const [selectedKotlin, setSelectedKotlin] = useState(KOTLIN_BLUEPRINTS[0].path);

  const activeDoc = DOC_ENTRIES.find((d) => d.filename === selectedDoc) || DOC_ENTRIES[0];
  const activeKotlin = KOTLIN_BLUEPRINTS.find((k) => k.path === selectedKotlin) || KOTLIN_BLUEPRINTS[0];

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  const vibrationSupported =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const audioSupported =
    typeof window !== 'undefined' &&
    Boolean(window.AudioContext || (window as any).webkitAudioContext);
  const clipboardSupported =
    typeof navigator !== 'undefined' && Boolean(navigator.clipboard);

  const copyCode = async (content: string, label: string) => {
    await navigator.clipboard.writeText(content).catch(() => {});
    onNotify(`Copied ${label}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Specs, Diagnostics & Kotlin Blueprints</h1>
          <p className={`text-sm mt-1 ${mutedText}`}>
            Verified environment report, milestone tracking, project documentation, and native Android starter contracts.
          </p>
        </div>
        <button
          onClick={onRefreshHealth}
          className="px-3.5 py-2 text-xs font-medium border border-zinc-200 dark:border-white/15 hover:border-violet-500/40 rounded-lg flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Recheck Server
        </button>
      </div>

      {/* Download Real Android APK Project */}
      <div className={`${cardClass} space-y-4 border-indigo-500/30`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-base font-semibold">Build & Install NEXOKEY as a System-Wide Android APK</h2>
            <p className={`text-sm leading-relaxed ${mutedText}`}>
              This container cannot compile an APK directly because it has no Android SDK or Gradle. Download the complete native Kotlin <code className="font-mono text-xs">InputMethodService</code> project below — it includes a ready-to-run GitHub Actions workflow (<code className="font-mono text-xs">build-apk.yml</code>) that automatically builds your installable <code className="font-mono text-xs">app-debug.apk</code> for Instagram, WhatsApp, Messenger, Chrome, and every Android app.
            </p>
          </div>
          <a
            href="/api/android/download-project"
            download="NEXOKEY-Android-Project.zip"
            className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#5b6ef5] hover:bg-[#4e61e8] text-white transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Download Android Project (.zip)
          </a>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-zinc-200 dark:border-white/10 text-xs">
          <div>
            <div className="font-semibold mb-1">1. Build the APK</div>
            <p className={mutedText}>Upload the unzipped folder to a GitHub repo and open Actions (or open it in Android Studio) to generate <code className="font-mono">app-debug.apk</code>.</p>
          </div>
          <div>
            <div className="font-semibold mb-1">2. Enable on Android</div>
            <p className={mutedText}>Install the APK, open NEXOKEY, tap Enable in Android Settings, then select NEXOKEY as your active keyboard.</p>
          </div>
          <div>
            <div className="font-semibold mb-1">3. Type Everywhere</div>
            <p className={mutedText}>Open Instagram, WhatsApp, or Chrome. Labeled tools, Voice Typing, Multi-Alphabet suggestions, custom translate pairs, and password lockdown work natively.</p>
          </div>
        </div>
      </div>

      {/* Animated Setup & Usage Walkthrough */}
      <SetupWalkthrough />

      {/* Honest Environment Assessment & Browser Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${cardClass} lg:col-span-2 space-y-3`}>
          <h2 className="text-base font-semibold">Environment Assessment</h2>
          <p className={`text-sm leading-relaxed ${mutedText}`}>{ENVIRONMENT_ASSESSMENT.verdict}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-zinc-200 dark:border-white/10 text-xs">
            <div>
              <div className={mutedText}>Web Runtime</div>
              <div className="font-mono mt-1">{ENVIRONMENT_ASSESSMENT.runtime}</div>
            </div>
            <div>
              <div className={mutedText}>Android SDK</div>
              <div className="font-mono mt-1 text-amber-600 dark:text-amber-400">{ENVIRONMENT_ASSESSMENT.androidSdk}</div>
            </div>
            <div>
              <div className={mutedText}>AI Backend</div>
              <div className="font-mono mt-1">{ENVIRONMENT_ASSESSMENT.aiBackend}</div>
            </div>
          </div>
        </div>

        <div className={`${cardClass} space-y-2.5`}>
          <h2 className="text-base font-semibold">Live Diagnostics</h2>
          <div className="divide-y divide-zinc-200/70 dark:divide-white/5 text-xs">
            {[
              { label: 'Express Server Health', val: healthStatus?.ok ? 'Reachable' : 'Unavailable', ok: Boolean(healthStatus?.ok) },
              { label: 'Gemini API Key (Server)', val: healthStatus?.aiConfigured ? 'Configured' : 'Missing', ok: Boolean(healthStatus?.aiConfigured) },
              { label: 'Web Speech API', val: speechSupported ? 'Supported' : 'Unsupported', ok: speechSupported },
              { label: 'Web Audio API', val: audioSupported ? 'Supported' : 'Unsupported', ok: audioSupported },
              { label: 'Vibration API', val: vibrationSupported ? 'Supported' : 'Unavailable', ok: vibrationSupported },
              { label: 'Clipboard API', val: clipboardSupported ? 'Supported' : 'Restricted', ok: clipboardSupported },
              { label: 'Viewport Size', val: typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : '—', ok: true },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-2">
                <span className={mutedText}>{row.label}</span>
                <span className={`font-mono tabular-nums ${row.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {row.val}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Milestone Status Matrix */}
      <div className={cardClass}>
        <h2 className="text-base font-semibold mb-3">Milestone Matrix (M1–M9)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b border-zinc-200 dark:border-white/10 ${mutedText}`}>
                <th className="py-2 pr-4 font-medium">Milestone</th>
                <th className="py-2 pr-4 font-medium">Scope</th>
                <th className="py-2 pr-4 font-medium">Web Workbench</th>
                <th className="py-2 pr-4 font-medium">Native Android</th>
                <th className="py-2 font-medium">Honest Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
              {MILESTONE_TASKS.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-4 font-semibold whitespace-nowrap">{m.milestone}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">{m.feature}</td>
                  <td className={`py-2.5 pr-4 whitespace-nowrap font-medium ${m.webStatus === 'Completed' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {m.webStatus}
                  </td>
                  <td className={`py-2.5 pr-4 whitespace-nowrap ${mutedText}`}>{m.androidStatus}</td>
                  <td className={`py-2.5 ${mutedText}`}>{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Documentation Browser */}
      <div className={`${cardClass} grid grid-cols-1 lg:grid-cols-12 gap-5`}>
        <div className="lg:col-span-4 space-y-1">
          <div className="flex items-center gap-2 mb-3">
            <FileText className="w-4 h-4 text-violet-500" />
            <h2 className="text-base font-semibold">Project Documentation (11)</h2>
          </div>
          <div className="space-y-1 max-h-80 overflow-y-auto nexokey-scroll pr-1">
            {DOC_ENTRIES.map((doc) => (
              <button
                key={doc.filename}
                onClick={() => setSelectedDoc(doc.filename)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
                  selectedDoc === doc.filename
                    ? 'bg-violet-600 text-white font-medium'
                    : 'hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <div className="font-mono">{doc.filename}</div>
                <div className={`text-[11px] truncate ${selectedDoc === doc.filename ? 'text-violet-100' : mutedText}`}>
                  {doc.summary}
                </div>
              </button>
            ))}
          </div>
        </div>
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">{activeDoc.title}</h3>
              <p className={`text-xs ${mutedText}`}>{activeDoc.category} · {activeDoc.filename}</p>
            </div>
            <button
              onClick={() => copyCode(activeDoc.content, activeDoc.filename)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-white/15 flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
          </div>
          <pre className="text-xs font-mono leading-relaxed whitespace-pre-wrap p-4 rounded-xl bg-zinc-50 dark:bg-black/40 border border-zinc-200 dark:border-white/10 max-h-80 overflow-y-auto nexokey-scroll">
            {activeDoc.content}
          </pre>
        </div>
      </div>

      {/* Kotlin Starter Blueprints */}
      <div className={`${cardClass} grid grid-cols-1 lg:grid-cols-12 gap-5`}>
        <div className="lg:col-span-4 space-y-1">
          <div className="flex items-center gap-2 mb-3">
            <FileCode2 className="w-4 h-4 text-blue-500" />
            <h2 className="text-base font-semibold">Android Kotlin Blueprints</h2>
          </div>
          <div className="space-y-1">
            {KOTLIN_BLUEPRINTS.map((bp) => (
              <button
                key={bp.path}
                onClick={() => setSelectedKotlin(bp.path)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
                  selectedKotlin === bp.path
                    ? 'bg-blue-600 text-white font-medium'
                    : 'hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <div className="font-mono truncate">{bp.path.split('/').pop()}</div>
                <div className={`text-[11px] truncate ${selectedKotlin === bp.path ? 'text-blue-100' : mutedText}`}>
                  {bp.module}
                </div>
              </button>
            ))}
          </div>
        </div>
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-mono truncate">{activeKotlin.path}</div>
              <p className={`text-xs mt-0.5 ${mutedText}`}>{activeKotlin.description}</p>
            </div>
            <button
              onClick={() => copyCode(activeKotlin.code, activeKotlin.path.split('/').pop() || 'file')}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-white/15 flex items-center gap-1 shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
          </div>
          <pre className="text-xs font-mono leading-relaxed whitespace-pre p-4 rounded-xl bg-zinc-50 dark:bg-black/40 border border-zinc-200 dark:border-white/10 overflow-x-auto max-h-80 nexokey-scroll">
            {activeKotlin.code}
          </pre>
        </div>
      </div>
    </div>
  );
}
