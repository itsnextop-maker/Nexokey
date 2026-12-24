import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Languages,
  Mic,
  Pause,
  Play,
  Settings,
  Smile,
  Sparkles,
  Wand2,
} from 'lucide-react';

interface Scene {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  durationMs: number;
}

const SCENES: Scene[] = [
  {
    id: 'enable',
    badge: 'Step 1 of 4',
    title: 'Install APK & Enable NEXOKEY',
    subtitle: 'Open the NEXOKEY app after installing app-debug.apk and flip NEXOKEY ON in Android keyboard settings.',
    durationMs: 3600,
  },
  {
    id: 'select-mic',
    badge: 'Step 2 of 4',
    title: 'Select Active & Allow Microphone',
    subtitle: 'Choose NEXOKEY from the input picker and tap "Allow Microphone" once so voice typing works in every app.',
    durationMs: 3800,
  },
  {
    id: 'multi-translate',
    badge: 'Step 3 of 4',
    title: 'Multi-Alphabet & Custom Translate',
    subtitle: 'Type with English letters to get EN / বাংলা / हिन्दी / ES suggestions, or swap any From → To translate pair.',
    durationMs: 4200,
  },
  {
    id: 'toolbar-emoji',
    badge: 'Step 4 of 4',
    title: 'Labeled Toolbar & Dead Rose Emoji',
    subtitle: 'Every tool shows a clear label (Fix, Tone, AI, Trans, Emoji, Paste, More, Mic), plus 1,100+ emojis including 🥀.',
    durationMs: 4000,
  },
];

