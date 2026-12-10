# OpenRouter BYOK Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Gemini server route with direct-from-app OpenRouter free-model calls using the user's own API key (BYOK), fired only from the Ask AI button, and amend the Flutter spec to match.

**Architecture:** A small frontend service (`src/services/aiProducer.ts`) owns settings storage (`localStorage`), free-model validation, the OpenRouter chat-completions request, defensive JSON parsing, and the existing fallback object, so `App.tsx` only delegates. `server.ts` loses the Gemini route entirely and keeps only health + static/dev serving. The panel gains key/model settings fields and a dynamic model badge.

**Tech Stack:** React 19 + TypeScript + Vite 6 (existing), OpenRouter API (`https://openrouter.ai/api/v1/chat/completions`, OpenAI-compatible), Node built-in test runner (`node:test`, no new framework).

**Spec:** `docs/superpowers/specs/2026-12-10-openrouter-byok-design.md` (approved 2026-12-10, commit `65e9984`). Parent spec amended by Task 5: `docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md`.

## Global Constraints

- Storage keys are exactly `edm.openrouter.apiKey` and `edm.openrouter.model`.
- Default model is exactly `openrouter/free`. A model id is valid iff, after trimming, it equals `openrouter/free` or ends with `:free` (case-sensitive). Empty after trim reverts to `openrouter/free`.
- Endpoint: `POST https://openrouter.ai/api/v1/chat/completions`, headers `Authorization: Bearer <key>`, `Content-Type: application/json`, `X-Title: EDM Remix Studio`. No `response_format`, no temperature, no `max_tokens`, no `HTTP-Referer`.
- Payload (spec §11 D2): genre, detected BPM, duration, user custom prompt only — never the file name, never audio.
- Live calls fire only from the Ask AI button. Track load and genre change clear current analysis (`setAiAnalysis(null)`) and make no network call.
- Any failure (no key, invalid model, 401, 429, network, unparsable reply) returns the caller's fallback `AiAnalysis`; `fetchAiAdvice` never rejects. Remix preview/export behavior is untouched.
- No new dependencies and no test framework: tests use `node:test` + `node:assert` against pure functions with injected storage/fetch. Do not add `@google/genai` replacements or an OpenRouter SDK.
- Response contract unchanged (`advice`, `recommendedBpm`, `keyElements`, `presetNotes`) plus optional `model` on `AiAnalysis`.
- On this Termux device, npm bin shebangs (`#!/usr/bin/env`) fail; use `node node_modules/<pkg>/bin/<bin>.js` forms (e.g. `node node_modules/vite/bin/vite.js build`, `node node_modules/typescript/bin/tsc --noEmit`, `node node_modules/esbuild/bin/esbuild ...`) and `node dist/server.cjs` to run. On any normal machine the `npm run ...` scripts are equivalent.

## Review Focus

Production inputs the tests must pin, most likely to bite first:

