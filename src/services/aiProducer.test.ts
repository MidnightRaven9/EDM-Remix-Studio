import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MODEL,
  clearAiSettings,
  fetchAiAdvice,
  getAiSettings,
  isFreeModelId,
  parseAiResponse,
  saveAiSettings,
  validateModelId,
  type AiStorage,
} from './aiProducer.ts';
import type { AiAnalysis } from '../types.ts';

const FALLBACK: AiAnalysis = {
  advice: 'fallback advice',
  recommendedBpm: 128,
  keyElements: ['Fallback Element'],
  presetNotes: 'fallback notes',
};

function fakeStorage(initial: Record<string, string> = {}): AiStorage & { map: Map<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

const throwingStorage: AiStorage = {
  getItem: () => { throw new Error('denied'); },
  setItem: () => { throw new Error('denied'); },
  removeItem: () => { throw new Error('denied'); },
};

type FetchCall = { url: string; init: RequestInit };
function fakeFetch(handler: (call: FetchCall) => Promise<unknown>) {
  const calls: FetchCall[] = [];
  const impl = (async (url: unknown, init?: RequestInit) => {
    const call = { url: String(url), init: init ?? {} };
    calls.push(call);
    return handler(call);
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe('isFreeModelId', () => {
  it('accepts the free router', () => assert.equal(isFreeModelId('openrouter/free'), true));
  it('accepts a :free model id', () => assert.equal(isFreeModelId('meta/muse-ember-1.1:free'), true));
  it('rejects a paid model id without :free', () => assert.equal(isFreeModelId('meta-llama/llama-3.3-70b-instruct'), false));
  it('is case-sensitive', () => assert.equal(isFreeModelId('OpenRouter/Free'), false));
  it('trims surrounding whitespace', () => assert.equal(isFreeModelId(' foo/bar:free '), true));
});

describe('validateModelId', () => {
  it('empty string reverts to the default model', () =>
    assert.deepEqual(validateModelId(''), { ok: true, model: DEFAULT_MODEL }));
  it('whitespace-only reverts to the default model', () =>
    assert.deepEqual(validateModelId('   '), { ok: true, model: DEFAULT_MODEL }));
  it('rejects a non-free model and mentions free models', () => {
    const result = validateModelId('openai/gpt-4o');
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /free/i);
  });
});

describe('settings storage', () => {
  it('getAiSettings with throwing storage returns defaults without throwing', () =>
    assert.deepEqual(getAiSettings(throwingStorage), { apiKey: '', model: DEFAULT_MODEL }));

  it('saveAiSettings with invalid model writes nothing', () => {
    const storage = fakeStorage();
    const result = saveAiSettings('sk-test', 'openai/gpt-4o', storage);
    assert.equal(result.ok, false);
    assert.equal(storage.map.size, 0);
  });

  it('saveAiSettings with valid input stores under the exact keys', () => {
    const storage = fakeStorage();
    const result = saveAiSettings('sk-test', 'meta/muse-ember-1.1:free', storage);
    assert.equal(result.ok, true);
    assert.equal(storage.map.get('edm.openrouter.apiKey'), 'sk-test');
    assert.equal(storage.map.get('edm.openrouter.model'), 'meta/muse-ember-1.1:free');
    assert.deepEqual(getAiSettings(storage), { apiKey: 'sk-test', model: 'meta/muse-ember-1.1:free' });
  });

  it('saveAiSettings with throwing storage returns ok:false instead of throwing', () => {
    const result = saveAiSettings('sk-test', 'openrouter/free', throwingStorage);
    assert.equal(result.ok, false);
  });

  it('saveAiSettings returns ok:false (not fake success) when localStorage access itself throws', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() { throw new Error('denied'); },
    });
    try {
      assert.equal(saveAiSettings('sk-test', 'openrouter/free').ok, false);
      assert.deepEqual(getAiSettings(), { apiKey: '', model: DEFAULT_MODEL });
    } finally {
      delete (globalThis as Record<string, unknown>).localStorage;
    }
  });

  it('clearAiSettings removes both keys and never throws', () => {
    const storage = fakeStorage({ 'edm.openrouter.apiKey': 'sk', 'edm.openrouter.model': 'x:free' });
    clearAiSettings(storage);
    assert.equal(storage.map.size, 0);
    clearAiSettings(throwingStorage);
  });
});

