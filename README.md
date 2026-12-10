# 🎛️ EDM Remix Studio - Billboard Grade AI Remixer

![React](https://img.shields.io/badge/React-19-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue) ![Web Audio API](https://img.shields.io/badge/Web%20Audio%20API-red) ![OpenRouter](https://img.shields.io/badge/OpenRouter-BYOK_free_models-orange) ![Bun](https://img.shields.io/badge/Bun-1.3.14-yellow)

> Billboard-Grade AI Remixer — Upload any song and transform it into Techno, House, Dubstep, Trance, DnB + 6 Artist DNA Engines (Zedd, Slushii, Alan Walker, Skrillex, Excision, Zomboy). Vocal Magic Studio, Slowed+Reverb / Nightcore Lab, 24-bit WAV/MP3 at -6 LUFS.

**🚀 Live Demo:** https://ai.studio/apps/7e6621fd-c261-4a28-9ce6-90a3f0a38d06

### 🔥 What it does

- **14 Engine Presets:** 8 Billboard EDM Genres (Techno 126, House 126, Dubstep 140, Chillstep 85, Trance 138, DnB 174, Future Bass 150, Lo-fi House 122) + 6 Artist DNA Engines
- **Vocal Magic Studio:** Pro Mode that deletes clashing vocals and rebuilds them as chopped Billboard hooks, auto-tune, speed/pitch/reverb fitting
- **Time & Space Lab:** 0.5x-2.0x speed, -12 to +12st pitch, slowed+reverb & nightcore presets - each genre auto-applies its signature
- **Billboard Structure:** Auto extends tracks to 3:15-3:45 with Intro/Build/Drop/Breakdown/Build2/Drop2/Outro
- **Export Quality Selector (NEW):** Toggle between 24-Bit Lossless WAV (uncompressed) and 320kbps MP3 in ExportModal.tsx
- **Player Card Metadata Editor (NEW):** Edit song title, artist name, and tempo BPM inside main player card before export
- **Export:** 24-bit WAV + 320kbps MP3 at -6 LUFS radio-ready loudness

### 🛠️ Built with

React + TypeScript + Web Audio API + OpenRouter (BYOK free models) + Bun

## 💿 Installation & Run

```bash
git clone https://github.com/MidnightMarie9/EDM-Remix-Studio.git
cd EDM-Remix-Studio
bun install
bun run dev
```

Then open `http://localhost:5173`

### 🔑 Env Setup

No server key is required. The AI Producer uses your own free OpenRouter key —
paste it into the AI Producer panel settings in the app. It is stored only on
your device and sent only to OpenRouter. Get a free key:
https://openrouter.ai/keys (the default model is the free `openrouter/free`
router; you can pin a specific `:free` model in settings).

Requires Bun 1.3.14+. See `bun.lock` and `package.json`.

### 📱 Building the Android APK (Capacitor)

A signed release APK is committed at `releases/EDM-Remix-Studio-release.apk`
(stopgap wrap of the web app; the Flutter + Rust native app remains the
long-term plan in `docs/superpowers/specs/`).

Requirements beyond the web build:

- **JDK 21** — Capacitor 9's Android library targets Java 21, so JDK 17
  fails with `invalid source release: 21`. On Termux:
  `pkg install openjdk-21`, then build with
  `JAVA_HOME=$PREFIX/lib/jvm/java-21-openjdk`.
- **Android SDK platform 37** — the template/SDK level is 37
  (`android/variables.gradle`) and AndroidX core-ktx 1.19.1 requires
  compileSdk ≥ 37. If your `sdkmanager` is old (12.x), it cannot fetch
  `platforms;android-37` (newer repository XML format) — download
  `platform-37.0_r02.zip` from the official SDK index
  (`https://dl.google.com/android/repository/repository2-3.xml`),
  unzip it, and rename the extracted `android-37.0/` folder to
  `platforms/android-37/` inside your SDK.
- **Release keystore** — generated outside the repo (never commit it or
  its passwords). Wire `android/keystore.properties` (gitignored) with
  `storeFile`, `storePassword`, `keyAlias`, `keyPassword`;
  `android/app/build.gradle` reads it when present. **Back up the
  keystore + password**: losing them means future updates need a fresh
  install under a new signature.

Build order (note: `vite build` empties `dist/`, so sync after it):

```bash
npm install
node node_modules/vite/bin/vite.js build
ANDROID_HOME=$HOME/android-sdk node node_modules/@capacitor/cli/bin/capacitor sync android
cd android && JAVA_HOME=$PREFIX/lib/jvm/java-21-openjdk ANDROID_HOME=$HOME/android-sdk bash gradlew assembleRelease
# artifact: android/app/build/outputs/apk/release/app-release.apk
```

On a normal machine, `npx cap sync android` and `./gradlew assembleRelease`
work directly. Copy the result to `releases/EDM-Remix-Studio-release.apk`.

### 🚀 How Billboard Mode Works

Each Artist Engine has its own vocalConfig:

- **Slushii:** 1.15x speed +3st bubbly
- **Alan Walker:** 0.9x speed cathedral reverb
- **Excision:** 0.8x -4st brutal slowed
- **Zedd:** Clean future bass chops
- **Skrillex:** Aggressive vocal stutters
- **Zomboy:** Riddim growl pitching

All engines auto-tune vocals, match BPM/Key, and rebuild drops.

## 📸 Screenshots

### Main Studio
![Main Studio](screenshots/main.jpg)

### Waveform Visualizer
![Waveform](screenshots/waveform.jpg)

### Export
![Export](screenshots/export.jpg)

---

Made with ❤️ by MidnightMarie9 - Billboard Ready
