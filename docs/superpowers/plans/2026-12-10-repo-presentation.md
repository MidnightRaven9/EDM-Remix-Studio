# Repo Presentation Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the AI-Studio-export presentation (README, badges, screenshots, GitHub About, issue templates, LICENSE/package identity) with an accurate, professional, human-maintained surface, committed and pushed to `main`.

**Architecture:** Docs/assets only, plus two-string UI honesty fixes. README rewritten from verified code facts; screenshots recaptured from the current build with headless Chromium driven by `puppeteer-core` installed under `$TMPDIR` (never a repo dependency); GitHub About set via `gh repo edit`. The APK is rebuilt once after the label fix so shipped UI matches docs.

**Tech Stack:** Markdown, YAML issue forms, shields.io badges, Termux `chromium` pkg + `puppeteer-core` (throwaway tooling), `gh` CLI.

**Spec:** `docs/superpowers/specs/2026-12-10-repo-presentation-design.md` (approved 2026-12-10, commit `67e0b59`).

## Global Constraints

- README factual claims only, verified in code: 14 presets; formats MP3/WAV/OGG/M4A/FLAC/AIFF (50 MB cap); MP3 export 320 kbps (`ExportModal.tsx:42`); WAV is **16-bit** PCM (`wavEncoder.ts:8`); processing is local/on-device, only genre/BPM/duration/prompt leave the device for the BYOK OpenRouter call; dev server port **3000** (`server.ts` PORT); clone URL `https://github.com/MidnightRaven9/EDM-Remix-Studio.git`.
- No emoji-led headers/marketing superlatives in README or issue forms; no ai.studio links anywhere in tracked presentation files.
- No absolute device paths in README (`/data/user/0/...` must not appear); use `$HOME`/`$PREFIX` generics.
- Copyright holder everywhere is `MidnightRaven9`; `MidnightMarie9` must not remain in tracked presentation files (`README.md`, `LICENSE`, `.github/`, `package.json`) — historical mentions inside `docs/superpowers/specs|plans` are out of scope.
- Screenshot tooling lives under `$TMPDIR/shot-tool`; repo `package.json` gains NO screenshot dependencies.
- LICENSE remains MIT text; only the copyright line changes.
- Homepage stays blank (no public deploy); APK stays at `releases/` (no GitHub Release created).

## Review Focus

1. **README quick-start wrong** (port, clone URL, commands) — a reader following it fails immediately. Pinned in Task 1 verify (greps for `3000`, correct org URL, no ai.studio).
2. **Screenshots capture loading/broken states** — pinned in Task 3 verify by viewing captures before commit.
3. **Personal paths/secrets leak into README** — pinned in Task 1 verify (`grep "/data/user" README.md` clean; keystore only ever referenced as `$HOME/...`).
4. **Invalid issue-form YAML silently ignored by GitHub** — pinned in Task 4 verify (parse both YAML files).
5. **ExportModal label edits break the build/APK sync** — pinned in Task 2 verify (tsc + tests + rebuilt APK verified with apksigner).

## File Structure

- Rewrite: `README.md` — developer-voice docs + badges + screenshot refs.
- Modify: `LICENSE` — copyright holder line.
- Modify: `package.json` (+ `package-lock.json` sync) — name/version/license.
- Modify: `src/components/ExportModal.tsx` — "24-Bit" → "16-Bit" labels.
- Rebuild artifact: `releases/EDM-Remix-Studio-release.apk` (+ `/sdcard/Download/` copy).
- Replace: `screenshots/{main,waveform,export}.jpg` → `screenshots/{studio,player,ai-panel,export}.png`.
- Create: `.github/ISSUE_TEMPLATE/bug_report.yml`, `feature_request.yml`; delete `.md` versions.
- Modify: `.github/workflows/codeql.yml` — trim boilerplate comments only.
- External: `gh repo edit` description + topics on MidnightRaven9/EDM-Remix-Studio.

---

