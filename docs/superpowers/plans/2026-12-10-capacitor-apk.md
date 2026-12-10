# Capacitor Release APK Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a signed Capacitor release APK of the current web app on this device and commit it to `main` at `releases/EDM-Remix-Studio-release.apk`, pushed to GitHub.

**Architecture:** Capacitor wraps the existing Vite `dist/` in a generated Android project (`android/`, committed). A locally generated release keystore (outside the repo) signs `assembleRelease` via gitignored properties. The APK bundles the web assets, so it runs offline except for BYOK OpenRouter calls. No React app code changes.

**Tech Stack:** Capacitor 7 (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`), Vite 6 (existing), Gradle wrapper + Android Gradle Plugin (template-provided), OpenJDK 17, Android SDK at `~/android-sdk`, npm (no Bun on this device).

**Spec:** `docs/superpowers/specs/2026-12-10-capacitor-apk-design.md` (approved 2026-12-10, commit `5f6003e`).

## Global Constraints

- `capacitor.config.ts`: `appId: 'com.github.midnightraven9.edmremixstudio'`, `appName: 'EDM Remix Studio'`, `webDir: 'dist'`.
- Signing keystore lives OUTSIDE the repo at `$HOME/edm-remix-studio-release.keystore`; passwords only in gitignored `android/keystore.properties`. Never commit a keystore, password, or `local.properties`.
- `releases/EDM-Remix-Studio-release.apk` is the deliverable path in-repo (committed + pushed); also copy to `/sdcard/Download/EDM-Remix-Studio-release.apk`.
- Termux invocation forms (no `/usr/bin/env`): tools via `node node_modules/<pkg>/bin/<cli>` (confirm Capacitor CLI bin path from its `package.json` if it differs), Gradle via `bash gradlew ...`, Vite via `node node_modules/vite/bin/vite.js build`.
- Export `ANDROID_HOME=$HOME/android-sdk` for Gradle; `android/local.properties` contains `sdk.dir=$HOME/android-sdk` (absolute: `/data/user/0/ai.antigem/files/home/android-sdk`).
- Build order: `vite build` FIRST (it empties `dist/`), then `cap sync android`, then Gradle. The Express server bundle is not needed inside the APK.
- versionName `1.0.0`, versionCode `1` (template defaults; change only if the template differs and note it).
- No app feature changes. Export-download behavior inside the WebView is a known risk (design non-goal) — flag in delivery, do not rework here.

## Review Focus

1. **Blank app on launch** (assets not synced / wrong `webDir`) — expected: APK contains `assets/public/index.html` and the JS/CSS bundles. Pinned in Task 4 (`unzip -l` check).
2. **Unsigned/uninstallable APK** (signing misconfig) — expected: `apksigner verify` passes with the release cert. Pinned in Task 4.
3. **File picker dead in WebView** (as in the chat preview) — expected in a real Capacitor WebView: picker opens (Capacitor implements the chooser). Cannot be pinned headless; owner on-device check in delivery message.
4. **Export download dead in WebView** — expected risk, owner on-device check; follow-up (Filesystem/Share) only if it fails.
5. **Secrets committed by accident** — expected: `git check-ignore` passes for keystore/properties/local.properties, and the generated password string appears in no tracked file. Pinned in Tasks 3-4.

## File Structure

- Create: `capacitor.config.ts` — Capacitor app config (appId/appName/webDir).
- Create: `android/` — generated Capacitor Android project (committed except gitignored locals).
- Modify: `package.json` (+ lockfile) — Capacitor deps.
- Modify: `.gitignore` — keystore/properties ignores (never `releases/`).
- Create (gitignored, outside repo): `$HOME/edm-remix-studio-release.keystore`, `android/keystore.properties`, `android/local.properties`.
- Modify: `android/app/build.gradle` — release signingConfig reading `keystore.properties`.
- Create: `releases/EDM-Remix-Studio-release.apk` — signed release APK (committed, pushed); copy also to `/sdcard/Download/`.

---

### Task 1: Capacitor deps, config, and Android scaffold

**Files:**
- Create: `capacitor.config.ts`
- Create: `android/` (generated)
- Modify: `package.json`, `package-lock.json`

**Interfaces:**
- Consumes: existing `dist/` build output name (`webDir`).
- Produces: `node_modules/@capacitor/cli/bin/capacitor` invokable via `node`; `android/` project ready for `cap sync android` and `bash gradlew assembleRelease` (Task 4).

- [ ] **Step 1: Install Capacitor packages**

Run: `npm install @capacitor/core @capacitor/android && npm install -D @capacitor/cli`
Expected: exit 0; deps in `package.json`. Confirm CLI bin: `node -p "require('./node_modules/@capacitor/cli/package.json').bin"` — record the JS entry path for later steps (expected `bin/capacitor`).

- [ ] **Step 2: Write `capacitor.config.ts`**

```ts
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.github.midnightraven9.edmremixstudio',
  appName: 'EDM Remix Studio',
  webDir: 'dist',
};

