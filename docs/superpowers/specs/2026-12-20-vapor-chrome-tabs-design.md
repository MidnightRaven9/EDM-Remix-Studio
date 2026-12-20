# EDM Remix Studio — Vapor Chrome Theme + Tabbed Studio Design

Date: 2026-12-20
Status: Pending owner approval (direction A2 "Vapor Chrome, balanced"
picked by owner via visual companion, 2026-12-20; tabs added by owner
request the same day)
Supersedes presentation only; parent spec
`docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md`
(web UI section) unchanged in behavior.

## 1. Intent and why

Owner wants the app reskinned in a neon / emo / retro / Y2K / glitchwave /
vaporwave / purple "static voidcore" aesthetic — tasteful at balanced
intensity, not overwhelming — and wants the post-upload studio broken
into tabs instead of one super-long scrolling page. Current theme
facts (verified 2026-12-20): `src/index.css` is a bare Tailwind import
with no tokens; color lives in scattered classes (cyan ×~170 usages,
violet ×~80) and hardcoded hexes (`#0E0E11` ×34, `#2A2A2E` ×28,
`#141418`, `#1A1A20`, `#0A0A0B`…) across 9 component files + App.
After upload, App renders player → genre preset → Vocal Magic →
AI layers → FX → AI Producer → Export as one long page.

## 2. Goals

1. **Vapor Chrome theme (A2 balanced)** applied app-wide via design
   tokens: deep purple-black void surfaces, magenta/fuchsia primary
   accent replacing cyan, chrome-gradient hero title, faint scanlines
   + top radial glow atmosphere, hairline RGB-split glitch rationed to
   hero title + selected preset name, mono uppercase micro-labels.
2. **Tabbed studio after upload**: sticky tab bar; player and each
   adjustment section on its own tab; no endless scroll.
3. **Zero behavior/layout change elsewhere**: upload screen keeps its
   layout (reskinned only); all functionality, state, and component
   internals unchanged.
4. Ship matched artifacts: rebuilt signed APK (same keystore), fresh
   README screenshots (incl. tabbed views), pushed to `main`.

## 3. Non-goals

- No feature additions/removals; no component internal redesigns
  beyond color/type token swaps and the tab shell. One internal fix
  is in scope: the WaveformVisualizer visibility redraw (§6.3),
  required by `display:none` panels (owner-approved 2026-12-20).
- No animated glitch loops, no strobing, no video/canvas effects.
- No webfonts (offline APK): system sans + `ui-monospace` stacks only.
- No changes to genre preset identity colors (`GENRE_ICONS` per-genre
  icon hues in AudioUploader) or audio behavior.
- No Flutter/native work (parent spec unchanged).

## 4. Constraints

- **Restraint (owner direction):** glitch = static 1.5px pink/cyan
  text-shadow split in exactly two places (hero title, selected preset
  name); scanlines ≤ ~2% opacity; glow only on selected/primary
  elements. Decorative effects disabled under
  `prefers-reduced-motion`.
- **Contrast:** body text stays near-white lavender (`#ede9fe` family)
  on void surfaces; small pink accent text uses light fuchsia
  (`#f0abfc`) not deep magenta; cyan survives only for BPM chips and
  tiny icons. Verify key pairs ≥ 4.5:1 (small text) / 3:1 (large).
- **Performance (WebView/APK):** atmosphere via CSS gradients only;
  no `backdrop-filter` blankets, no full-screen canvas noise.
- **State safety:** tab panels stay mounted (`display:none` inactive)
  so slider/scroll/canvas state survives switching; audio playback
  (App-owned refs) unaffected by tab visibility.
- Existing verification stays green: `tsc --noEmit`, 24 `node:test`
  unit tests, vite build, signed APK rebuild + apksigner verify.

## 5. Approaches considered

**A. Token sweep + tab shell (chosen).** Define Tailwind v4 `@theme`
tokens + a few utilities in `index.css`; mechanically replace
hardcoded hexes and cyan-primary classes with tokens across the 9
component files + App header; wrap post-upload sections in a tab
shell in `App.tsx`. Matches how the code already works, smallest
structural risk.

**B. CSS filter/overlay recolor only.** A global hue-rotate/overlay
div trick. Rejected: unpredictable over canvas waveform and text,
breaks contrast control, still needs tab restructuring.

**C. Full component rewrite in new theme.** Rejected: scope and
regression risk for a skin change; violates "layout unchanged".

## 6. Design decided

### 6.1 Theme tokens (`src/index.css`)

Tailwind v4 `@theme` additions (values from approved mock A2):

- Surfaces: `--color-void: #0d0817` (page), `--color-void-card: #141020`,
  `--color-void-raised: #1b1429`, `--color-void-line: #2e2447` (borders).
- Accents: `--color-neon: #e879f9` (primary), `--color-neon-soft:
  #f0abfc` (small accent text), `--color-vio: #a855f7` (gradient partner),
  `--color-cy: #22d3ee` (demoted: chips/tiny icons only),
  `--color-mist: #a5a0c0` (secondary text), `--color-fog: #d8d3e8`
  (secondary-strong text on void).
- Utilities (plain classes in `@layer utilities` or `@utility`):
  - `.chrome-text`: white→lavender→pink→violet vertical gradient,
    `background-clip: text`. Applied only to the upload-screen hero
    title gradient span (AudioUploader H1, `src/components/AudioUploader.tsx:186`);
    the compact app-header wordmark stays flat fog color (chrome is
    unreadable at that size).
  - `.glitch-split`: `text-shadow: 1.5px 0 rgba(244,114,182,.55),
    -1.5px 0 rgba(34,211,238,.55)` — selected preset name + hero only.
  - `.bg-atmosphere`: page background = radial violet glow at top +
    void base; `.scanlines`: repeating-linear-gradient overlay div
    (fixed, `pointer-events-none`, opacity by gradient alpha ~.018).
    Both disabled under `prefers-reduced-motion: reduce` (glow may
    stay flat; scanlines removed).

