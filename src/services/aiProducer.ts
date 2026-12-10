import type { AiAnalysis, GenreType } from '../types.ts';

/**
 * OpenRouter BYOK AI producer service.
 * The user's own free OpenRouter key + model live on-device (localStorage);
 * advice is fetched directly from OpenRouter. Every failure path returns the
 * caller's fallback analysis so the remix core is never blocked.
 * Design: docs/superpowers/specs/2026-12-10-openrouter-byok-design.md
 */

export interface AiSettings {
  apiKey: string;
  model: string;
}

export const DEFAULT_MODEL = 'openrouter/free';

export type AiStorage = {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
};

const API_KEY_STORAGE_KEY = 'edm.openrouter.apiKey';
const MODEL_STORAGE_KEY = 'edm.openrouter.model';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

const SYSTEM_PROMPT =
  'You are a world-class Electronic Dance Music (EDM) mixing engineer and producer. ' +
  'Answer with a single JSON object only, no other text.';

function resolveStorage(storage?: AiStorage): AiStorage {
  if (storage) return storage;
  try {
    return globalThis.localStorage;
  } catch {
    // Storage access itself throws (sandboxed/private context). Reads behave
    // as "nothing saved"; writes must THROW so saveAiSettings can honestly
    // report ok:false instead of a fake success backed by a no-op.
    return {
      getItem: () => null,
      setItem: () => { throw new Error('Storage unavailable'); },
      removeItem: () => {},
    };
  }
}

/** A model id is free iff it is the free router or ends in `:free` (case-sensitive, trimmed). */
export function isFreeModelId(model: string): boolean {
  const id = model.trim();
  return id === DEFAULT_MODEL || id.endsWith(':free');
}

export function validateModelId(
  model: string,
): { ok: true; model: string } | { ok: false; error: string } {
  const id = model.trim();
  if (id === '') return { ok: true, model: DEFAULT_MODEL };
  if (!isFreeModelId(id)) {
    return {
      ok: false,
      error: 'Only free models are allowed (the id must end in ":free" or be "openrouter/free").',
    };
  }
  return { ok: true, model: id };
}

export function getAiSettings(storage?: AiStorage): AiSettings {
  const store = resolveStorage(storage);
  try {
    const apiKey = store.getItem(API_KEY_STORAGE_KEY) ?? '';
    const storedModel = (store.getItem(MODEL_STORAGE_KEY) ?? '').trim();
    return { apiKey, model: storedModel === '' ? DEFAULT_MODEL : storedModel };
  } catch {
    return { apiKey: '', model: DEFAULT_MODEL };
  }
}

export function saveAiSettings(
  apiKey: string,
  model: string,
  storage?: AiStorage,
): { ok: true } | { ok: false; error: string } {
  const validated = validateModelId(model);
  if (!validated.ok) return validated;
  try {
    const store = resolveStorage(storage);
    store.setItem(API_KEY_STORAGE_KEY, apiKey.trim());
    store.setItem(MODEL_STORAGE_KEY, validated.model);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not save settings on this device (storage unavailable).' };
  }
}

export function clearAiSettings(storage?: AiStorage): void {
  try {
    const store = resolveStorage(storage);
    store.removeItem(API_KEY_STORAGE_KEY);
    store.removeItem(MODEL_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing to clear, never throw.
  }
}

/**
 * Parse a model reply into an AiAnalysis. Strips one markdown fence pair,
 * coerces loose field types, and fills invalid/missing fields from the
 * fallback. Returns the fallback object itself when parsing fails entirely.
 */
export function parseAiResponse(content: string, fallback: AiAnalysis): AiAnalysis {
  try {
    let text = content.trim();
    if (text.startsWith('```')) {
      text = text.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '').trim();
    }
    const parsed: unknown = JSON.parse(text);
    if (parsed === null || typeof parsed !== 'object') return fallback;
    const obj = parsed as Record<string, unknown>;

    const advice = typeof obj.advice === 'string' && obj.advice.trim() !== '' ? obj.advice : fallback.advice;
    const bpmNumber = Number(obj.recommendedBpm);
    const recommendedBpm = Number.isFinite(bpmNumber) ? bpmNumber : fallback.recommendedBpm;
    const elements = Array.isArray(obj.keyElements)
      ? obj.keyElements.filter((e): e is string => typeof e === 'string' && e.trim() !== '')
      : [];
    const keyElements = elements.length > 0 ? elements : fallback.keyElements;
    const presetNotes =
      typeof obj.presetNotes === 'string' && obj.presetNotes.trim() !== '' ? obj.presetNotes : fallback.presetNotes;

    return { advice, recommendedBpm, keyElements, presetNotes };
  } catch {
    return fallback;
  }
}

export interface AiAdviceRequest {
  genre: GenreType;
  bpm: number;
  duration: number;
  userCustomPrompt?: string;
}

/**
 * Fetch live AI advice from OpenRouter using the saved BYOK key/model.
 * Never rejects: no key, invalid model, non-2xx, network failure, or an
 * unparsable reply all return `fallback` (with no network call when the
 * settings are unusable). Payload follows spec D2: genre/BPM/duration/
 * prompt only — never the file name or audio.
 */
export async function fetchAiAdvice(
  req: AiAdviceRequest,
  fallback: AiAnalysis,
  deps?: { fetchImpl?: typeof fetch; storage?: AiStorage },
): Promise<AiAnalysis> {
  try {
    const settings = getAiSettings(deps?.storage);
    const apiKey = settings.apiKey.trim();
    if (apiKey === '' || !isFreeModelId(settings.model)) return fallback;

    const userPrompt =
      `Selected Target Genre: "${req.genre}". Detected BPM: ${req.bpm || 128}. ` +
      `Track Duration: ${Math.round(req.duration || 0)}s. ` +
      `User Custom Direction: "${req.userCustomPrompt || 'Make it dancefloor ready'}".\n\n` +
      `Provide expert producer recommendations for this remix in valid JSON format with keys:\n` +
      `1. "advice": A 2-3 sentence high-level mixing/production strategy for transforming this track into an authentic ${req.genre} remix.\n` +
      `2. "recommendedBpm": Suggested target BPM for this genre (number).\n` +
      `3. "keyElements": Array of 4 specific sonic elements to emphasize (e.g., "909 Kick drum", "Resonant LFO Wobble", "Warm Cassette Saturation").\n` +
      `4. "presetNotes": Brief guidance on EQ, filter cutoff, and sidechain intensity.`;

    const fetchImpl = deps?.fetchImpl ?? globalThis.fetch;
    const response = await fetchImpl(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'X-Title': 'EDM Remix Studio',
      },
      body: JSON.stringify({
        model: settings.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!response.ok) return fallback;

    const data: unknown = await response.json();
    const record = data as { model?: unknown; choices?: Array<{ message?: { content?: unknown } }> };
    const content = record?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') return fallback;

    const parsed = parseAiResponse(content, fallback);
    if (parsed === fallback) return fallback;
    const servedModel = typeof record.model === 'string' && record.model !== '' ? record.model : undefined;
    return servedModel ? { ...parsed, model: servedModel } : parsed;
  } catch {
    return fallback;
  }
}
