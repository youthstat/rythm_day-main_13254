import { handleLocalApiRequest } from './localStore.ts';

/**
 * Застосунок працює без бекенд-сервера (GitHub Pages):
 * усі «/api/...» виклики обробляються локально в браузері,
 * а localStore синхронізується з Firebase Firestore.
 */
export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  return handleLocalApiRequest<T>(url, options);
}

export function speakEnglishWord(text: string, accent: 'US' | 'UK' = 'US', audioUrl?: string | null) {
  if (audioUrl) {
    try {
      const audio = new Audio(audioUrl);
      audio.play().catch(() => speakViaSpeechSynthesis(text, accent));
      return;
    } catch {
      // fallback
    }
  }
  speakViaSpeechSynthesis(text, accent);
}

function speakViaSpeechSynthesis(text: string, accent: 'US' | 'UK') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = accent === 'UK' ? 'en-GB' : 'en-US';
  utter.rate = 0.92;
  window.speechSynthesis.speak(utter);
}
