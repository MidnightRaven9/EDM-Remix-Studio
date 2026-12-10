# EDM Remix Studio — Repository Presentation Cleanup (short design)

Date: 2026-12-10
Status: Approved by owner 2026-12-10

## Intent and why

The repo's public face still looks like an unedited AI Studio export:
keyword-stuffed GitHub description, empty topics, emoji-heavy README
with a wrong-org clone URL, a dead ai.studio "live demo" link, stale
screenshots, MIT license and issue templates naming "MidnightMarie9"
( ≠ account MidnightRaven9), `package.json` still named
`react-example`, and "24-bit" export claims while the WAV encoder
writes 16-bit (`src/utils/wavEncoder.ts:8`). Owner wants it to read
like a professional, human-maintained project.

## Goals

1. README rewritten in a plain developer voice: accurate features,
   working quick-start (port 3000), Android APK download + build
   requirements, BYOK AI explanation, honest limitations.
2. Fresh screenshots captured from the current build (phone width):
   studio/upload, remixed player (demo track), AI panel + settings,
   export modal.
3. GitHub About fixed via `gh`: accurate description + real topics;
   homepage left blank (no public deploy exists).
4. Issue templates modernized to YAML forms with correct assignee
   and plain language; CodeQL workflow boilerplate trimmed.
5. Identity fixes: LICENSE copyright holder → MidnightRaven9;
   `package.json` name `edm-remix-studio`, version `1.0.0`, license MIT.
6. UI honesty: ExportModal "24-Bit" labels corrected to 16-Bit so the
   app matches the docs and the encoder.

## Non-goals

- No feature changes, redesigns, or new pages; no hosted deploy
  (homepage stays blank rather than linking ai.studio).
- No GitHub Release publishing yet (APK stays committed at
  `releases/` per prior explicit instruction).
- No social-preview image (not settable via API).

## Constraints

- Claims must be verifiable in code: 14 presets, MP3/WAV export
  (320 kbps MP3 per `ExportModal.tsx:42`; 16-bit WAV), 50 MB cap,
  BYOK OpenRouter (default `openrouter/free`), local-only processing.
- Screenshot tooling must not pollute shipped deps: headless Chromium
  via Termux `pkg` + `puppeteer-core` installed under `$TMPDIR`,
  never in repo `package.json`.
- Everything lands on `main` and pushes (owner pattern this session).

## Approaches considered

**A. Clean developer README (chosen).** Short, factual, runnable
commands, screenshots up front. Reads human because it is specific
and restrained. **B. Marketing product page.** Rejected: would keep
the superlative tone the owner wants gone. **C. Minimal patch of
current README.** Rejected: the wrong-org URL, dead demo link, and
false 24-bit claims are structural, not cosmetic.

## Decided parts

- Badges: static shields — React 19, TypeScript, Vite, Capacitor,
  Android, OpenRouter BYOK, MIT. No CI badge (no badge-worthy
  workflow), no vanity badges.
- Screenshots: `screenshots/studio.png`, `player.png`, `ai-panel.png`,
  `export.png` at 390px-wide viewport; old JPGs removed.
- Topics: edm, music-production, web-audio, react, typescript, vite,
  capacitor, android, openrouter, audio-editing.
- Issue forms: bug (platform web/APK, steps, expected/actual,
  file type, preset, console errors) and feature (problem, solution,
  how it would work, alternatives). Assignee MidnightRaven9.
- LICENSE stays MIT; only the copyright holder name changes.

## Left to the builder

- Exact screenshot flow/timing in the capture script; image cleanup
  if files are oversized.
- Whether the demo-track player shot waits for render completion or
  captures the processing state (prefer completed player).
- Final README section order within the decided structure.
