# Vapor Chrome Theme + Tabbed Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reskin the app to the approved A2 "Vapor Chrome" (balanced) theme via design tokens, and restructure the post-upload studio into seven tabs (Play, Preset, Vocals, Layers, FX, AI, Export) with a sticky tab bar and cross-tab render progress.

**Architecture:** Tailwind v4 `@theme` tokens + three custom utilities in `src/index.css` are the single source for the new skin; components swap hardcoded hexes/cyan-primary classes for tokens (layout and behavior untouched). In `App.tsx` the studio sections move into keep-mounted tab panels (`display:none` inactive) with a progress strip wired to the existing `processingStatus`. Two small functional exceptions are owner-approved: `AiProducerPanel` gains `defaultExpanded`, and `WaveformVisualizer` gains a visibility redraw.

**Tech Stack:** React 19, Tailwind CSS v4 (`@theme`), TypeScript, Vite 6, Capacitor 9 (APK rebuild), headless Chromium + puppeteer-core (screenshots, tooling under `$TMPDIR` only).

**Spec:** `docs/superpowers/specs/2026-12-20-vapor-chrome-tabs-design.md` (approved 2026-12-20).

## Global Constraints

- Tokens (exact): `--color-void:#0d0817`, `--color-void-deep:#0a0714`, `--color-void-card:#141020`, `--color-void-raised:#1b1429`, `--color-void-line:#2e2447`, `--color-neon:#e879f9`, `--color-neon-soft:#f0abfc`, `--color-mist:#a5a0c0`, `--color-fog:#d8d3e8`. Cyan (`cyan-*`) remains ONLY for BPM chips and per-genre preset icon colors; fuchsia default palette (`fuchsia-400/500`) carries gradient accents.
- `.chrome-text`: white→lavender→pink→violet vertical gradient, `background-clip:text`. Applied ONLY to the upload-screen hero H1 gradient span (AudioUploader). Compact header wordmark stays flat.
- `.glitch-split`: `text-shadow:1.5px 0 rgba(244,114,182,.55),-1.5px 0 rgba(34,211,238,.55)`. Applied ONLY to the selected preset card title in AudioUploader grid and GenreSelector card titles. Never header pill/footers.
- Atmosphere: page = void base + top radial violet glow; scanlines overlay fixed, `pointer-events-none`, ≤2% alpha; both decorative only. `@media (prefers-reduced-motion: reduce)`: scanlines `display:none`, `.glitch-split` shadow none.
- Tabs (exact order/labels): Play, Preset, Vocals, Layers, FX, AI, Export. Sticky under header, horizontally scrollable, mono uppercase labels, ≥44px targets, active = neon text + underline/glow. Panels: all mounted, inactive `hidden` class, wrapper `mx-auto w-full max-w-4xl`, `scroll-mt` clears header+tabbar (use `scroll-mt-[132px]` unless measured otherwise). New track load → Play tab. Tab switch scrolls panel top into view. Session-only state.
- Progress strip: rendered under the tab bar whenever `processingStatus.isProcessing`, showing stage + percent from existing state (no new state). Player card keeps its own progress display.
- `AiProducerPanel` gains optional `defaultExpanded?: boolean` (initial `useState` value); App passes `defaultExpanded` for the studio AI panel. No other prop changes.
- WaveformVisualizer: redraw when its container transitions 0→non-zero width (ResizeObserver on the canvas container calling the existing draw path); cleanup on unmount. No other behavior change.
- No webfonts; no layout/DOM restructuring beyond the tab shell in App; upload screen layout unchanged.
- Verification baseline stays green: `tsc --noEmit`, 24 `node:test` tests, vite build; APK rebuilt with JDK 21 + android-37 (see README), apksigner-verified, same keystore.

## Review Focus

1. **Blank waveform after paused tab round-trip** (builder-checked risk): switching away/back to Play while paused must redraw. Pinned in Task 5 screenshot flow (pause → FX tab → Play → eyeball waveform).
2. **Render started from a non-Play tab shows no feedback:** progress strip must appear under the tab bar with stage+%. Pinned in Task 5 flow (move an FX slider on FX tab, assert strip visible).
3. **Panel tops hidden under sticky header+tab bar** after tab switch (scroll offset wrong): pinned by Task 5 screenshots (each tab shot shows panel heading fully below the bar).
4. **Contrast regressions** from pink-on-void small text: pinned by token values in Global Constraints + screenshot eyeball pass (labels readable at phone width).
5. **Sweep leftovers:** old hardcoded surfaces or cyan-primary accents surviving outside the allowlist (BPM chips, genre icon colors, `GENRE_PRESETS[].color`). Pinned by grep counts in Tasks 2/4 verify steps.

