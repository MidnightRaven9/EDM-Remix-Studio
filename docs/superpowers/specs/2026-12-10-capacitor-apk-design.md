# EDM Remix Studio — Capacitor Release APK Design (short)

Date: 2026-12-10
Status: Approved by owner 2026-12-10
Parent spec unchanged: `docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md`
(Flutter + Rust remains the long-term Android path; this is a stopgap
installable build wrapping the current web app.)

## Intent and why

Owner wants an installable Android app now ("update repo main with a
release apk") instead of waiting months for the Flutter phases. The
current React/Vite app already does all remixing client-side (Web Audio),
so wrapping it is the only route to an APK today: this device has
Java 17 + Android SDK (platforms 34-36) but no Flutter app exists yet.

## Goals

1. Signed **release** APK built on this device from the current web app,
   committed to `main` at `releases/EDM-Remix-Studio-release.apk` and pushed.
2. Same app behavior as web: upload (Capacitor's WebView implements the
   file chooser the chat preview lacked), remix, preview, BYOK OpenRouter
   AI panel, export UI.
3. No secrets in git: signing keystore + passwords live outside the repo
   in gitignored files; owner is told their location and backs them up.

## Non-goals

- Play Store AAB / publishing (spec §6.7 territory, Flutter era).
- Native Flutter/Rust work; altering the parent spec's Android plan.
- Export-download rework: `<a download>` blob export inside a WebView may
  need a follow-up (Capacitor Filesystem/Share) after on-device check.
- App code changes: no React feature changes for the wrapper.

## Constraints

- Build environment (verified 2026-12-10): OpenJDK 17, SDK at
  `~/android-sdk` (cmdline-tools, platforms 34/35/36, build-tools,
  no `ANDROID_HOME` preset), ~29 GB disk free. npm is the installer
  (Bun unavailable); Termux has no `/usr/bin/env`, so package bins and
  `gradlew` run via `node <bin>` / `bash gradlew`.
- Release signing needs a keystore; keytool ships with the JDK.

## Approaches considered

**A. Capacitor wrap (chosen).** `@capacitor/core` + `@capacitor/android`
runtime, `@capacitor/cli` dev tool; `webDir: dist`; generated `android/`
project committed. Hours of work, reuses 100% of the app, file chooser
works in Capacitor's WebView. Trade-off: WebView performance ceiling;
stopgap until Flutter replaces it.

**B. Hold for Flutter spec.** Rejected by owner for now: no APK exists
until Phases 0-3 complete (months). Spec remains the long-term plan.

**C. PWA/TWA (Bubblewrap).** Dropped: still needs SDK signing work and a
hosted URL to wrap; strictly worse than A here (no hosted deploy exists).

## Decided parts

- App id `com.github.midnightraven9.edmremixstudio`, app name
  "EDM Remix Studio", `webDir: dist`, versionName `1.0.0` / versionCode 1.
- Generate the Android project with `cap add android`; commit `android/`
  except gitignored local files (`local.properties`, `keystore.properties`,
  `*.keystore`, build outputs).
- Release keystore generated outside the repo
  (`$HOME/edm-remix-studio-release.keystore`); signing wired in
  `android/app/build.gradle` reading gitignored `keystore.properties`.
  Owner receives the password + paths in the delivery message and is
  advised to back the keystore up (loss ⇒ fresh install for updates).
- Build order matters: `vite build` empties `dist/`, so any server bundle
  step runs after it; Capacitor syncs `dist/` into the APK either way.
- Deliverable copied to `releases/EDM-Remix-Studio-release.apk` (committed,
  pushed) and to `/sdcard/Download/` for one-tap install.
- Verification: `apksigner verify`, `aapt dump badging` (package/version),
  APK size sanity; on-device install/launch is the owner's check (no
  install test from this environment).

## Left to the builder

- Launcher icon: derive PNGs from `edm_remix_studio_banner_sm.jpg` if
  tooling permits, else keep the template icon and note it.
- Exact Gradle invocation details (`bash gradlew assembleRelease`),
  `sdk.dir` value in `local.properties`, gitignore line placement.
- Whether the copy under `releases/` is the sole committed APK location
  (yes, unless the build shows a reason otherwise).