export default config;
```

- [ ] **Step 3: Build web assets, then scaffold Android**

Run: `node node_modules/vite/bin/vite.js build` then `node node_modules/@capacitor/cli/bin/capacitor add android` (adjust bin path per Step 1 if needed)
Expected: exit 0 both; `android/` exists with `gradlew`, `app/build.gradle`, `capacitor.settings.gradle`.

- [ ] **Step 4: Verify scaffold**

Run: `ls android/app/src/main/assets/public 2>/dev/null; cat capacitor.config.ts`
Expected: config matches Global Constraints exactly (assets sync happens in Task 4; absence here is fine).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json capacitor.config.ts android
git commit -m "feat: add Capacitor Android scaffold"
```

### Task 2: Launcher icon and gitignore hardening

**Files:**
- Modify: `.gitignore`
- Modify: `android/app/src/main/res/mipmap-*/ic_launcher.png` (+ `ic_launcher_round.png`) if icon derivation succeeds

**Interfaces:**
- Consumes: `edm_remix_studio_banner_sm.jpg` at repo root; template mipmap layout from Task 1.
- Produces: gitignored secrets/build locals; `releases/` explicitly NOT ignored.

- [ ] **Step 1: Harden `.gitignore`**

Append (skip lines the Capacitor template's own `android/.gitignore` already covers — this is repo-root belt-and-braces):
```
*.keystore
android/keystore.properties
android/local.properties
```
Verify: `git check-ignore android/keystore.properties android/local.properties releases/EDM-Remix-Studio-release.apk` → first two listed, the APK NOT listed (check-ignore prints matches; APK path must not print).

- [ ] **Step 2: Derive launcher icons (best-effort)**

Check: `python3 -c "import PIL"`. If Pillow exists, center-crop `edm_remix_studio_banner_sm.jpg` to a square and export PNGs at mipmap densities (mdpi 48, hdpi 72, xhdpi 96, xxhdpi 144, xxxhdpi 192) overwriting `ic_launcher.png` and `ic_launcher_round.png` in each `mipmap-*` dir (adaptive-icon foreground: same image acceptable for v1). If Pillow is unavailable, leave template icons and note it in the delivery message.
Expected: either banners in mipmap dirs (`file` reports PNG, dimensions match density) or template icons untouched.

- [ ] **Step 3: Commit**

```bash
git add .gitignore android/app/src/main/res
git commit -m "chore: harden gitignore for signing secrets, brand launcher icon"
```
(If Step 2 fell back to template icons, commit only `.gitignore` with the same message minus the icon clause.)

### Task 3: Release keystore and signing config

**Files:**
- Create (outside repo): `$HOME/edm-remix-studio-release.keystore`
- Create (gitignored): `android/keystore.properties`, `android/local.properties`
- Modify: `android/app/build.gradle`

**Interfaces:**
- Consumes: `android/` scaffold from Task 1; `ANDROID_HOME` SDK at `/data/user/0/ai.antigem/files/home/android-sdk`.
- Produces: `signingConfigs.release` wired to `buildTypes.release`; credentials the delivery message reports to the owner (keystore path + password). Task 4 consumes both.

- [ ] **Step 1: Generate keystore and password**

Run: `PW=$(python3 -c "import secrets; print(secrets.token_urlsafe(24))")` then
`keytool -genkeypair -keystore $HOME/edm-remix-studio-release.keystore -alias edm -keyalg RSA -keysize 2048 -validity 10000 -storepass "$PW" -keypass "$PW" -dname "CN=EDM Remix Studio, OU=Personal, O=MidnightRaven9, C=US"`
Expected: exit 0, keystore file exists. Keep `$PW` in the shell session for Step 2 (same call chain); it is reported to the owner in delivery, never committed.

- [ ] **Step 2: Write gitignored properties files**

`android/keystore.properties`:
```
storeFile=/data/user/0/ai.antigem/files/home/edm-remix-studio-release.keystore
storePassword=<PW>
keyAlias=edm
keyPassword=<PW>
```
`android/local.properties`: `sdk.dir=/data/user/0/ai.antigem/files/home/android-sdk`
Verify: `git check-ignore android/keystore.properties android/local.properties` prints both; `git status --short` shows neither.

- [ ] **Step 3: Wire signing in `android/app/build.gradle`**

Add at top level (after `apply plugin` lines, before/alongside `android {}`): load `keystore.properties` if present into `keystoreProperties`; inside `android { signingConfigs { release { ... } } }` set the four values from it; in `buildTypes.release` add `signingConfig signingConfigs.release`. Keep template defaults otherwise (minify etc. unchanged).
Expected: `bash gradlew :app:assembleRelease --dry-run`? Not reliable; instead verify by Task 4's real build + `apksigner verify`. Here verify syntax only if cheap: `./gradlew tasks` equivalent via `bash gradlew tasks --all` is slow — skip; Task 4 build is the check.

- [ ] **Step 4: Commit build.gradle only**

```bash
git add android/app/build.gradle
git commit -m "build: wire release signing from gitignored keystore properties"
```
Confirm before committing: `git status --short` shows no keystore/properties/local.properties staged.

### Task 4: Build, verify, deliver, and push the release APK

**Files:**
- Create: `releases/EDM-Remix-Studio-release.apk`
- Copy: `/sdcard/Download/EDM-Remix-Studio-release.apk`

**Interfaces:**
- Consumes: Tasks 1-3 (scaffold, icon, signing), `dist/` web build.
- Produces: signed APK in repo + Download folder; `main` pushed. Owner on-device checks (install, picker, export) reported in delivery.

- [ ] **Step 1: Build web assets and sync into Android**

Run: `node node_modules/vite/bin/vite.js build` then `ANDROID_HOME=$HOME/android-sdk node node_modules/@capacitor/cli/bin/capacitor sync android` (bin path per Task 1 Step 1)
Expected: exit 0; `android/app/src/main/assets/public/index.html` exists.

- [ ] **Step 2: Build the signed release APK**

Run: `cd android && ANDROID_HOME=$HOME/android-sdk bash gradlew assembleRelease`
Expected: `BUILD SUCCESSFUL`; artifact at `android/app/build/outputs/apk/release/app-release.apk`. (First run downloads the Gradle distribution + dependencies — allow several minutes.)

- [ ] **Step 3: Verify the APK (Review Focus #1, #2, #5)**

Run: `ls -lh android/app/build/outputs/apk/release/app-release.apk`; `$HOME/android-sdk/build-tools/35.0.0/apksigner verify --print-certs android/app/build/outputs/apk/release/app-release.apk`; `$HOME/android-sdk/build-tools/35.0.0/aapt dump badging android/app/build/outputs/apk/release/app-release.apk | head -3`; `unzip -l android/app/build/outputs/apk/release/app-release.apk | grep -E "assets/public/(index.html|assets/index-)"` (adjust build-tools version dir to what exists in `~/android-sdk/build-tools/`)
Expected: size sane (single-digit MB); apksigner exits 0 and prints a certificate; badging shows `package: name='com.github.midnightraven9.edmremixstudio'` and `versionName='1.0.0'`; unzip listing includes `assets/public/index.html` + JS/CSS.

- [ ] **Step 4: Deliver copies**

Run: `mkdir -p releases && cp android/app/build/outputs/apk/release/app-release.apk releases/EDM-Remix-Studio-release.apk && cp releases/EDM-Remix-Studio-release.apk /sdcard/Download/EDM-Remix-Studio-release.apk && ls -lh releases/`
Expected: both copies exist, identical size.

- [ ] **Step 5: Commit APK and push main**

```bash
git add releases/EDM-Remix-Studio-release.apk
git commit -m "release: add EDM Remix Studio 1.0.0 signed release APK"
git push origin main
```
Expected: push succeeds; `git status --short --branch` shows clean and in sync. Before committing, re-run Review Focus #5 check: `git status --short` must show ONLY the APK (no keystore/properties staged).