## File Structure

- Modify: `src/index.css` — `@theme` tokens, `.chrome-text`, `.glitch-split`, `.scanlines`, `.bg-void-glow` utilities, reduced-motion guard.
- Modify: `src/App.tsx` — shell atmosphere + header reskin (T1); tab shell, progress strip, panel wrappers, AI `defaultExpanded` pass-through (T3).
- Modify: `src/components/AudioUploader.tsx` — hero chrome/glitch + surface sweep (T1/T2).
- Modify: `src/components/GenreSelector.tsx` — surface/accent sweep, selected-title glitch (T2).
- Modify: `src/components/VocalMagicStudio.tsx`, `AiRemixLayers.tsx`, `FxControls.tsx`, `AiProducerPanel.tsx`, `ExportModal.tsx` — surface/accent/mono-label sweep (T4); AiProducerPanel also `defaultExpanded` prop (T3).
- Modify: `src/components/WaveformVisualizer.tsx` — gradient ramp colors + visibility redraw (T4).
- Rebuild artifacts: `releases/EDM-Remix-Studio-release.apk` (+ `/sdcard/Download/` copy), `screenshots/{studio,player,ai-panel,export}.png` recaptured (T5).

---

### Task 1: Theme foundation (tokens, utilities, shell, hero)

**Files:**
- Modify: `src/index.css`
- Modify: `src/App.tsx` (root shell + header only)
- Modify: `src/components/AudioUploader.tsx` (hero title + page surfaces only)

**Interfaces:**
- Consumes: spec token values (Global Constraints).
- Produces: utility classes `bg-void`, `bg-void-deep`, `bg-void-card`, `bg-void-raised`, `border-void-line`, `text-neon`, `text-neon-soft`, `text-mist`, `text-fog`, `.chrome-text`, `.glitch-split`, `.scanlines`, `.bg-void-glow` (via `@theme` + `@layer utilities`) for Tasks 2-4.

- [ ] **Step 1: Add tokens and utilities to `src/index.css`**