### 6.2 Component sweep (color/type only)

Per file (App, AudioUploader, GenreSelector, VocalMagicStudio,
AiRemixLayers, FxControls, AiProducerPanel, ExportModal,
WaveformVisualizer): replace `#0E0E11/#141418/#141417/#1A1A20/#121215/
#0A0A0B`-family surfaces with void tokens; borders `#2A2A2E/#1E1E22`
with `--color-void-line`; primary cyan accents (selected rings,
gradient buttons `from-violet-600 to-cyan-500` → `from-violet-600
to-fuchsia-500` via tokens, links, focus rings, slider accents where
class-driven) with neon tokens; keep cyan for BPM chips + genre icons.
Micro-labels (preset tags, BPM chips already mono, section eyebrows,
"INSPIRED BY …") → `font-mono uppercase tracking-widest` sizes kept.
Waveform bar ramp → fuchsia→violet. Slider thumbs/fills follow accent
tokens where the component sets them via classes.
`GENRE_ICONS` per-genre hues and `GENRE_PRESETS[].color` untouched.

### 6.3 Tabbed studio (post-upload only)

In `App.tsx` studio view, replace sequential sections with:

- **Sticky tab bar** directly under the app header:
  `Play · Preset · Vocals · Layers · FX · AI · Export`
  (mono uppercase, horizontally scrollable on narrow screens,
  active tab = neon text + pink underline/glow pill; ≥44px targets).
- **Panels:** Play = player card + waveform; Preset =
  GenreSelector/preset grid; Vocals = VocalMagicStudio; Layers =
  AiRemixLayers; FX = FxControls; AI = AiProducerPanel; Export =
  ExportMaster section. All mounted, inactive hidden with
  `display:none` (state/scroll preserved, zero remount risk).
- **Defaults:** new track load → Play tab. Genre change while on
  non-Play tabs stays put (no forced jumps). Tab choice is
  session-only state (not persisted).
- **Render progress on every tab (owner-approved 2026-12-20):** a slim
  progress strip under the sticky tab bar shows `processingStatus`
  (stage + %) whenever a render is active, regardless of tab.
  Transport stays on Play (no mini-transport in v1).
- **Scroll:** switching tabs scrolls the new panel's top into view
  just below the sticky header+tab bar (no per-tab scroll restore).
- **Panel width:** tab panels are wrapped at `max-w-4xl mx-auto`
  like the upload screen — no full-bleed stretch on desktop.
- **AI tab:** `AiProducerPanel` gains an optional `defaultExpanded`
  prop (owner-approved); the studio passes it so the AI tab opens
  showing key/model settings. Collapse toggle still works.
- **Glitch nodes (pinned):** `.glitch-split` only on the selected
  preset card's title — AudioUploader grid card (`:249` area) and
  GenreSelector card titles (`:128` genres / `:189` artists) — never
  the header style pill or card footers.
- **Waveform visibility fix (owner-approved exception, §3):**
  `WaveformVisualizer` redraws when its container regains non-zero
  width (ResizeObserver or equivalent reveal redraw), so returning
  to Play while paused never leaves a blank canvas. No other
  behavior change.
- Upload screen (no track) unchanged: theme-only reskin, no tabs.

### 6.4 Delivery artifacts

- Rebuild web → `cap sync` → signed release APK (same keystore,
  JDK 21/android-37 requirements as README) → `releases/` +
  GitHub Release asset refresh strategy: replace asset on existing
  v1.0.0? No — publish as-is into the committed `releases/` APK and
  update the GitHub Release asset file (same version, corrected skin)
  OR cut v1.1.0. Builder's call recorded at build time; default:
  replace the `releases/` file in git and upload the new APK to the
  existing v1.0.0 release (delete+re-upload asset), since version
  semantics did not change.
- Recapture README screenshots with the existing headless flow:
  studio (new skin), player tab, one adjustment tab (FX or Vocals),
  AI tab, export tab. Update `screenshots/*.png`.

## 7. Left to the builder

- Exact token hexes within the approved families (contrast-checked),
  utility naming, and whether sweep uses `@utility` or plain classes.
- Tab bar markup details (scroll shadows, icon+label vs label-only)
  within the decided labels/order/heights.
- Whether `visual` micro-labels in untouched corners (footer hints)
  get the mono treatment — consistency call, keep sparing.
- GitHub Release asset replace-vs-new-version mechanics (default in
  §6.4; record actual choice in completion report).

## 8. Acceptance criteria

1. Upload screen and every studio tab visually match direction A2:
   void surfaces, pink primary accent, chrome hero, rationed glitch,
   faint scanlines; no cyan-primary remnants outside chips/icons.
2. Post-upload studio opens on Play tab; each of the 7 tabs shows its
   section; switching tabs preserves control state and playback;
   loading a new track returns to Play.
3. `tsc --noEmit` clean; 24 unit tests pass; vite build succeeds.
4. Signed APK rebuilt (apksigner verifies, same cert), copied to
   `releases/` + Download; README screenshots recaptured from the
   new skin and committed.
5. All changes committed and pushed to `main`; GitHub Release asset
   updated per §6.4 decision.
6. During a render triggered from any non-Play tab, the progress
   strip under the tab bar shows stage + %; it clears on completion.
7. Waveform renders correctly after switching away and back to Play
   while paused (no blank canvas, no window resize needed).
