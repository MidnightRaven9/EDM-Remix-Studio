# EDM Remix Studio — Web + Android (Flutter + Rust Core) Design

Date: 2026-12-10
Status: Revised 2026-12-10 after builder check; pending owner approval
Repo: https://github.com/MidnightRaven9/EDM-Remix-Studio (cloned 2026-12-10)

## 1. Intent and why

EDM Remix Studio lets a user load an audio file, pick one of 14 EDM
genre/artist presets (8 Billboard genres + 6 Artist DNA engines: Zedd,
Slushii, Alan Walker, Skrillex, Excision, Zomboy), tweak vocal/FX/layer
settings, preview the remix, and export a WAV/MP3 master.

Today it is a desktop-oriented web app only. The owner wants a **public
launch on web and Android**, is willing to spend **a few months**, and
chose native Android specifically for **performance / pro-audio feel** on
phones — not just Play Store presence. Android will be built with
**Flutter UI + a Rust DSP core (approach A+D, §5)**. The existing web app
stays on React + TypeScript/Web Audio; it gets responsive/PWA fixes, not a
rewrite. The live "AI Producer" panel uses OpenRouter free models via
bring-your-own-key: each user's own key is stored on-device and sent only
to OpenRouter — no app-owned key ships in any client and no backend hosts
AI calls (BYOK design:
`docs/superpowers/specs/2026-12-10-openrouter-byok-design.md`; §11 D11).

## 2. Current state (verified 2026-12-10)

- React 19 + Vite 6 + TypeScript + Tailwind 4, Bun 1.3.14
  (`package.json`). No tests; `lint` is `tsc --noEmit` only.
- `server.ts` — Express: serves Vite in dev / `dist` in prod, plus
  `GET /api/health` only. (The former Gemini `/api/ai-producer` route was
  removed 2026-12-10 when the AI panel moved to OpenRouter BYOK in the
  frontend — BYOK design.)
- Frontend is entirely client-side Web Audio:
  - `src/App.tsx` (721 lines) — playback via `AudioContext`
    (`App.tsx:108` resumes on gesture), state for genre/FX/vocals/layers.
  - `src/utils/audioEngine.ts` (1,874 lines) — the product. Renders with
    `OfflineAudioContext` at the **source buffer's sample rate and channel
    count** (`audioEngine.ts:529-537`). `GENRE_PRESETS` at line 18.
    Synthesis/DSP functions to port: `synthesizeEDMDrumTrack` (718),
    `triggerSynthKick/Snare/HiHat` (773/791/835), `synthesizeVinylNoise`
    (863), `synthesizeGenreBassline` (891), `synthesizeGenreSynthArp`
    (1098), `synthesizeVocalChopper` (1239), `makeDistortionCurve` (1288),
    `createImpulseResponse` (1300), `renderVocalMagicEngine` (1320),
    `synthesizeGenreAdLibs` (1610), `synthesizeSyntheticVocalLine` (1716),
    `estimateBpm` (1842).
  - `src/utils/wavEncoder.ts` — **16-bit** PCM WAV despite UI/README
    claiming 24-bit. `src/utils/mp3Encoder.ts` — lamejs 320 kbps, falls
    back to WAV on error.
  - `src/utils/synthGenerator.ts` — deterministic demo-track generator
    (useful as a golden-test fixture source).
  - Components: `AudioUploader` (drag-drop + file input, 50 MB cap,
    `AudioUploader.tsx:39`; formats MP3/WAV/OGG/M4A/FLAC/AIFF),
    `WaveformVisualizer`, `GenreSelector`, `VocalMagicStudio`,
    `AiRemixLayers`, `FxControls`, `AiProducerPanel`, `ExportModal`
    (downloads via `<a download>` blob URL, `ExportModal.tsx:46-53`).
- Types are shared contracts: `GenreInfo`, `FxSettings`,
  `VocalSettings`, `LayerState` in `src/types.ts`.
- AI Producer: frontend calls OpenRouter directly with the user's own key
  (`src/services/aiProducer.ts`), only from the explicit Ask AI button,
  with a built-in fallback advice object on any failure — the remix core
  works fully offline with no key.
- No PWA (no manifest/icons/service worker), `index.html:6` title is
  still "My Google AI Studio App", studio layout is a desktop 3-column
  grid (`App.tsx:670`). No Capacitor/React Native/Flutter code exists.

## 3. Goals, non-goals, anti-goals

### Goals (v1)

