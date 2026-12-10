# EDM Remix Studio

Browser and Android audio remixer. Load a track, apply one of 14 genre or
artist-style presets, adjust vocals, layers, and FX, preview the result, and
export WAV or MP3. Uploads accept MP3, WAV, OGG, M4A, FLAC, and AIFF files
up to 50 MB. Audio is processed locally in the browser — files are
never uploaded. The optional AI Producer panel gives mixing advice using
your own free OpenRouter key.

![React](https://img.shields.io/badge/React-19-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6) ![Vite](https://img.shields.io/badge/Vite-6-646CFF) ![Capacitor](https://img.shields.io/badge/Capacitor-9-119EEA) ![Android](https://img.shields.io/badge/Android-APK-3DDC84) ![OpenRouter](https://img.shields.io/badge/OpenRouter-BYOK-orange) ![License](https://img.shields.io/badge/License-MIT-green)

![Studio](screenshots/studio.png)

| [Remix player](screenshots/player.png) | [AI Producer settings](screenshots/ai-panel.png) | [Export](screenshots/export.png) |
|---|---|---|

## Features

- **14 presets** — 8 genres (Techno, House, Dubstep, Chillstep, Trance,
  Drum & Bass, Future Bass, Lo-fi House) and 6 artist-style engines
  (Zedd, Slushii, Alan Walker, Skrillex, Excision, Zomboy).
- **Vocal tools** — chop/stutter/pitched vocal modes with preset-applied
  speed/pitch fitting, reverb, delay, and an instrumental mode.
- **Layers and FX** — synthesized drum and synth layers with toggles,
  genre-matched EQ/filter, drive, sidechain, and pitch shift
  (−12 to +12 semitones).
- **Waveform player** with editable title, artist, and BPM metadata.
- **Export** — 16-bit PCM WAV or 320 kbps MP3, rendered offline at the
  source sample rate and channel count.
- **Demo track** — synthesize a sample groove in-app when you have no file handy.
- **AI Producer (BYOK)** — mixing advice from free OpenRouter models using
  your own key; built-in fallback advice when no key is set. See below.
- **Android app** — signed Capacitor APK in [`releases/`](releases/EDM-Remix-Studio-release.apk).

## Quick start

```bash
git clone https://github.com/MidnightRaven9/EDM-Remix-Studio.git
cd EDM-Remix-Studio
bun install   # or: npm install
bun run dev   # or: npm run dev
```

Then open `http://localhost:3000`. The dev server serves the app through
Vite (`server.ts`); production uses `build` + `start`:

```bash
bun run build && bun run start   # or: npm run build && npm run start
```

Other scripts: `lint` runs `tsc --noEmit`. The only automated tests are the
AI service unit tests: `node --test src/services/aiProducer.test.ts`
(Node's built-in runner, no extra framework).

Requirements: Bun 1.3.14+ (see `packageManager` in `package.json`) or a
current Node.js. No environment variables are required to run the app.

## Android APK

Download the signed release build:
[`releases/EDM-Remix-Studio-release.apk`](releases/EDM-Remix-Studio-release.apk)
(1.5 MB, Android 8.0+). It wraps the same web app — uploads, remixing, and
the BYOK AI panel all work; only the live AI call needs internet.

Rebuilding it requires more than the web toolchain:

- **JDK 21** — Capacitor 9's Android library targets Java 21 (JDK 17 fails
  with `invalid source release: 21`). On Termux:
  `pkg install openjdk-21`, then build with
  `JAVA_HOME=$PREFIX/lib/jvm/java-21-openjdk`.
- **Android SDK platform 37** — `android/variables.gradle` pins
  compile/targetSdk 37 and AndroidX core-ktx 1.19.1 requires compileSdk
  ≥ 37. Old `sdkmanager` versions (12.x) cannot fetch `platforms;android-37`
  (newer repository format): download `platform-37.0_r02.zip` from the
  official SDK index (`https://dl.google.com/android/repository/repository2-3.xml`),
  unzip it, and rename the extracted `android-37.0/` folder to
  `platforms/android-37/` inside your SDK.
- **Release keystore** — generated outside the repo and wired through the
  gitignored `android/keystore.properties`; never commit it or its
  passwords. Back the keystore up: losing it means updates need a fresh
  install under a new signature.

Build order matters (`vite build` empties `dist/`):

```bash
node node_modules/vite/bin/vite.js build
ANDROID_HOME=$HOME/android-sdk node node_modules/@capacitor/cli/bin/capacitor sync android
cd android && JAVA_HOME=$PREFIX/lib/jvm/java-21-openjdk ANDROID_HOME=$HOME/android-sdk bash gradlew assembleRelease
# artifact: android/app/build/outputs/apk/release/app-release.apk
```

On a normal machine, `npx cap sync android` and `./gradlew assembleRelease`
work directly. Copy the result to `releases/EDM-Remix-Studio-release.apk`.

## AI Producer (BYOK)

The AI Producer panel is optional and uses **your own** OpenRouter key:

1. Create a free account at [openrouter.ai](https://openrouter.ai) and
   create a key at [openrouter.ai/keys](https://openrouter.ai/keys).
2. In the app, expand the AI Producer panel, paste the key, and Save.
   The model defaults to `openrouter/free` (an auto-router over currently
   free models); you can pin a specific `:free` model id instead. Paid
   model ids are rejected by the app's validation.
3. Press **Ask AI** to get advice, a target BPM, key elements, and preset
   notes for the selected genre.

Details worth knowing:

- The key is stored only on your device (`localStorage` on web) and sent
  only to `https://openrouter.ai`. There is no app server key to leak.
- Live calls happen **only** when you press Ask AI. Uploading a track or
  changing genre makes no network call and clears previous advice.
- The request contains genre, detected BPM, duration, and your custom
  prompt — never the file name or any audio.
- Without a key (or on any error/rate limit), the panel shows built-in
  fallback advice. Remixing works fully offline either way.
- Free-tier limits apply to your key (roughly 20 requests/minute;
  daily allowance depends on your OpenRouter account).

## Project layout

```
src/            React app (components/, utils/ audio engine, services/ AI)
android/        Capacitor Android project (generated; see APK section)
releases/       Signed release APK
docs/           Design specs and implementation plans
server.ts       Express dev/prod server (health endpoint + static files)
```

## Limitations

- WAV export is 16-bit PCM; MP3 export is 320 kbps. (The Flutter/Rust
  rewrite in `docs/superpowers/specs/` plans a true-24-bit encoder.)
- Artist names are style presets implemented with DSP recipes, not the
  artists' own sounds or stems. Vocal "rebuild" is chop/time/pitch/reverb
  processing of your file — there is no ML stem separation.
- On Android, export completion inside the WebView is verified on-device
  per release; the web build's download flow is the reference behavior.
- No accounts, cloud library, or sharing. Files stay on your device.

## License

MIT. Copyright (c) 2026 MidnightRaven9. See [LICENSE](LICENSE).
