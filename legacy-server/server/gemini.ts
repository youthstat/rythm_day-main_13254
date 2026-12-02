import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { SERVER_CONFIG } from './config.ts';

const ai = new GoogleGenAI({
  apiKey: SERVER_CONFIG.geminiApiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const GEMINI_MODEL = 'gemini-4-hydrogen';

// Daily spend / call safeguard per user
const dailyCallsMap = new Map<string, { date: string; count: number }>();
const MAX_DAILY_AI_CALLS = 180;

export function checkAndTrackAiBudget(userKey: string, dateStr: string): boolean {
  const entry = dailyCallsMap.get(userKey);
  if (!entry || entry.date !== dateStr) {
    dailyCallsMap.set(userKey, { date: dateStr, count: 1 });
    return true;
  }
  if (entry.count >= MAX_DAILY_AI_CALLS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export async function generateStructuredJson<T>(params: {
  systemInstruction: string;
  contents: string;
  responseSchema: Record<string, unknown>;
  userKey?: string;
  dateStr?: string;
}): Promise<T> {
  if (params.userKey && params.dateStr) {
    if (!checkAndTrackAiBudget(params.userKey, params.dateStr)) {
      throw new Error('Досягнуто денний ліміт запитів до ШІ. Спробуйте завтра.');
    }
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY не налаштовано на сервері.');
  }

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: params.contents,
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as T;
}

export async function generateTextReply(params: {
  systemInstruction: string;
  contents: string;
  userKey?: string;
  dateStr?: string;
}): Promise<string> {
  if (params.userKey && params.dateStr) {
    if (!checkAndTrackAiBudget(params.userKey, params.dateStr)) {
      throw new Error('Досягнуто денний ліміт запитів до ШІ. Спробуйте завтра.');
    }
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY не налаштовано на сервері.');
  }

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: params.contents,
    config: {
      systemInstruction: params.systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return (response.text ?? '').trim();
}

export { ai };
