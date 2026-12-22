const PREFIX = 'nexokey_v1_';

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Handle quota errors without disrupting typing
  }
}

export function removeStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    // noop
  }
}

export function getStorageBreakdown(): Array<{ key: string; label: string; bytes: number }> {
  if (typeof window === 'undefined') return [];
  const labelMap: Record<string, string> = {
    settings: 'Keyboard & Theme Settings',
    privacy: 'Privacy Preferences',
    clipboard: 'Clipboard History & Snippets',
    dictionary: 'Personal Dictionary',
    shortcuts: 'Text Shortcuts',
    emoji_recent: 'Recent & Favorite Emojis',
    sticker_fav: 'Sticker Favorites & Recents',
    chat_history: 'AI Chat History',
    translate_history: 'Translation History',
  };
  const results: Array<{ key: string; label: string; bytes: number }> = [];
  for (const [key, label] of Object.entries(labelMap)) {
    const raw = window.localStorage.getItem(PREFIX + key);
    results.push({ key, label, bytes: raw ? new Blob([raw]).size : 0 });
  }
  return results;
}