describe('parseAiResponse', () => {
  const good = { advice: 'Boost the sub.', recommendedBpm: 140, keyElements: ['Kick'], presetNotes: 'notes' };

  it('parses plain JSON', () => {
    const result = parseAiResponse(JSON.stringify(good), FALLBACK);
    assert.equal(result.advice, 'Boost the sub.');
    assert.equal(result.recommendedBpm, 140);
  });

  it('parses ```json-fenced JSON', () => {
    const result = parseAiResponse('```json\n' + JSON.stringify(good) + '\n```', FALLBACK);
    assert.equal(result.advice, 'Boost the sub.');
  });

  it('coerces string recommendedBpm to number', () => {
    const result = parseAiResponse(JSON.stringify({ ...good, recommendedBpm: '140' }), FALLBACK);
    assert.equal(result.recommendedBpm, 140);
  });

  it('fills missing keyElements from the fallback', () => {
    const { keyElements: _omit, ...noElements } = good;
    const result = parseAiResponse(JSON.stringify(noElements), FALLBACK);
    assert.deepEqual(result.keyElements, FALLBACK.keyElements);
  });

  it('garbage text returns the fallback object', () => {
    assert.deepEqual(parseAiResponse('not json at all', FALLBACK), FALLBACK);
  });
});

describe('fetchAiAdvice', () => {
  const req = { genre: 'House' as const, bpm: 126, duration: 200, userCustomPrompt: 'punchy please' };

  it('no saved key → fallback, zero fetch calls', async () => {
    const { impl, calls } = fakeFetch(async () => { throw new Error('must not be called'); });
    const result = await fetchAiAdvice(req, FALLBACK, { fetchImpl: impl, storage: fakeStorage() });
    assert.deepEqual(result, FALLBACK);
    assert.equal(calls.length, 0);
  });

  it('invalid stored model → fallback, zero fetch calls', async () => {
    const { impl, calls } = fakeFetch(async () => { throw new Error('must not be called'); });
    const storage = fakeStorage({ 'edm.openrouter.apiKey': 'sk-test', 'edm.openrouter.model': 'openai/gpt-4o' });
    const result = await fetchAiAdvice(req, FALLBACK, { fetchImpl: impl, storage });
    assert.deepEqual(result, FALLBACK);
    assert.equal(calls.length, 0);
  });

  it('happy path → parsed advice with serving model, correct request, no file name', async () => {
    const content = JSON.stringify({ advice: 'Live advice.', recommendedBpm: 126, keyElements: ['Sub'], presetNotes: 'go hard' });
    const { impl, calls } = fakeFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ model: 'meta/muse-ember-1.1:free', choices: [{ message: { content } }] }),
    }));
    const storage = fakeStorage({ 'edm.openrouter.apiKey': 'sk-test' });
    const result = await fetchAiAdvice(req, FALLBACK, { fetchImpl: impl, storage });
    assert.equal(result.advice, 'Live advice.');
    assert.equal(result.model, 'meta/muse-ember-1.1:free');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://openrouter.ai/api/v1/chat/completions');
    const headers = calls[0].init.headers as Record<string, string>;
    assert.equal(headers['Authorization'], 'Bearer sk-test');
    assert.equal(headers['X-Title'], 'EDM Remix Studio');
    const body = JSON.parse(String(calls[0].init.body));
    assert.equal(body.model, 'openrouter/free');
    assert.ok(!String(calls[0].init.body).includes('.mp3'));
  });

  it('HTTP 429 → fallback', async () => {
    const { impl } = fakeFetch(async () => ({ ok: false, status: 429, json: async () => ({}) }));
    const storage = fakeStorage({ 'edm.openrouter.apiKey': 'sk-test' });
    const result = await fetchAiAdvice(req, FALLBACK, { fetchImpl: impl, storage });
    assert.deepEqual(result, FALLBACK);
  });

  it('fetch rejects → fallback (never rejects)', async () => {
    const { impl } = fakeFetch(async () => { throw new Error('network down'); });
    const storage = fakeStorage({ 'edm.openrouter.apiKey': 'sk-test' });
    const result = await fetchAiAdvice(req, FALLBACK, { fetchImpl: impl, storage });
    assert.deepEqual(result, FALLBACK);
  });
});
