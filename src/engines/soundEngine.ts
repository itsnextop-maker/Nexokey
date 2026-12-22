let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playKeyFeedback(
  kind: 'tap' | 'space' | 'backspace' | 'enter',
  soundEnabled: boolean,
  vibrationEnabled: boolean
): void {
  if (vibrationEnabled && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(kind === 'enter' ? 14 : kind === 'backspace' ? 9 : 6);
    } catch {
      // Ignore unsupported vibration errors silently
    }
  }

  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  const freqMap = {
    tap: 420,
    space: 280,
    backspace: 210,
    enter: 520,
  };

  osc.type = kind === 'space' || kind === 'backspace' ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(freqMap[kind], now);
  osc.frequency.exponentialRampToValueAtTime(freqMap[kind] * 0.45, now + 0.032);

  gain.gain.setValueAtTime(kind === 'tap' ? 0.035 : 0.045, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.042);
}