### Task 1: README rewrite, LICENSE, package identity

**Files:**
- Rewrite: `README.md`
- Modify: `LICENSE:3`
- Modify: `package.json` (name, version, license) + `package-lock.json` (sync)

**Interfaces:**
- Consumes: verified facts in Global Constraints; screenshot filenames decided here (`studio.png`, `player.png`, `ai-panel.png`, `export.png`) produced by Task 3.
- Produces: README structure Tasks 3-4 do not alter (except screenshot files landing).

- [ ] **Step 1: Rewrite `README.md`**

Structure, plain developer voice, no emoji headings:
1. Title `# EDM Remix Studio` + one-sentence description (browser/Android audio remixer; local processing; BYOK AI advice).
2. Badges row (shields.io): React 19, TypeScript, Vite, Capacitor, Android, OpenRouter BYOK, MIT — e.g. `https://img.shields.io/badge/React-19-blue`, `.../TypeScript-5-3178C6`, `.../Vite-6-646CFF`, `.../Capacitor-9-119EEA`, `.../Android-APK-3DDC84`, `.../OpenRouter-BYOK-orange`, `.../License-MIT-green`.
3. Screenshot hero: `![Studio](screenshots/studio.png)` followed by a compact gallery table/link row for the other three.
4. Features (accurate list: 14 presets w/ names, vocal tools, speed/pitch, layers/FX, waveform, export WAV 16-bit/MP3 320 kbps, metadata editing, demo track, Android APK).
5. Quick start: clone (correct org), `bun install` / `npm install`, `bun run dev` (→ http://localhost:3000), `build`/`start` behaviors, `lint` = `tsc --noEmit`, tests note (`node --test src/services/aiProducer.test.ts`).
6. Android: download link to `releases/EDM-Remix-Studio-release.apk` + the existing "Building the Android APK" requirements summary (JDK 21, android-37, build order) — keep concise, details already in repo from prior commit; do not duplicate the whole section if already present and accurate, just ensure consistency.
7. AI Producer (BYOK): how to get a free OpenRouter key, default `openrouter/free`, free-only model guard, what payload leaves the device, fallback behavior.
8. Project layout: short tree (src/, android/, releases/, docs/).
9. Limitations: WAV is 16-bit; artist names are style presets; WebView export on the APK (verify on device); no accounts/cloud.
10. License: MIT, © 2026 MidnightRaven9.

- [ ] **Step 2: LICENSE + package.json identity**

`LICENSE:3` → `Copyright (c) 2026 MidnightRaven9`. `package.json`: `"name": "edm-remix-studio"`, `"version": "1.0.0"`, add `"license": "MIT"`. Sync lockfile: `npm install --package-lock-only --no-audit --no-fund`.

- [ ] **Step 3: Verify**

Run: `grep -n "3000\|MidnightRaven9/EDM-Remix-Studio" README.md | head -4`; `grep -rin "MidnightMarie9\|ai.studio\|/data/user" README.md LICENSE package.json || echo CLEAN`; `node node_modules/typescript/bin/tsc --noEmit && echo TSC_OK`
Expected: correct port/org present; CLEAN; tsc ok.

- [ ] **Step 4: Commit**

```bash
git add README.md LICENSE package.json package-lock.json
git commit -m "docs: rewrite README, fix license holder and package identity"
```

### Task 2: ExportModal 16-bit honesty + APK rebuild

**Files:**
- Modify: `src/components/ExportModal.tsx` (all user-facing "24-Bit"/"24 bit" strings)
- Rebuild: `releases/EDM-Remix-Studio-release.apk` (+ `/sdcard/Download/` copy)

**Interfaces:**
- Consumes: `wavEncoder.ts` 16-bit truth; Task 4-of-APK-plan build sequence (vite → cap sync → gradle with JDK 21).
- Produces: web + APK UI both say 16-Bit; refreshed APK committed in this task.

- [ ] **Step 1: Find and fix every 24-bit claim in `src/`**

Run: `grep -rin "24-bit\|24 bit\|24-Bit" src`
Expected before: ExportModal lines ~86, ~181 (adjust for any others found). Replace each user-facing string with the 16-bit equivalent (e.g. `16-Bit PCM (Lossless)`, `16-Bit WAV (Uncompressed)`). Code comments may be fixed too if they assert 24-bit; behavior unchanged.

- [ ] **Step 2: Verify web**

Run: `grep -rin "24-bit\|24 bit" src || echo CLEAN`; `node node_modules/typescript/bin/tsc --noEmit && echo TSC_OK`; `node --test src/services/aiProducer.test.ts 2>&1 | grep -E "^ℹ (pass|fail)"`
Expected: CLEAN; TSC_OK; 24 pass.

- [ ] **Step 3: Rebuild web + APK and deliver copies**

Run: `node node_modules/vite/bin/vite.js build` → `ANDROID_HOME=$HOME/android-sdk node node_modules/@capacitor/cli/bin/capacitor sync android` → `cd android && JAVA_HOME=$PREFIX/lib/jvm/java-21-openjdk ANDROID_HOME=$HOME/android-sdk bash gradlew assembleRelease` → `bash $HOME/android-sdk/build-tools/36.0.0/apksigner verify --print-certs android/app/build/outputs/apk/release/app-release.apk | head -1` → copy to `releases/EDM-Remix-Studio-release.apk` and `/sdcard/Download/`, `md5sum` both.
Expected: BUILD SUCCESSFUL; apksigner prints the EDM Remix Studio cert; md5s equal.

- [ ] **Step 4: Commit**

```bash
git add src/components/ExportModal.tsx releases/EDM-Remix-Studio-release.apk
git commit -m "fix: correct WAV label to 16-bit, rebuild release APK"
```

### Task 3: Fresh screenshots via headless Chromium

**Files:**
- Create: `screenshots/studio.png`, `player.png`, `ai-panel.png`, `export.png`
- Delete: `screenshots/main.jpg`, `waveform.jpg`, `export.jpg`
- Tooling (outside repo): `$TMPDIR/shot-tool/` (`puppeteer-core` + capture script)

**Interfaces:**
- Consumes: running web app (Task 2 build) on localhost; element ids from current code (`#load-demo-btn`, `#ai-producer-assistant-section`, `#audio-upload-dropzone`).
- Produces: PNGs at 390px-wide viewport referenced by Task 1 README.

- [ ] **Step 1: Install tooling (outside repo)**

Run: `pkg install -y chromium` (once; ~695 MB) and `mkdir -p $TMPDIR/shot-tool && cd $TMPDIR/shot-tool && npm init -y >/dev/null && npm install puppeteer-core --no-audit --no-fund`
Expected: `chromium` binary at `$PREFIX/bin/chromium`; puppeteer-core installed in `$TMPDIR/shot-tool` only.

- [ ] **Step 2: Ensure the app is served**

Run: `curl -s -m 3 http://127.0.0.1:3000/api/health || echo DOWN`
Expected: `{"status":"ok",...}`. If DOWN (vite build in Task 2 emptied `dist/server.cjs`): rebuild the server bundle (`node node_modules/esbuild/bin/esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs`) and start `NODE_ENV=production node dist/server.cjs` in background, then re-check.

- [ ] **Step 3: Capture the four screens**

Write `$TMPDIR/shot-tool/capture.mjs` (puppeteer-core, `executablePath: process.env.PREFIX + '/bin/chromium'`, headless, `--no-sandbox --disable-gpu --autoplay-policy=no-user-gesture-required`, viewport 390×844, deviceScaleFactor 2):
1. `studio.png` — goto, wait network idle, screenshot viewport.
2. Click `#load-demo-btn`; wait until the demo finishes rendering (poll for the player/playback UI text or processing indicator disappearance, timeout 90s); screenshot `player.png`.
3. Scroll `#ai-producer-assistant-section` into view, click its Expand control, wait 500ms, screenshot `ai-panel.png` (settings fields visible).
4. Click the Export button (find by visible text matching /export/i), wait for the modal, screenshot `export.png`.
Run: `node $TMPDIR/shot-tool/capture.mjs`
Expected: four PNGs written, no script errors. (Screenshot script assertions: log each step; any timeout = fix selector/timing before proceeding — do not hand-pick)

- [ ] **Step 4: Eyeball captures, prune old JPGs, commit**

View `studio.png` and `player.png` with the read tool; re-capture any blank/loading/wrong-state shot. Then `git rm -q screenshots/main.jpg screenshots/waveform.jpg screenshots/export.jpg`.
Run: `git add screenshots/ && git commit -m "docs: replace stale screenshots with current-build captures"`
Expected: viewed images show finished UI states (not spinners); old JPGs deleted in the same commit.

### Task 4: Issue forms, CodeQL trim, GitHub About, push

**Files:**
- Create: `.github/ISSUE_TEMPLATE/bug_report.yml`, `feature_request.yml`
- Delete: `.github/ISSUE_TEMPLATE/bug_report.md`, `feature_request.md`
- Modify: `.github/workflows/codeql.yml` (comments only)
- External: GitHub repo About (description + topics) via `gh repo edit`

**Interfaces:**
- Consumes: correct holder `MidnightRaven9`; app facts (platforms web/Android APK, 14 presets, formats) from Global Constraints.
- Produces: professional issue intake + accurate repo About; everything pushed.

- [ ] **Step 1: Write YAML issue forms, delete MD templates**

`bug_report.yml`: name Bug report, description, title `[BUG] `, labels [bug], assignees [MidnightRaven9]; body fields: dropdown Platform (Web app / Android APK, required), textarea What happened (required), textarea Steps to reproduce (required, numbered placeholder), textarea Expected vs actual (required), input Preset/engine if relevant, input File type & size if upload-related, textarea Console errors/screenshots notes.
`feature_request.yml`: name Feature request, labels [enhancement], assignees [MidnightRaven9]; fields: textarea Problem (required), textarea Proposed solution (required), textarea How it would work in the studio (required), textarea Alternatives considered, input Mockups/links.
Delete the two `.md` templates (`git rm`).

- [ ] **Step 2: Trim CodeQL boilerplate**

Read `.github/workflows/codeql.yml` fully; remove only the long default comment header, replace with two lines (`# CodeQL static analysis. Runs on push/PR to main and weekly.` + `# Language matrix below is authoritative for this repo.`). No functional keys change.

- [ ] **Step 3: Verify templates + sweep**

Run: `python3 -c "import yaml,sys; [yaml.safe_load(open(f)) for f in ['.github/ISSUE_TEMPLATE/bug_report.yml','.github/ISSUE_TEMPLATE/feature_request.yml']]; print('YAML_OK')"` (install `python-yaml` via pkg first if import fails); `grep -rin "MidnightMarie9" README.md LICENSE package.json .github || echo CLEAN`
Expected: YAML_OK; CLEAN.

- [ ] **Step 4: Set GitHub About**

Run: `gh repo edit MidnightRaven9/EDM-Remix-Studio --description "Browser and Android EDM remix studio: load a track, apply 14 genre/artist presets, tweak vocals and FX, export WAV/MP3. Runs locally; AI advice via your own free OpenRouter key." --add-topic edm,music-production,web-audio,react,typescript,vite,capacitor,android,openrouter,audio-editing`
Expected: exit 0. Verify: `gh repo view --json description,repositoryTopics` shows the new text + 10 topics, homepage still empty.

- [ ] **Step 5: Commit and push**

```bash
git add .github
git commit -m "docs: modernize issue templates, trim CodeQL boilerplate"
git push origin main
```
Expected: push succeeds; `git status --short --branch` clean and in sync.