1. **Android app (Flutter + Rust core)** published to Google Play
   (production AAB), feature-parity with web for: load file → pick genre →
   tweak vocal/layers/FX → preview → export WAV/MP3.
2. **Web app** publicly hosted, responsive and touch-first on mobile
   browsers, installable as a PWA, same feature set as today.
3. **One preset source of truth**: the 14 presets and their settings
   schema shared by web (TS) and Android (Rust) so both start from
   identical defaults, with parity tests (§8). The Rust port is a
   **literal, function-by-function port** of the TS recipes, envelopes
   and chop timings (owner decision, §11), and the owner **listens to
   and approves every preset** before Phase 2 is signed off.
4. **Performance**: offline render in Rust targeted at clearly beating
   realtime on a low-end Android phone for a 3–4 minute stereo track
   (exact budget set from spike measurements, §7 Phase 0), with progress
   and cancel, never blocking the UI thread.
5. **AI Producer via OpenRouter BYOK**: the user's own free OpenRouter key
   stored on-device, direct calls to `openrouter/free` (or a pinned
   `:free` model), same advice schema, graceful fallback to built-in
   advice; no backend endpoint (BYOK design §5).
6. **Privacy**: user audio is processed **on-device only** on both
   platforms and is never uploaded. This is a headline store/web claim.
7. **MP3 export on Android is launch-blocking** (owner decision, §11):
   the spike must prove an MP3 encode route (quality/speed/licensing/
   sample-rate criteria assessed there); Android export formats/labels
   must not silently diverge from web's WAV/MP3 offering.

### Non-goals (v1)

- Flutter Web / replacing the React web app.
- iOS, accounts, cloud library, cross-device sync, sharing/social feed.
- Real ML stem separation or voice cloning. Today's "vocal rebuild" is
  chop/time/pitch/reverb processing of the original audio — store copy
  must not overclaim beyond that.
