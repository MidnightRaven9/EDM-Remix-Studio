# EDM Remix Studio — OpenRouter BYOK AI Producer Design

Date: 2026-12-10
Status: Implemented 2026-12-10 (commits after 65e9984 on main)
Amends: `docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md`
(§1, §2, §3 goals/anti-goals, §4, §6.5, §6.6 — exact edits in §7 below)
Owner decisions: Flutter + Rust Android path stands (rejected Capacitor shortcut,
2026-12-10). AI provider is OpenRouter free models via bring-your-own-key,
chosen by owner 2026-12-10 over the server-side-key design in spec §6.5.

## 1. Intent and why

The AI Producer panel (`src/components/AiProducerPanel.tsx`) currently calls
`POST /api/ai-producer` (`src/App.tsx:265`), where `server.ts:34-93` calls
Google Gemini server-side with `GEMINI_API_KEY`, falling back to built-in
advice when no key is set. The owner wants free AI models (OpenRouter) instead
of Gemini, and chose BYOK: each user installs with their own free OpenRouter
key and the app calls OpenRouter directly. No backend hosts a shared key, and
the future Flutter app follows the same pattern instead of calling a deployed
endpoint.

## 2. Goals, non-goals, anti-goals

### Goals

1. AI Producer advice comes from a free OpenRouter model when the user has
   saved their own OpenRouter API key; otherwise the existing built-in
   fallback advice shows (remix core never blocked, as today).
2. Default model is OpenRouter's `openrouter/free` auto-router (resilient to
   the free roster changing — models are added/pulled monthly). The model id
   is a settings field the user can pin to any specific `:free` model.
3. Same request/response contract as today (`advice`, `recommendedBpm`,
   `keyElements`, `presetNotes`), plus the actual serving model id returned
   for the panel badge.
4. Spec §11 D2 payload minimization applied during the swap: genre, BPM,
   duration, user prompt only — **never the file name** (current code sends
   `meta.name`, `App.tsx:270`; drop it).
5. The Flutter spec is amended so the recorded architecture matches this
   decision (§7), keeping one source of truth.
6. Live OpenRouter calls fire only from the explicit Ask AI action.
   Track upload and genre changes clear any previous analysis and make no
   network call — free-quota protection and explicit consent per call
   (owner decision 2026-12-10, builder-check Q1).

### Non-goals

- No Flutter/Android code this session (Phase 0 Rust spike plan stands).
- No serverless/self-hosted AI endpoint, no shared/provider key shipped in
  any build, no account system, no key validation service.
- No changes to the remix audio engine, presets, or export behavior.
- No model-picker catalog fetched from OpenRouter (a free-text model field
  is enough for v1).

### Anti-goals (updated)