Keep the Tailwind import; add `@theme` block with the Global Constraints tokens, then `@layer utilities` with `.chrome-text` (vertical white→#ddd6fe→#e879f9→#a855f7 gradient, transparent color, background-clip text + -webkit prefix), `.glitch-split` (exact text-shadow above), `.bg-void-glow` (radial violet glow layered over void: `background: radial-gradient(ellipse 90% 45% at 50% -10%, rgba(168,85,247,.28), transparent 65%)`), `.scanlines` (`background: repeating-linear-gradient(0deg, transparent 0 3px, rgba(255,255,255,.018) 3px 4px)`), and the `prefers-reduced-motion` guard (scanlines hidden, glitch-split shadow none).

- [ ] **Step 2: Reskin App shell + header**

App root: apply void background (`bg-void bg-void-glow`-equivalent layering: root div gets `bg-void` and a glow div or the utility on the root's background), add one fixed inset-0 `pointer-events-none` scanlines div (z-index below content wrappers but above page bg; content `relative z-10`). Header wordmark/icon box: flat fog text, violet→fuchsia gradient icon tile (replace cyan gradient), borders to `border-void-line`. No layout changes.

- [ ] **Step 3: Reskin upload hero (AudioUploader)**

H1 "Studio" gradient span → `chrome-text` class. Selected preset card title → add `glitch-split`. Page/card surfaces in this file to tokens (see Task 2 mapping — hero-adjacent surfaces only here if simpler to keep in T2; if touched, tokenize fully). Subtitle/muted text → `text-mist`.

- [ ] **Step 4: Verify**

Run: `node node_modules/typescript/bin/tsc --noEmit && echo TSC_OK`; `node node_modules/vite/bin/vite.js build 2>&1 | tail -2`
Expected: TSC_OK; build exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/index.css src/App.tsx src/components/AudioUploader.tsx
git commit -m "feat: add Vapor Chrome theme tokens and shell atmosphere"
```

### Task 2: Upload-side component sweep

**Files:**
- Modify: `src/components/AudioUploader.tsx` (remaining surfaces/accents/labels)
- Modify: `src/components/GenreSelector.tsx`

**Interfaces:**
- Consumes: tokens/utilities from Task 1.
- Produces: upload screen fully on-theme; selected-card glitch in GenreSelector titles.

- [ ] **Step 1: Sweep AudioUploader**

Replace per mapping: page/card hexes → `bg-void-card`/`bg-void-raised`/`bg-void-deep`; borders → `border-void-line`; selected ring/border cyan → fuchsia-400 + soft pink shadow (`shadow-[0_0_16px_rgba(232,121,249,.25)]` or token shadow); primary button gradient `to-cyan-*` → `to-fuchsia-500`; preset micro-labels ("INSPIRED BY…", artist tags) → `font-mono uppercase tracking-[0.15em]` with `text-neon-soft` (selected) / `text-mist` (unselected); dropzone dashed border cyan-400 hover → fuchsia-400 alpha, upload icon `text-neon-soft`; BPM chips KEEP cyan text/border (allowlist) but on void chip bg. `GENRE_ICONS` hues unchanged.

- [ ] **Step 2: Sweep GenreSelector**

Same mapping for cards/tabs in this file; selected preset title gets `glitch-split` (genres grid ~:128 and artists grid ~:189 — card TITLES only, not footers/pills); section eyebrows mono uppercase; active filter chips violet→fuchsia gradient.

- [ ] **Step 3: Verify**

Run: `node node_modules/typescript/bin/tsc --noEmit && echo TSC_OK`; `grep -c "cyan-400" src/components/AudioUploader.tsx src/components/GenreSelector.tsx`; `grep -n "#141418\|#1A1A20\|#0E0E11" src/components/AudioUploader.tsx src/components/GenreSelector.tsx || echo SURFACES_CLEAN`
Expected: TSC_OK; remaining cyan-400 only on BPM chips/glitch-shadow CSS (count small, manually confirm lines are chips); SURFACES_CLEAN.

- [ ] **Step 4: Commit**

```bash
git add src/components/AudioUploader.tsx src/components/GenreSelector.tsx
git commit -m "feat: Vapor Chrome sweep for upload and preset components"
```

### Task 3: Tabbed studio shell + AI defaultExpanded

**Files:**
- Modify: `src/App.tsx` (studio section only)
- Modify: `src/components/AiProducerPanel.tsx` (prop only)

**Interfaces:**
- Consumes: existing sections/components and App state (`processingStatus`, handlers) unchanged.
- Produces: `StudioTab` union type + `activeTab` state in App; panels keyed `play|preset|vocals|layers|fx|ai|export`; `AiProducerPanel.defaultExpanded?: boolean` prop.

- [ ] **Step 1: Add `defaultExpanded` to AiProducerPanel**

Props interface + destructuring; initial expanded state `useState(defaultExpanded ?? false)`. Collapse toggle behavior unchanged.

- [ ] **Step 2: Restructure App studio view into tabs**

Locate the post-upload studio JSX (player card, GenreSelector, VocalMagicStudio, AiRemixLayers, FxControls, AiProducerPanel, export section). Wrap each in a panel div: `className={activeTab === '<id>' ? 'mx-auto w-full max-w-4xl scroll-mt-[132px]' : 'hidden'}` (keep-mounted). Add above the panels: sticky tab bar (the shell header is already sticky — tab bar `sticky top-[57px] z-20` or measure header height and use one sticky wrapper containing header+tabs if simpler; labels mono uppercase text-[11px], `overflow-x-auto whitespace-nowrap`, active `text-neon-soft` + pink underline); progress strip under tab bar rendered when `processingStatus.isProcessing` (stage text + percent + slim bar, same state values as player card); tab click handler sets state then scrolls panel into view (`requestAnimationFrame` + `panel.scrollIntoView()` relying on `scroll-mt`). Track-load handler also calls `setActiveTab('play')`. Pass `defaultExpanded` to AiProducerPanel in studio. Upload (no-track) view untouched.

- [ ] **Step 3: Verify**

Run: `node node_modules/typescript/bin/tsc --noEmit && echo TSC_OK`; `grep -n "activeTab\|defaultExpanded\|scroll-mt" src/App.tsx src/components/AiProducerPanel.tsx | head -12`
Expected: TSC_OK; tab machinery present; no other App logic changed (diff review: only studio JSX/container changes).

- [ ] **Step 4: Commit**

```bash
git add src/App.tsx src/components/AiProducerPanel.tsx
git commit -m "feat: tabbed studio layout with cross-tab render progress"
```

### Task 4: Studio components sweep + waveform visibility fix

**Files:**
- Modify: `src/components/VocalMagicStudio.tsx`, `AiRemixLayers.tsx`, `FxControls.tsx`, `AiProducerPanel.tsx`, `ExportModal.tsx`, `WaveformVisualizer.tsx`

**Interfaces:**
- Consumes: tokens from Task 1; tab panels from Task 3 (no structural changes here).
- Produces: fully on-theme studio components; WaveformVisualizer redraws on 0→non-zero container width.

- [ ] **Step 1: Sweep the five studio components**

Same mapping as Task 2 (surfaces→void tokens, borders→void-line, cyan-primary→fuchsia/neon accents, gradient `to-cyan-*`→`to-fuchsia-500`, micro-labels→mono uppercase, muted text→mist). AiProducerPanel: keep its Task-3 prop; badge/hint/settings restyle to tokens (badge `text-neon-soft border-fuchsia-400/40 bg-fuchsia-950/40`-equivalent on void). ExportModal: quality chips/buttons to tokens; labels already 16-bit (no text changes). Slider accent colors where class-set → fuchsia.

- [ ] **Step 2: Waveform colors + visibility fix**

Ramp: bar gradient/stops from purple to fuchsia→violet (match mock: bright magenta core fading violet). Visibility: add a `ResizeObserver` on the canvas container that invokes the existing draw routine when width becomes >0 after being 0 (and on subsequent resizes if the existing code only listened to window resize — keep both, observer supersedes); disconnect on unmount. No other behavior change.

- [ ] **Step 3: Verify**

Run: `node node_modules/typescript/bin/tsc --noEmit && echo TSC_OK`; `node --test src/services/aiProducer.test.ts 2>&1 | grep -E "^ℹ (pass|fail)"`; `grep -rn "#141418\|#1A1A20\|#0E0E11\|#2A2A2E" src/components/ || echo SURFACES_CLEAN`
Expected: TSC_OK; 24 pass; SURFACES_CLEAN (any remaining hits must be allowlisted and named in the commit/ledger).

- [ ] **Step 4: Commit**

```bash
git add src/components/VocalMagicStudio.tsx src/components/AiRemixLayers.tsx src/components/FxControls.tsx src/components/AiProducerPanel.tsx src/components/ExportModal.tsx src/components/WaveformVisualizer.tsx
git commit -m "feat: Vapor Chrome sweep for studio components, waveform visibility fix"
```

### Task 5: Verify tabs interactively, rebuild APK, recapture screenshots, push

**Files:**
- Rebuild: `releases/EDM-Remix-Studio-release.apk` (+ `/sdcard/Download/` copy)
- Replace: `screenshots/studio.png`, `player.png`, `ai-panel.png`, `export.png`
- Tooling (outside repo): `$TMPDIR/shot-tool/` (existing puppeteer-core install; update capture script)

**Interfaces:**
- Consumes: Tasks 1-4 build; JDK 21 + android-37 SDK + keystore (README build section).
- Produces: verified tabbed themed app in web + APK; updated screenshots; all pushed.

- [ ] **Step 1: Interactive tab verification (headless Chromium)**

Ensure server up (rebuild `dist/server.cjs` after vite build if needed; start prod server). Extend `$TMPDIR/shot-tool/capture.mjs`: after demo load, assert Play tab default + waveform visible; click FX tab, move pitch slider, assert progress strip text appears (stage/%) then clears; pause playback, switch FX→Play, assert waveform canvas non-blank (screenshot eyeball); click AI tab (panel expanded: key input visible without clicking Expand); click Export tab (export card visible). Capture: `studio.png` (upload), `player.png` (Play tab), `ai-panel.png` (AI tab via tab click), `export.png` (export card element, as before).
Expected: script exits 0 with all assertions; screenshots viewed and correct (finished states, panel tops below tab bar).

- [ ] **Step 2: Rebuild APK and deliver**

Run: vite build → `cap sync android` → `JAVA_HOME=$PREFIX/lib/jvm/java-21-openjdk ANDROID_HOME=$HOME/android-sdk bash gradlew assembleRelease` (in `android/`) → apksigner verify → copy to `releases/` + `/sdcard/Download/` → md5 both.
Expected: BUILD SUCCESSFUL; signer cert CN=EDM Remix Studio; md5s equal.

- [ ] **Step 3: Commit, update GitHub Release asset, push**

```bash
git add releases/EDM-Remix-Studio-release.apk screenshots/studio.png screenshots/player.png screenshots/ai-panel.png screenshots/export.png
git commit -m "release: Vapor Chrome theme + tabbed studio APK, refreshed screenshots"
gh release upload v1.0.0 releases/EDM-Remix-Studio-release.apk --clobber
git push origin main
```
Expected: release asset replaced (same version per spec §6.4 default); push succeeds; tree clean and in sync. Before committing: `git status --short` shows only intended files (no secrets/lockfiles).