- Rewriting the web audio engine in Rust/WASM (future phase; the Rust
  core's API should not prevent it).
- Background rendering with the Android screen off/foreground service
  (see §11 decision D3 — v1 renders in foreground with progress/cancel).
- Low-latency realtime/instrument monitoring — this is offline render +
  buffer playback, not a live DAW surface.

### Anti-goals

- Shipping any app-owned API key in web or Android builds. (A user's
  *own* BYOK key, entered by them and stored on their device, is the
  sanctioned exception — §11 D11.)
- Uploading user audio to any server.
- Claiming 24-bit WAV export while writing 16-bit files (fix code to
  match the claim, or fix the claim — §11 D1).
- A pure-Dart DSP engine (chosen against the owner's performance goal).
- Two hand-maintained preset lists that silently drift.

## 4. Constraints

- Timeline: a few months, solo owner. Scope above is sized accordingly;
  phases in §7 are ordered so each phase is shippable/useful alone.
- Existing web behavior must not regress: same presets, same settings
  semantics, same export filenames/metadata editing.
- Android has **no `OfflineAudioContext` equivalent** — the Rust core is
  a from-scratch reimplementation of `audioEngine.ts` behavior, not a
  port of Web Audio nodes. Parity is "musically equivalent + within
  measured tolerance on test signals", not sample-identical to the TS
  engine (see §8).
- Formats: web keeps today's set subject to `decodeAudioData`. Android
  v1 decode via Android `MediaCodec`/`MediaExtractor`: MP3, WAV, AAC/M4A,
  OGG, FLAC where the device supports it; AIFF is **not** promised on
  Android v1 (Codec support is inconsistent) — error message must say so
  plainly instead of failing obscurely.
- File size cap: keep 50 MB v1 on both platforms; render output sample
  rate/channel count follow the source, as today (`audioEngine.ts:529`).
- Play Store: current target-API requirement at launch, signed AAB,
  privacy policy URL, Data-safety form, content rating. AI-produced text
  advice may require the AI-generated-content declaration — builder to
  confirm current policy at plan time.
- Builder-check inputs (2026-12-10): the owner has a low-end Android
  phone available as the Phase 0 test device (exact model/RAM/Android
  version/ABI recorded at spike kickoff in the spike report); Play
  Console (verified), GitHub/CI access and web domain/hosting are
  confirmed ready. No AI key provisioning is needed: AI is BYOK — each
  user supplies their own free OpenRouter key at runtime (§11 D11). Artist preset names (Zedd,
  Skrillex, Alan Walker, …) are **kept with owner-accepted
  trademark/impersonation risk** (§11); if Play flags them, the fallback
  is descriptive names in store copy first.
- Build environment for Android/Rust is not assumed on the owner's
  laptop: CI (GitHub Actions) builds the AAB; signing secrets live in CI
  secrets, never in the repo.

## 5. Approaches considered

**A+D — Flutter Android + Rust DSP core, React web kept. CHOSEN.**
Flutter owns Android UI, file picking, playback chrome, share/export
intents. A Rust crate (`edm_dsp`) owns all sample processing and synth
rendering behind a file-based FFI boundary (§6). Kotlin glue inside the
Flutter Android embedding decodes compressed audio to float PCM (temp
files, never bulk-copied through platform channels) and hands file paths
to Rust. Trade-off: steepest upfront work (rewriting 1,874 lines of DSP
in a new language), mitigated by a go/no-go spike (§7 Phase 0). Payoff:
fastest renders on low-end phones, and the same core can later compile
to WASM to retire the TS engine — one engine eventually.

**B+D — Flutter Android + Kotlin DSP core, React web kept.**
Same shape, engine in Kotlin over platform channels using MediaCodec.
Easier tooling, no Rust learning curve, everything inside the Android
embedding. Rejected: Kotlin sample loops (convolution reverb, long
renders) are typically slower than Rust, and the engine stays
Android-only forever — web parity remains two hand-kept implementations
permanently, which is exactly the long-term cost A avoids.

**C — Flutter Web + pure-Dart DSP everywhere.**
One Dart codebase, no native code. Rejected: contradicts the owner's
stated performance goal (Dart loops over ~9M stereo samples for reverb/
chops risk slow, hot renders on cheap phones), Flutter Web audio
decoding is awkward JS interop back to Web Audio anyway, and it discards
a working React app.

## 6. Architecture decided

### 6.1 Repository layout (same repo, additive)

Keep the web app at repo root (zero-churn for what works). Add:

- `rust/edm_dsp/` — DSP core crate (no Android/UI deps; pure `cargo test`
  on desktop CI).
- `mobile/` — Flutter app (`android/` embedding included). Rust accessed
  via FFI (`dart:ffi` + `flutter_rust_bridge` or hand C ABI — builder's
  call under §10 criteria).
- `shared/presets.json` — versioned preset schema (§6.2), generated from
  the TS `GENRE_PRESETS` once, then treated as the source of truth.
- `serverless/` — DROPPED 2026-12-10 (§11 D11): no serverless AI endpoint;
  AI is BYOK client-direct (§6.5).
- `docs/` — this spec, spike reports, store checklist.

Exact sub-layout/naming is builder's discretion (§10).

### 6.2 Shared preset schema

Single JSON schema (`schemaVersion: 1`) covering exactly today's
`GenreInfo` / `FxSettings` / `VocalSettings` / `LayerState`
(`src/types.ts:10-107`), including `vocalConfig` overrides and default
layers. Web imports it (TypeScript types generated or hand-mirrored);
Rust deserializes with serde; Flutter edits via generated/hand Dart
models. A schema bump requires updating all three + golden tests.
Preset *audio behavior* (drum patterns, synth recipes) lives in each
engine but is keyed by the same preset IDs.

### 6.3 Rust DSP core (`edm_dsp`)

Responsibilities — mirror of `audioEngine.ts` function inventory (§2):

- Original-audio chain: source gain rules (vocal-removal muting etc.),
  genre EQ biquad, drive waveshaper, beat sidechain gain automation,
  tempo/pitch (playback-rate equivalent) handling.
- Synth voices: kick/snare/hat, vinyl noise, genre basslines, synth
  arps/pads, ad-libs, synthetic vocal line.
- Vocal engine: chopper, stutter/pitched modes, impulse-response reverb
  (generated IR, as today), delay, speed/pitch/key fitting.
- Master: limiter/normalization to today's loudness behavior, mono/stereo
  and arbitrary source sample rates preserved.
- Encoders: WAV writer at **true 24-bit** (decided §11 D1; web encoder
  fixed to match) and MP3 encoding (**launch-blocking on Android**,
  §3 goal 7) — route decided in spike (candidates: Rust LAME binding vs.
  Android MediaCodec — note MediaCodec commonly encodes AAC, not MP3, so
  this needs proof, §7 Phase 0). Shipping Android with WAV/AAC/M4A
  instead of MP3 is not an accepted fallback.
- API shape: `render(input_pcm_file, params_json, output_file,
  progress_callback, cancel_flag) -> result`. File-based I/O keeps
  platform-channel payloads tiny and memory bounded. Progress reported
  as percent + stage strings matching today's `AudioProcessingStatus`
  (`types.ts:127-132`). Runs off the UI thread (Rust background thread;
  Flutter `Isolate` only for the FFI call marshaling).
- Waveform peaks for the visualizer computed during decode/render
  (min/max buckets), passed to UI as a small array.

### 6.4 Android shell (Kotlin inside Flutter embedding + Dart UI)

- Decode: `MediaExtractor` + `MediaCodec` → interleaved float32 PCM temp
  file + metadata (duration, sample rate, channels, peaks). Resampling
  to a canonical rate (e.g. 44.1 kHz) happens only if the spike shows
  arbitrary-rate rendering is a perf problem; default is preserve-rate
  parity with web.
- Playback: Media3/ExoPlayer on the rendered temp/output file (visualizer
  driven by seek position, not an `AnalyserNode` equivalent).
- Files: Storage Access Framework picker (no broad storage permission),
  export via share sheet + "save to" via SAF/`createDocument`; rendered
  files cached in app cache dir, user-visible copies only where the user
  puts them.
- BPM estimation (`estimateBpm`, `audioEngine.ts:1842`) reimplemented in
  Rust from decoded PCM; metadata title/artist/BPM editing identical to
  web (`App.tsx:548-632`).
- UI parity screens: genre-first load screen, player card, genre
  selector, Vocal Magic, layers, FX, AI Producer panel, export — as a
  single-column phone layout with ≥48dp touch targets, stacking in the
  same order as web's sections. Sliders are the primary control (no
  hover-dependent affordances).
- Preview workflow **mirrors web** (owner decision, §11): genre, vocal
  and layer changes trigger an automatic full-track re-render and
  playback restart (web `generateRemix`, `App.tsx:146-204,207-248`); FX
  changes apply via the same explicit Apply action as web. Debouncing/
  cancellation mechanics are the builder's (§10) and must not change
  this visible behavior.

### 6.5 OpenRouter BYOK AI calls (supersedes the serverless endpoint)

Full design: `docs/superpowers/specs/2026-12-10-openrouter-byok-design.md`
(approved 2026-12-10; web implemented the same day). Summary:

- Each user saves their own free OpenRouter API key + model id on-device
  (web: `localStorage`; Flutter: secure storage). No app-owned key exists
  anywhere; no backend hosts AI calls and no endpoint URL is configured
  in clients (no `--dart-define`).
- Clients call `POST https://openrouter.ai/api/v1/chat/completions`
  directly, default model `openrouter/free`; non-free model ids (not
  `:free`) are blocked. Calls fire only from the explicit Ask AI action;
  track/genre changes make no network call.
- Payload minimization — **decided (§11 D2)**: genre, BPM, duration and
  the user's custom prompt only — **never the file name** or audio.
- Same four-field advice JSON as the former endpoint, plus the serving
  model id; built-in fallback advice on any failure (no key, 401/429,
  network, unparsable reply). The remix core never depends on AI.
- Local dev needs no keys and no vendor CLI: the web service module is
  exercised against fake fetch in `src/services/aiProducer.test.ts`.

### 6.6 Web changes (keep React/TS engine)

- Responsive single-column stacking below `lg`, touch targets ≥44px,
  sliders operable by touch, file-picker tap path primary (drag-drop
  becomes progressive enhancement).
- PWA: manifest, icons (192/512 + maskable), theme-color, service-worker
  app-shell cache (audio buffers/renders never cached), corrected page
  title/meta description, `viewport-fit=cover` + safe-area padding.
- Export reliability: keep blob download; add an explicit fallback
  (open-in-new-tab link element) when the programmatic download doesn't
  take effect; fix WAV bit depth vs. claim (§11 D1).
- Env docs corrected: no server key exists; AI uses in-app OpenRouter
  BYOK, documented in README and `.env.example`.
- `AudioContext` decode in the uploader reuses one context (today it
  creates a new one per file, `AudioUploader.tsx:95`).

### 6.7 Play launch (Android)

CI builds release AAB (GitHub Actions, keystore + passwords from CI
secrets). Internal-testing track first, then production. Privacy policy
hosted as a static page (same deploy as web). Data-safety: audio never
leaves device; only AI-panel text metadata (genre/BPM/duration/prompt)
goes directly from the device to OpenRouter (user's own BYOK key) —
declare accordingly, do not claim "no data collected" if that metadata
counts.
Store copy must describe vocal rebuild as processing/chops, not stem
separation or voice cloning, and must not encourage infringing uploads
of copyrighted recordings (user-supplied files, processed locally).

## 7. Phases (each independently shippable/useful)

- **Phase 0 — Spike (go/no-go, throwaway label).** Test device: the
  owner's low-end phone (§4), specs recorded in the spike report.
  In Rust: render one
  preset (Zedd) end-to-end (kick/sub/supersaw/vocal chop path) from a
  30 s PCM fixture; measure wall time + peak memory vs. the TS engine on
  desktop, and via a minimal Flutter+FFI harness on that device. Also
  prove: Kotlin decode MP3→PCM temp file; MP3 encode route (launch-
  blocking criterion, §3 goal 7); cancel/progress through FFI. Exit
  criteria: pass/fail render-time and memory budgets for previewing and
  exporting a 3–4 minute track are **proposed numerically in the spike
  report** (builder's call, §10) and the **owner makes the Rust-vs-
  Kotlin (approach B) go/no-go decision** at the Phase 0 review against
  them. Spike code is kept only if it becomes the real core's
  skeleton — decided at the Phase 0 review, not by default.
- **Phase 1 — Shared schema + parity harness.** `presets.json` generated
  from `GENRE_PRESETS`; web switched to import it with zero behavior
  change; Rust DSP primitive tests (biquad, waveshaper, sidechain
  envelope, kick/snare synthesis) against TS-rendered references within
  tolerance; golden fixture = `synthGenerator` demo track.
- **Phase 2 — Full Rust core.** All 14 presets as a literal port,
  vocal engine, master
  chain, WAV/MP3 encode, progress/cancel. Golden-file checks per preset
  (short fixture, tolerance-based, plus loudness/BPM sanity checks).
  **Exit gate: the owner listens to and approves every preset** (§3
  goal 3); a rejected preset loops back as a port fix, not a redesign,
  unless the owner explicitly re-decides.
- **Phase 3 — Flutter Android app.** Screens per §6.4, decode/playback/
  export/share, AI panel via OpenRouter BYOK (§6.5), internal-testing
  track build via CI.
- **Phase 4 — Web PWA/responsive fixes** (§6.6). Independent of Phases
  0–3; can ship first.
- **Phase 5 — DROPPED (2026-12-10, §11 D11).** The serverless AI endpoint
  no longer exists; AI is BYOK client-direct (§6.5). No web-dev-proxy or
  Flutter base-URL swap for AI.
- **Phase 6 — Public launch.** Play production release, web deploy,
  privacy policy + listing live.

## 8. Testing and verification

- Today: no test suite exists. Add, per phase: Rust `cargo test`
  (unit + golden renders), Flutter widget tests for studio screens and
  analyze-clean, web `tsc` + a mobile-viewport smoke test.
- Golden parity is tolerance-based (RMS/correlation + peak/loudness
  within stated bounds), not byte equality — different engines, same
  musical result. Bounds chosen in Phase 1 from measured TS-vs-Rust
  primitive outputs.
- Format matrix test: MP3/WAV/M4A/OGG/FLAC (and AIFF-expected-failure on
  Android) decode on web Chrome/Android + Flutter/MediaCodec.
- Real-device gate before Play production: at least one low-end Android
  device (spike device) renders a ~4 min, 50 MB-max file within Phase 0
  budgets without OOM/ANR; low-memory kill behavior = clean error, not
  crash loop.
- AI panel: client contract tests (fallback shape on missing/invalid
  key, timeout, rate-limit) — web unit tests exist
  (`src/services/aiProducer.test.ts`); Flutter mirrors with its own.

## 9. Risks

- **Parity drift** between TS and Rust engines → mitigated by schema +
  golden tests + preset-ID-keyed behavior; residual risk accepted
  (two engines until a future WASM migration).
- **MP3 encode on Android has no MediaCodec encoder** on many devices →
  Phase 0 must prove a route (Rust LAME/Minimp3) to the §11 D7 bar
  (quality, speed, licensing, supported sample rates, implementation
  risk). There is no WAV/AAC-only launch fallback; if the spike fails
  this, the launch date moves or the format decision is re-opened
  explicitly — it must not silently ship divergent formats.
- **Low-end memory**: whole-track float PCM (4 min stereo 48 kHz ≈ 92 MB
  as f32, more with copies) → file-based/chunked processing in Rust;
  spike measures on the low-end device, not the owner's phone.
- **MediaCodec format quirks** (FLAC/AIFF/M4A variants) → explicit
  unsupported-format errors; matrix test §8.
- **BYOK key storage** (web `localStorage` is XSS-exposed; Flutter uses
  secure storage) → the user's own free key, sent only to OpenRouter;
  residual risk documented in the BYOK design §3.
- **Play policy churn** (target API, AI content declarations, Data
  safety) → internal track first; builder re-checks policy at plan time.
- **Rust learning curve** for a solo owner → Phase 0 spike is the
  commitment checkpoint; fallback to approach B stays open until then.

## 10. Left to the builder

Sensible calls a competent builder can settle without changing what
gets built (record each in the plan):

- Static web hosting vendor (free tier sufficient) for the web build and
  the hosted privacy policy (§6.7). (No serverless AI vendor or
  rate-limit store — no AI backend, §11 D11.)
- FFI mechanism (`flutter_rust_bridge` vs hand C ABI), Dart state
  management, navigation, codegen for the preset schema.
- `minSdkVersion` (proposal: 24 — covers the vast majority of devices;
  MediaCodec/ExoPlayer behavior to sanity-check in spike) and Flutter/
  Rust toolchain pinning; CI workflow shape.
- Exact repo sub-layout under §6.1, temp-file/cache eviction policy.
- MP3 encoder implementation, if Phase 0 proves the route.
- Numeric Phase 0 pass budgets (render time / memory for 3–4 min track),
  proposed in the spike report for the owner's go/no-go (§11 D10);
  recording the test device's exact specs at spike kickoff; preview
  debounce/cancellation mechanics behind the §6.4 behavior.
- Chart/visualizer library choices on Flutter; waveform peak bucket size.

## 11. Owner decisions — resolved 2026-12-10 (builder check)

- **D1 — WAV bit depth: true 24-bit.** Rust writes 24-bit and the web
  encoder is fixed to 24-bit, matching UI/README claims. (File sizes
  grow ~50% over 16-bit; parity fixtures use 24-bit.)
- **D2 — Filename to AI: never sent.** AI payload is genre, BPM,
  duration and the user's custom prompt only.
- **D3 — Background rendering: foreground-only in v1** (progress +
  cancel, screen-on). Foreground-service rendering is a v2 candidate
  after internal-track feedback.
- **D4 — Declarations: honest posture.** Declare AI-generated text
  advice and metadata sharing in Play Data-safety / AI-content forms;
  hosted privacy policy states them plainly.
- **D5 — Parity fidelity:** literal function-by-function TS→Rust port;
  owner's listening approval required for each of the 14 presets at the
  Phase 2 gate. Stochastic elements (noise, generated IR) are compared
  by tolerance metrics + listening, not sample equality.
- **D6 — Android preview:** mirrors web auto-render on genre/vocal/
  layer change with playback restart; FX via explicit Apply (§6.4).
- **D7 — MP3 on Android: launch-blocking.** No WAV/AAC-only Android
  launch; spike must prove the encode route.
- **D8 — Artist names:** kept everywhere (web + app + store copy) with
  trademark/impersonation risk explicitly accepted by the owner;
  descriptive store copy is the fallback if Play objects.
- **D9 — Accounts:** Play Console (verified), GitHub/CI access, signing
  custody and web domain/hosting confirmed ready by the owner; no
  account-creation lead time in the schedule. (AI keys are BYOK —
  nothing to provision, §11 D11.)
- **D10 — Phase 0 device & decision:** owner's low-end phone is the
  spike device (specs recorded in spike report); numeric pass budgets
  proposed in the spike report; owner makes the go/no-go call.
- **D11 — AI provider: OpenRouter BYOK (owner override, 2026-12-10).**
  Supersedes the former §6.5 server-side-key/Gemini-endpoint decision:
  no hosted AI backend; each user's own free OpenRouter key stored
  on-device; direct calls only, Ask-AI-triggered. Reason: owner wants
  no backend dependency for AI. Full design:
  `docs/superpowers/specs/2026-12-10-openrouter-byok-design.md`.

## 12. Success looks like

- A stranger finds the web link, remixes a track on their phone browser,
  installs the PWA or the Play Store app, and exports a master — with
  audio never leaving their device.
- Same preset, same settings, recognizably same remix on web and
  Android; renders on a cheap phone finish faster than the TS engine
  does on desktop for the same track (Phase 0 budget).
- No app-owned key appears in any client artifact; AI panel degrades to
  built-in advice when offline or keyless, exactly as on web today.