- Shipping any app-owned API key in web or Android builds (still forbidden;
  only the *user's own* key, entered by them, is used).
- Uploading user audio anywhere (unchanged headline privacy claim).
- Silently calling a paid model: requests only use the configured model,
  defaulting to the free router; no implicit fallback to paid ids.

## 3. Constraints

- **Free tier reality (checked 2026-12-09/10):** free models end in `:free`
  plus the `openrouter/free` router; roster churns monthly (≈12–17 models).
  Limits ≈20 req/min and 50 req/day on a fresh free account, 1,000/day after
  ≥$10 of credits ever bought. Rate-limit/network failures must degrade to
  the built-in fallback, never error the remix flow.
- **Key storage:** on web the user's key lives in browser `localStorage`.
  That is XSS-exposed by nature; acceptable here because it is the user's
  own free key on their own device, and the owner accepted the trade-off
  over spec §6.5/anti-goal (recorded in §7). The key is sent only to
  `https://openrouter.ai/api/v1/chat/completions`.
- **No test suite exists** (`lint` = `tsc --noEmit`). Verification is build +
  typecheck + manual smoke with a real free key (owner's) and without one.
- Web build environment on this device has no Bun; existing npm/`node`
  invocation workarounds from the 2026-12-10 build session still apply.
- CORS: OpenRouter's API accepts browser calls with a bearer key; no proxy
  needed. (If a future CSP blocks it, that is a deliberate config change,
  not a silent proxy fallback.)

## 4. Approaches considered

**A. Server-side OpenRouter key (spec §6.5 shape).** `server.ts` now, a
serverless function later, holds `OPENROUTER_API_KEY`; web calls
`/api/ai-producer`; Flutter later calls the deployed URL. Key never in any
client; one shared free quota. **Rejected by owner 2026-12-10** in favor of
B: owner wants no hosted backend dependency for the AI feature.

**B. Bring-your-own-key, direct client calls. CHOSEN.** Settings fields for
OpenRouter key + model stored on-device; frontend calls OpenRouter chat
completions directly; Gemini server route and dependency removed. Works
identically for web today and Flutter later (secure storage there); no
backend to host; per-user quota. Costs: key-in-browser storage (§3),
settings UX, spec anti-goal amended.

**C. Hybrid (web server-side, Flutter BYOK).** Dropped: pays both costs —
a hosted endpoint to maintain *and* per-client key UX — for no benefit once
the backend must exist anyway for updates.

## 5. Design decided

### 5.1 Settings and storage (web)

- In the expanded AI Producer panel: "OpenRouter API key" password input
  (masked, autocomplete off), "Model" text input prefilled
  `openrouter/free`, a one-line hint with a link to
  https://openrouter.ai/keys ("free key" wording), and Save/Clear actions.
- Persist in `localStorage`: `edm.openrouter.apiKey`, `edm.openrouter.model`.
  Clearing removes both and restores fallback behavior.
- A saved key is indicated without revealing it (e.g. "Key saved" state);
  the input placeholder shows masked state, never the stored value in DOM
  attributes beyond the password field itself.
- Model validation at save (owner decision 2026-12-10, builder-check Q2):
  the id is trimmed; empty reverts to `openrouter/free`; it must be exactly
  `openrouter/free` or end in `:free`, otherwise the save is rejected with
  an inline error and no request is ever sent with it. The service
  re-checks the same rule before every request (defense against hand-edited
  storage) and falls back without a network call if it fails.

### 5.2 Request path

- New frontend service module (builder's naming, e.g.
  `src/services/aiProducer.ts`) owns: reading settings, building the request,
  parsing the response, and returning either `AiAnalysis` (+ `model`) or the
  existing fallback object. `App.tsx` `fetchAiAnalysis` delegates to it; the
  `/api/ai-producer` fetch is deleted.
- `POST https://openrouter.ai/api/v1/chat/completions` with
  `Authorization: Bearer <key>`, `Content-Type: application/json`, and
  `X-Title: EDM Remix Studio`.
- Body: configured `model`; messages = system prompt + user prompt carrying
  today's prompt content (from `server.ts:51-60`, minus file name per D2 —
  genre, detected BPM, duration, user custom direction; demand the same
  four JSON keys). No file name, no audio, no metadata beyond that.
- Response handling is defensive (today's server-side parse logic moves
  client-side): read `choices[0].message.content`, strip markdown code
  fences if present, `JSON.parse`; on any shape failure use fallback advice
  (today's frontend fallback at `App.tsx:282-287` remains the floor).
  Attach the response's `model` id to the returned analysis.
- Triggering (owner decision 2026-12-10): only the Ask AI button calls this
  service. The automatic call sites on track load (`App.tsx:142`) and genre
  change (`App.tsx:234`) are removed; both events instead clear the current
  analysis so stale advice is never presented as current.
- `response_format` is not requested (builder call settled here): demanding
  structured output narrows which free models the router may pick; the
  prompt demands JSON and the defensive parse above handles the rest.
- `AiAnalysis` (`src/types.ts`) gains optional `model?: string`; no other
  contract change.

### 5.3 Fallback and errors

- No key saved, invalid key (401), rate limited (429), network failure, or
  unparsable reply → built-in fallback advice, and the panel shows a small
  hint when no key is saved ("Add your free OpenRouter key to enable live
  AI advice"). Remix generation/export are never affected.
- The hardcoded "Gemini 3.6 Flash" badge (`AiProducerPanel.tsx:47`) is
  replaced: show the serving model short name when `analysis.model` exists,
  otherwise the fallback label "Built-in advice".

### 5.4 Server and dependency removal

- `server.ts`: delete the Gemini client, `/api/ai-producer` route, and
  dotenv loading; keep `GET /api/health`, Vite dev middleware, and static
  production serving exactly as-is.
- `package.json`: remove `@google/genai` (and `dotenv` if then unused).
  `.env.example` rewritten: no server key required; document the optional
  in-app BYOK instead. README "Env Setup" corrected (it currently instructs
  a bogus `VITE_GEMINI_API_KEY`).
- Nothing else in `server.ts` behavior changes; `npm run build` still
  bundles `dist/server.cjs` via esbuild.

### 5.5 Future Flutter (recorded decision, not built now)

- Same BYOK pattern: key + model in secure storage (`flutter_secure_storage`
  or platform equivalent), direct OpenRouter calls from Dart, identical
  prompt/JSON contract and fallback. No `--dart-define` endpoint URL, no
  serverless backend. Play Data-safety / AI-content declarations from spec
  §4/§6.7 still apply at launch.

## 6. Left to the builder

- Module/file naming and where settings state lives (panel-local state fed
  from the service is fine).
- Temperature and `max_tokens`: omit both (model defaults; replies are short
  JSON). `HTTP-Referer` header: omit; send only `X-Title` (§5.2).
- Exact hint/error copy and badge short-name formatting.
- Whether/how to unit-test the parse/fallback logic (no runner today;
  extracting a pure parse function and testing it ad hoc is acceptable —
  do not add a test framework in this change without owner say-so).

## 7. Amendments to the Flutter/Rust spec (same change set)

Edit `docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md`:

1. §1: last AI sentence — Gemini/serverless replaced by OpenRouter BYOK.
2. §2: Gemini references (`.env` note, `server.ts` route description, AI
   Producer bullet) updated to the post-swap state.
3. §3 goal 5 rewritten: OpenRouter BYOK, key user-owned on-device, same
   schema, graceful fallback. Anti-goal 1 amended per §2 above.
4. §4: "Gemini key/quota ready" builder-check input replaced with BYOK note.
5. §6.5 replaced wholesale by §5 of this document (title, storage, Flutter).
6. §6.6: env-docs bullet updated (no server key; in-app BYOK documented).
7. §11: add decision D11 recording the owner override of the §6.5
   server-side-key decision (date, reason: no hosted backend for AI).
8. Repository layout §6.1: `serverless/` line removed or marked dropped.

## 8. Acceptance criteria

1. With no key saved: panel shows fallback advice, hints to add a free key,
   and makes zero network calls to OpenRouter.
2. With a valid free key saved: Ask AI returns model-generated advice in
   today's four-field shape; badge shows the serving model; file name is
   absent from the request payload.
3. With an invalid key or simulated 429: fallback advice + no crash; remix
   preview/export unaffected with and without a key.
4. `vite build`, esbuild server bundle, and `tsc --noEmit` all pass; served
   web app loads and `/api/health` still responds; no Gemini code, env var,
   or dependency remains (`grep -ri gemini src server.ts package.json`
   clean except historical spec text being amended).
5. Spec amendments in §7 applied; this document's status flipped to
   approved/implemented with the implementation commit reference.
6. Uploading a track or changing genre makes zero OpenRouter calls and
   clears any previous analysis; only the Ask AI button triggers a call.
7. Saving a non-free model id (not `openrouter/free`, not ending `:free`)
   is rejected with an inline error and sends no request; `openrouter/free`
   and `:free` ids save and call normally.