1. **Genre/track change with a key saved** — expect zero OpenRouter calls and prior advice cleared (free quota is ~50/day fresh accounts). Pinned in Task 2 verification.
2. **Model id typos** — `"meta-llama/llama-3.3-70b-instruct"` (missing `:free`), surrounding whitespace, empty string, wrong case (`OpenRouter/Free`) — expect block at save, re-check before request, trim-then-default only for empty. Pinned in Task 1 tests.
3. **Fenced/preambled JSON** — free reasoning models may wrap replies in ```` ```json ```` fences — expect stripped-and-parsed advice; unextractable text → full fallback, never a crash or blank panel. Pinned in Task 1 tests.
4. **Loose field types** — `recommendedBpm` as string `"140"`, missing `keyElements` — expect coerced BPM and fallback-filled fields. Pinned in Task 1 tests.
5. **Storage throws** (private browsing) — expect `getAiSettings` returns defaults and `saveAiSettings` returns `{ok:false}` instead of throwing; Ask AI then falls back. Pinned in Task 1 tests via injected throwing storage.

## File Structure

- Create: `src/services/aiProducer.ts` — settings storage, model validation, prompt build, request, parse, fallback orchestration. One responsibility: everything AI-producer-network/storage, nothing UI.
- Create: `src/services/aiProducer.test.ts` — `node:test` unit tests for the pure/injected parts (validation, storage, parse, request orchestration with fake fetch).
- Modify: `src/types.ts` — add `model?: string` to `AiAnalysis` (lines 120-125).
- Modify: `src/App.tsx` — `fetchAiAnalysis` (lines 260-291) delegates to the service; remove auto-calls at lines 142 and 234, replace with `setAiAnalysis(null)`.
- Modify: `src/components/AiProducerPanel.tsx` — settings fields (key/model/Save/Clear + link to https://openrouter.ai/keys), no-key hint, dynamic badge from `analysis.model`.
- Modify: `server.ts` — delete Gemini client, `/api/ai-producer` route, dotenv; keep `/api/health` and serving.
- Modify: `package.json` — remove `@google/genai` and `dotenv` (verify unused first).
- Modify: `.env.example`, `README.md` — remove server-key instructions; document in-app BYOK.
- Modify: `docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md` — amendments per design §7.
- Modify: `docs/superpowers/specs/2026-12-10-openrouter-byok-design.md` — status flip at the end (Task 6).

---

### Task 1: OpenRouter BYOK service module

**Files:**
- Create: `src/services/aiProducer.ts`
- Create: `src/services/aiProducer.test.ts`
- Modify: `src/types.ts:120-125`

**Interfaces:**
- Consumes: `AiAnalysis`, `GenreType` from `src/types.ts`.
- Produces (later tasks depend on these exact names/signatures):
  - `export interface AiSettings { apiKey: string; model: string }`
  - `export const DEFAULT_MODEL = 'openrouter/free'`
  - `export type AiStorage = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }`
  - `export function isFreeModelId(model: string): boolean` — trims; true iff `=== 'openrouter/free'` or `endsWith(':free')`.
  - `export function validateModelId(model: string): { ok: true; model: string } | { ok: false; error: string }` — empty-after-trim → `{ok:true, model:DEFAULT_MODEL}`; invalid → error string mentioning free models.
  - `export function getAiSettings(storage?: AiStorage): AiSettings` — never throws; missing/unreadable → `{apiKey:'', model:DEFAULT_MODEL}`.
  - `export function saveAiSettings(apiKey: string, model: string, storage?: AiStorage): { ok: true } | { ok: false; error: string }` — validates model first (no writes on failure); wraps storage writes in try/catch → `{ok:false,...}`.
  - `export function clearAiSettings(storage?: AiStorage): void` — removes both keys, never throws.
  - `export function parseAiResponse(content: string, fallback: AiAnalysis): AiAnalysis` — strips one leading/trailing ``` fence pair, `JSON.parse`, coerces `recommendedBpm` via `Number(...)` (fallback's on NaN), `keyElements` filtered to non-empty strings (fallback's if result empty), `advice`/`presetNotes` strings (fallback's if empty/missing); any throw → fallback. Does not set `model`.
  - `export function fetchAiAdvice(req: { genre: GenreType; bpm: number; duration: number; userCustomPrompt?: string }, fallback: AiAnalysis, deps?: { fetchImpl?: typeof fetch; storage?: AiStorage }): Promise<AiAnalysis>` — never rejects. No/blank key or invalid stored model → fallback with no fetch call. POSTs per Global Constraints with system+user messages (prompt content moved from `server.ts:51-60`, file name omitted; demand the four JSON keys). Non-2xx, network throw, or missing `choices[0].message.content` → fallback. On success returns parsed analysis plus `model` from the response JSON.

- [ ] **Step 1: Write the failing tests**

In `src/services/aiProducer.test.ts` using `node:test`/`node:assert/strict`, with a Map-backed fake `AiStorage` and a recording fake `fetchImpl`. Cover:
  - `isFreeModelId`: `'openrouter/free'` true; `'meta/muse-ember-1.1:free'` true; `'meta-llama/llama-3.3-70b-instruct'` false; `'OpenRouter/Free'` false; `' foo/bar:free '` true (trimmed).
  - `validateModelId`: `''`/`'   '` → `{ok:true, model:'openrouter/free'}`; `'openai/gpt-4o'` → `{ok:false}`.
  - `getAiSettings` with throwing storage → defaults, no throw. `saveAiSettings` invalid model → `{ok:false}` and storage untouched; valid → stored under exact keys `edm.openrouter.apiKey`/`edm.openrouter.model`.
  - `parseAiResponse`: plain JSON; ```json-fenced JSON; `recommendedBpm:"140"` → `140`; missing `keyElements` → fallback's; garbage text → fallback object.
  - `fetchAiAdvice`: no key → fallback and fake fetch not called; invalid stored model → fallback, not called; happy path → advice from fake response, `model` attached, request URL/headers/body contain no file name; HTTP 429 → fallback; fetch rejects → fallback.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test src/services/aiProducer.test.ts`
Expected: FAIL (module not found / exports undefined).

- [ ] **Step 3: Implement `src/services/aiProducer.ts` and the `types.ts` change**

Add `model?: string` to `AiAnalysis`. Implement the service to the Interfaces above. Default storage is `globalThis.localStorage` resolved inside try/catch at call time (not module load). Prompt text: reuse the wording of `server.ts:51-60` adjusted to the req fields (genre, BPM, duration rounded, custom prompt or `'Make it dancefloor ready'`), system message keeps the expert-producer framing and the four-key JSON demand.

- [ ] **Step 4: Run tests and typecheck**

Run: `node --test src/services/aiProducer.test.ts` then `node node_modules/typescript/bin/tsc --noEmit`
Expected: all tests PASS; tsc exit 0. (If `node --test` cannot load `.ts` on this Node, run `node --import tsx --test src/services/aiProducer.test.ts` and note which form worked in the commit body.)

- [ ] **Step 5: Commit**

```bash
git add src/services/aiProducer.ts src/services/aiProducer.test.ts src/types.ts
git commit -m "feat: add OpenRouter BYOK AI producer service"
```

### Task 2: App wiring — Ask-AI-only calls, clear on track/genre change

**Files:**
- Modify: `src/App.tsx` (lines 142, 233-235, 260-291)

**Interfaces:**
- Consumes: `fetchAiAdvice` from Task 1; existing fallback shape built inline as today (`App.tsx:282-287`, using `GENRE_PRESETS[genre].defaultBpm`).
- Produces: unchanged `fetchAiAnalysis(meta, genre, customPrompt)` signature used by the panel prop at line 702; no automatic calls remain.

- [ ] **Step 1: Replace the two automatic call sites with clearing**

Track-load handler: delete `fetchAiAnalysis(updatedMeta, selectedGenre);` (line 142), add `setAiAnalysis(null);`. Genre handler: delete the `if (trackMeta) { fetchAiAnalysis(trackMeta, genre); }` block (lines 233-235), add `setAiAnalysis(null);` (runs on every genre selection, track loaded or not).

- [ ] **Step 2: Delegate `fetchAiAnalysis` to the service**

Keep the current fallback object construction; replace the `fetch('/api/ai-producer', ...)` block (lines 264-291) with `setAiAnalysis(await fetchAiAdvice({ genre, bpm: meta.detectedBpm, duration: meta.duration, userCustomPrompt: customPrompt || undefined }, fallback))`. Keep `isAiLoading` set/reset in `finally`. File name is no longer sent anywhere.

- [ ] **Step 3: Verify**

Run: `node node_modules/typescript/bin/tsc --noEmit` (exit 0); `grep -n "api/ai-producer" -r src` (no matches); `node --test src/services/aiProducer.test.ts` (still PASS).
Expected: Review Focus #1 holds by construction — no fetch path exists outside `fetchAiAnalysis`, reachable only via the panel button (line 702).

- [ ] **Step 4: Commit**

```bash
git add src/App.tsx
git commit -m "feat: fire AI advice only from Ask AI, clear on track/genre change"
```

### Task 3: AI Producer panel settings UI and dynamic badge

**Files:**
- Modify: `src/components/AiProducerPanel.tsx`

**Interfaces:**
- Consumes: `getAiSettings`, `saveAiSettings`, `clearAiSettings`, `DEFAULT_MODEL` from Task 1; `analysis.model` optional.
- Produces: no new external API; panel props unchanged.

- [ ] **Step 1: Settings fields in the expanded panel**

Add local state initialized from `getAiSettings()` on mount: `apiKeyInput` (password input, `autoComplete="off"`, placeholder `"Key saved — leave blank to keep"` when a key exists, else `"Paste your free OpenRouter key"`), `modelInput` (text, placeholder `DEFAULT_MODEL`), `settingsError: string | null`, `hasKey: boolean`. Save button calls `saveAiSettings(apiKeyInput, modelInput)`; on `{ok:false}` show the returned error inline and write nothing; on ok show transient "Saved" state and set `hasKey`. Clear button calls `clearAiSettings()`, resets both inputs (`modelInput` to `DEFAULT_MODEL`) and `hasKey=false`. Hint line with anchor to `https://openrouter.ai/keys` (target `_blank`, `rel="noreferrer"`): "Free key — sent only to OpenRouter, stored on this device."
When saving with a blank key input while `hasKey` is true, keep the stored key (pass the stored key to `saveAiSettings`) so changing only the model does not wipe the key.

- [ ] **Step 2: Dynamic badge and no-key hint**

Replace the hardcoded `Gemini 3.6 Flash` badge (line 47): text is `analysis?.model` short form (strip a leading `~/` if present; show as-is otherwise) or `'Built-in advice'` when no analysis/model. Below the header, when `!hasKey`, show hint "Add your free OpenRouter key to enable live AI advice." (expanded or not is builder's choice; collapsed preview text at lines 28-30 unchanged).

- [ ] **Step 3: Verify**

Run: `node node_modules/typescript/bin/tsc --noEmit` (exit 0), `node node_modules/vite/bin/vite.js build` (exit 0), `grep -rn "Gemini" src` (no matches).
Expected: build succeeds; manual click-through is Task 6.

- [ ] **Step 4: Commit**

```bash
git add src/components/AiProducerPanel.tsx
git commit -m "feat: add OpenRouter key/model settings to AI producer panel"
```

### Task 4: Remove Gemini server route, dependency, and env instructions

**Files:**
- Modify: `server.ts`, `package.json`, `.env.example`, `README.md` (Env Setup, lines 34-42)

**Interfaces:**
- Consumes: nothing from Tasks 1-3 (web no longer calls the server for AI).
- Produces: `server.ts` still exports nothing new; `GET /api/health` and both serving modes unchanged; `npm run build` still emits `dist/server.cjs`.

- [ ] **Step 1: Confirm removals are safe**

Run: `grep -rn "dotenv\|@google/genai\|GEMINI" server.ts src package.json README.md .env.example`
Expected: hits only in `server.ts` (imports, client factory, route) and the docs named. No `src/` hits after Task 3.

- [ ] **Step 2: Edit `server.ts`**

Delete: `GoogleGenAI` import, `dotenv` import + `dotenv.config()`, `getGeminiClient`, and the whole `POST /api/ai-producer` handler (currently lines 34-93). Keep `express.json()` (harmless; or remove with the route — builder's choice, note it), `/api/health`, `startServer` unchanged.

- [ ] **Step 3: Edit `package.json`, `.env.example`, `README.md`**

Remove `@google/genai` and `dotenv` from dependencies (run `npm uninstall @google/genai dotenv` or edit + `npm install` to sync the lockfile). `.env.example`: replace the `GEMINI_API_KEY=` content with comments only — no server key required; AI uses the in-app OpenRouter BYOK key (link https://openrouter.ai/keys). README Env Setup: same correction, drop the `VITE_GEMINI_API_KEY` instruction and Bun-key wording.

- [ ] **Step 4: Verify**

Run: `grep -rin "gemini\|@google/genai\|dotenv" server.ts src package.json .env.example README.md` (no matches); `node node_modules/esbuild/bin/esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs` (exit 0); `node node_modules/vite/bin/vite.js build` (exit 0).
Expected: no Gemini/dotenv references remain in code or current docs.

- [ ] **Step 5: Commit**

```bash
git add server.ts package.json package-lock.json .env.example README.md
git commit -m "refactor: remove Gemini server route and dependency"
```

### Task 5: Amend the Flutter/Rust spec to record BYOK

**Files:**
- Modify: `docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md`

**Interfaces:**
- Consumes: design doc §7 amendment list (1-8).
- Produces: parent spec consistent with `2026-12-10-openrouter-byok-design.md`; no code.

- [ ] **Step 1: Apply the eight amendments from design §7**

§1 AI sentence → OpenRouter BYOK. §2 Gemini/env/route mentions → post-swap state. §3 goal 5 rewritten (BYOK, user-owned key, same schema, fallback); anti-goal 1 amended to forbid only app-owned keys in clients. §4 builder-check input `Gemini key/quota` → BYOK note (owner provides own free key at runtime; nothing to provision). §6.5 replaced by reference to the BYOK design's §5 (storage, direct calls, Flutter secure storage, no endpoint URL). §6.6 env bullet → no server key; in-app BYOK documented. §6.1 layout: `serverless/` line marked dropped. §11: add D4 — owner override of the server-side-key decision, 2026-12-10, reason: no hosted backend for AI; BYOK chosen over server-side.

- [ ] **Step 2: Verify**

Run: `grep -in "gemini\|serverless" docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md`
Expected: remaining hits only where history/override is intentional (§2 current-state rewrite may keep one past-tense mention at most; §11 D4 names the old decision). No normative "Gemini kept"/"serverless endpoint" instructions remain.

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md
git commit -m "docs: amend Flutter spec for OpenRouter BYOK"
```

### Task 6: Full verification and design-doc status flip

**Files:**
- Modify: `docs/superpowers/specs/2026-12-10-openrouter-byok-design.md` (status line only)

**Interfaces:**
- Consumes: Tasks 1-5 outputs.
- Produces: verified branch; completes design acceptance criteria 1-7 (criteria 1-3, 6-7 by tests/grep/construction as noted; live-key call is owner-manual).

- [ ] **Step 1: Automated checks**

Run: `node --test src/services/aiProducer.test.ts`; `node node_modules/typescript/bin/tsc --noEmit`; `node node_modules/vite/bin/vite.js build`; `node node_modules/esbuild/bin/esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs`
Expected: tests PASS, tsc exit 0, both builds exit 0 (chunk-size warning on the JS bundle is pre-existing and acceptable).

- [ ] **Step 2: Runtime smoke**

Run: `NODE_ENV=production node dist/server.cjs` in background; `curl -s localhost:3000/api/health`; `curl -s localhost:3000/ | grep -o '<title>[^<]*</title>'`; `curl -s -o /dev/null -w '%{http_code}' -X POST localhost:3000/api/ai-producer -H 'Content-Type: application/json' -d '{}'`
Expected: health `{"status":"ok",...}`; title `EDM Remix Studio`; POST returns 404 (route removed). Kill the server.

- [ ] **Step 3: Owner-manual checks to hand off (not automatable headless)**

Report these for the owner in the completion message: with no key saved, Ask AI shows fallback advice and the "add your key" hint with no OpenRouter network call; with a saved free key, Ask AI returns live advice and the badge shows the serving model; genre change clears prior advice.

- [ ] **Step 4: Flip design-doc status and commit**

Change status line to `Implemented 2026-12-10 (commits after 65e9984 on main)`.

```bash
git add docs/superpowers/specs/2026-12-10-openrouter-byok-design.md
git commit -m "docs: mark OpenRouter BYOK design implemented"
```