export function SetupWalkthrough() {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  const scene = SCENES[sceneIdx];

  useEffect(() => {
    if (!playing) return;
    const stepMs = 50;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + (stepMs / scene.durationMs) * 100;
        if (next >= 100) {
          setSceneIdx((idx) => (idx + 1) % SCENES.length);
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [playing, scene.durationMs, sceneIdx]);

  const jumpTo = (idx: number) => {
    const safe = (idx + SCENES.length) % SCENES.length;
    setSceneIdx(safe);
    setProgress(0);
  };

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0e0e18] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Animated Setup & Usage Guide</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Interactive looping walkthrough (plays right here in place of an MP4 video).
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => jumpTo(sceneIdx - 1)}
            className="p-2 rounded-lg border border-zinc-200 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5"
            aria-label="Previous step"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setPlaying((p) => !p)}
            className="px-3 py-2 rounded-lg bg-[#5b6ef5] hover:bg-[#4e61e8] text-white text-xs font-medium flex items-center gap-1.5"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            onClick={() => jumpTo(sceneIdx + 1)}
            className="p-2 rounded-lg border border-zinc-200 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5"
            aria-label="Next step"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center rounded-xl bg-[#07080f] border border-white/10 p-5 text-white overflow-hidden">
        {/* Animated phone preview */}
        <div className="md:col-span-5 flex justify-center">
          <div className="w-[240px] rounded-[24px] border border-white/15 bg-[#0c0e18] p-3 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between text-[10px] text-zinc-400 px-1">
              <span>NEXOKEY</span>
              <span className="text-indigo-400 font-medium">{scene.badge}</span>
            </div>

            {scene.id === 'enable' && (
              <div className="space-y-2 py-2">
                <div className="flex items-center gap-2 text-xs text-zinc-300 px-1">
                  <Settings className="w-3.5 h-3.5 text-indigo-400 animate-spin" style={{ animationDuration: '6s' }} />
                  <span>On-screen keyboards</span>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold">NEXOKEY</div>
                    <div className="text-[10px] text-zinc-400">Multi-language + AI</div>
                  </div>
                  <div
                    className={`w-10 h-5 rounded-full p-0.5 transition-all duration-500 ${
                      progress > 30 ? 'bg-indigo-500' : 'bg-zinc-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform duration-500 ${
                        progress > 30 ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>
                <div
                  className={`rounded-lg px-2.5 py-1.5 text-[10px] flex items-center gap-1.5 transition-opacity duration-500 ${
                    progress > 55 ? 'opacity-100 bg-emerald-500/15 text-emerald-300' : 'opacity-0'
                  }`}
                >
                  <Check className="w-3 h-3" />
                  Ready to select as active keyboard
                </div>
              </div>
            )}

            {scene.id === 'select-mic' && (
              <div className="space-y-2 py-2">
                <div className="rounded-xl bg-indigo-500/15 border border-indigo-400/40 p-2.5 flex items-center justify-between">
                  <span className="text-xs font-medium">NEXOKEY</span>
                  <span className="w-4 h-4 rounded-full bg-indigo-500 flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </span>
                </div>
                <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 p-2.5 flex items-center gap-2.5">
                  <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-rose-500">
                    <Mic className="w-4 h-4 text-white" />
                    <span className="absolute inset-0 rounded-full bg-rose-400/50 animate-ping" />
                  </div>
                  <div className="text-[11px] leading-snug">
                    <div className="font-semibold text-rose-200">Listening...</div>
                    <div className="text-zinc-300">
                      {progress > 45 ? '"Hello how are you today"' : 'Speak naturally in any language'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {scene.id === 'multi-translate' && (
              <div className="space-y-2 py-1">
                <div className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-[11px] text-zinc-200 font-mono">
                  {progress < 50 ? 'ami|' : 'hola|'}
                </div>
                <div className="grid grid-cols-3 gap-1 text-[10px] text-center">
                  {(progress < 50 ? ['ami', 'আমি', 'अमी'] : ['hola', 'হ্যালো', 'Hello']).map((w, i) => (
                    <div
                      key={w}
                      className={`rounded-md py-1 border ${
                        i === 1
                          ? 'bg-indigo-500/25 border-indigo-400/50 text-indigo-200 font-semibold'
                          : 'bg-white/5 border-white/10 text-zinc-300'
                      }`}
                    >
                      {w}
                    </div>
                  ))}
                </div>
                <div className="rounded-lg bg-white/5 border border-white/10 p-2 flex items-center justify-between text-[10px]">
                  <span className="px-1.5 py-0.5 rounded bg-white/10 flex items-center gap-1">
                    <Languages className="w-3 h-3 text-indigo-400" />
                    EN
                  </span>
                  <ArrowLeftRight className="w-3 h-3 text-zinc-400" />
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/30 text-indigo-200 font-semibold">
                    {progress < 50 ? 'BN' : 'ES'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-indigo-500 text-white font-semibold">Go</span>
                </div>
              </div>
            )}

            {scene.id === 'toolbar-emoji' && (
              <div className="space-y-2 py-1">
                <div className="grid grid-cols-4 gap-1 text-[9px] text-center">
                  {[
                    { Icon: Wand2, lbl: 'Fix' },
                    { Icon: Sparkles, lbl: 'Tone' },
                    { Icon: Languages, lbl: 'Trans' },
                    { Icon: Mic, lbl: 'Mic' },
                  ].map(({ Icon, lbl }) => (
                    <div
                      key={lbl}
                      className="rounded-lg bg-indigo-500/20 border border-indigo-400/30 py-1.5 flex flex-col items-center gap-0.5"
                    >
                      <Icon className="w-3 h-3 text-indigo-300" />
                      <span className="text-indigo-100 font-medium">{lbl}</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-lg bg-white/5 border border-white/10 px-2 py-1.5 flex items-center justify-between text-[10px]">
                  <span className="flex items-center gap-1 text-zinc-300">
                    <Smile className="w-3 h-3 text-indigo-400" />
                    dead rose
                  </span>
                  <span className="text-base leading-none animate-bounce">🥀</span>
                </div>
                <div className="flex items-center justify-around text-base py-0.5">
                  <span>😂</span>
                  <span>❤️</span>
                  <span className="ring-2 ring-indigo-400 rounded-md px-1 bg-indigo-500/20">🥀</span>
                  <span>🫶</span>
                  <span>💀</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scene explanation & timeline */}
        <div className="md:col-span-7 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-indigo-400">{scene.badge}</div>
          <h3 className="text-xl font-bold leading-tight">{scene.title}</h3>
          <p className="text-sm text-zinc-300 leading-relaxed">{scene.subtitle}</p>
          <p className="text-xs text-zinc-400">
            Default AI in the APK is pre-filled for <span className="text-zinc-200 font-medium">Google AI Studio</span>{' '}
            (<code className="font-mono text-indigo-300">gemini-3.5-flash-lite</code>). Paste your API key in Settings whenever you want full cloud AI.
          </p>

          {/* Clickable scene progress bars */}
          <div className="grid grid-cols-4 gap-2 pt-2">
            {SCENES.map((s, idx) => {
              const fill = idx < sceneIdx ? 100 : idx === sceneIdx ? progress : 0;
              return (
                <button
                  key={s.id}
                  onClick={() => jumpTo(idx)}
                  className="text-left space-y-1.5 group"
                  aria-label={`Jump to ${s.title}`}
                >
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-indigo-400 transition-all duration-75"
                      style={{ width: `${fill}%` }}
                    />
                  </div>
                  <div
                    className={`text-[10px] truncate transition-colors ${
                      idx === sceneIdx ? 'text-white font-semibold' : 'text-zinc-500 group-hover:text-zinc-300'
                    }`}
                  >
                    {idx + 1}. {s.title.split(' ')[0]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
