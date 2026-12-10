# Phase 0 Rust Spike Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove or kill the Rust DSP core approach (spec §7 Phase 0) by rendering one preset (`Zedd`) from PCM to 24-bit WAV + MP3 in Rust, behind a Flutter→FFI call on a real low-end Android device — with measured render time/memory, working progress/cancel, and a proven MP3 encode route.

**Architecture:** A standalone Rust crate (`rust/edm_dsp`) renders file-to-file (raw interleaved f32 PCM in/out; WAV/MP3 encode in Rust). A minimal Flutter spike harness calls it via a hand-written C ABI (`dart:ffi`, single render at a time, progress via callback, cancel via a static atomic). A Kotlin `MethodChannel` decodes an MP3 fixture to PCM with `MediaExtractor`/`MediaCodec`, proving the decode half of the final §6.4 design. Desktop measures first; the owner's low-end phone is the gate.

**Tech Stack:** Rust (stable, `cargo-ndk` for Android targets), Flutter (stable Dart) + Kotlin android embedding, `dart:ffi` C ABI, MediaCodec/MediaExtractor, LAME-or-Minimp3 (decided in Task 6), GitHub Actions (desktop cargo test only).

**Spec:** `docs/superpowers/specs/2026-12-10-edm-remix-studio-flutter-rust-design.md`

## Global Constraints

- Spec §11 decisions are binding: D1 true **24-bit** WAV; D5 **literal**
  function-by-function port of TS recipes/envelopes/chop timings (spike
  ports only the Zedd-path_subset named in Task 2); owner listening
  approval gate at the end of this plan (Task 7); D7 **MP3 on Android is
  launch-blocking** — no WAV/AAC-only fallback; D3 foreground-only
  rendering; D8 artist names kept.
- Rust core is file-based: raw interleaved little-endian f32 PCM in/out,
  never bulk PCM over platform channels (spec §6.3–6.4).
- Source sample rate and channel count are preserved end-to-end (today's
  behavior, `audioEngine.ts:529-530`), except where a spike finding
  explicitly recommends canonical resampling (Task 7 report must flag
  it; do not silently resample).
- Progress is `(percent: u8, stage: &str)`; cancel is cooperative via
  `AtomicBool` checked at least once per rendered block.
- User audio never leaves the device; fixtures are synthesized tones,
  never real songs (copyright + repo hygiene).
- `minSdkVersion` proposal 24 (spec §10) — recorded as the actual chosen
  value in Task 1 toolchain doc; spike device must satisfy it or the
  discrepancy is reported, not hidden.
- Every task ends with a commit. Spike code is deletable until the
  Task 7 review says keep.

## Review Focus

Most likely to bite a user, each pinned to a test in its owning task:

1. **Mono / 48 kHz / short (0.5 s) input** — a voice memo or 48 kHz
   recording must render without panic, NaN, or wrong duration; a format
   the engine truly cannot handle errors cleanly. → Task 2 tests.
2. **Cancel mid-render** — user taps Cancel on a long render; work stops
   promptly, partial output is deleted/never presented as finished.
   → Tasks 2 (Rust) and 5 (FFI/Dart) tests.
3. **AAC/FLAC/OGG fixture on Android** — decode either succeeds with
   correct metadata (duration ±0.5 s, channels, sample rate) or fails
   with a plain `UNSUPPORTED_FORMAT` error naming the format; never a
   hang or crash. → Task 4 device checklist.
4. **3-minute render on the low-end device** — must stay inside the
   Task 7 memory budget (measured, not assumed) with monotonic progress
   and no ANR; exceeding budget = clean error surface, not a killed app.
   → Task 5 device run + Task 7 budgets.
5. **Silent or hot-clipping input** — output samples all finite
   (`is_finite()`), peak ≤ 1.0 after master limiting; silence in,
   silence out (no NaN, no DC blow-up). → Task 2 tests.

---

## File Structure

Created by this spike (all under the existing repo root, web app untouched):

- `docs/spike/toolchain.md` — pinned tool versions + chosen `minSdkVersion`.
- `docs/spike/device.md` — Phase 0 device specs (owner-filled, Task 1).
- `docs/spike/phase0-report.md` — measurements, MP3 decision, budgets,
  go/no-go recommendation (Task 7).
- `tools/fixtures/make_fixtures.py` — deterministic PCM/WAV/MP3 fixtures.
- `rust/edm_dsp/Cargo.toml`, `rust/edm_dsp/src/lib.rs` — crate wiring,
  C ABI exports.
- `rust/edm_dsp/src/params.rs` — spike `RenderRequest`/`PcmInfo`/
  `RenderStats` types + hardcoded Zedd subset params.
- `rust/edm_dsp/src/render.rs` — `render_file` (original-audio chain
  subset + synth voices for Zedd path).
- `rust/edm_dsp/src/synth.rs` — literal ports: kick/snare/hat voices,
  sub/bassline, supersaw arp/pad subset.
- `rust/edm_dsp/src/encode.rs` — `encode_wav24_file`, `encode_mp3_file`.
- `rust/edm_dsp/src/error.rs` — `RenderError`.
- `rust/edm_dsp/tests/render_spike.rs` — Review Focus 1, 2 (Rust half), 5.
- `rust/edm_dsp/examples/render_bench.rs` — desktop timing CLI.
- `.github/workflows/spike-rust.yml` — `cargo test` on desktop CI.
- `mobile/` — `flutter create` spike app:
  - `mobile/lib/spike/rust_bridge.dart` — C ABI via `dart:ffi`, isolate entry.
  - `mobile/lib/spike/decode_channel.dart` — MethodChannel client.
  - `mobile/lib/main.dart` — minimal harness UI (buttons + progress log).
  - `mobile/android/app/src/main/kotlin/.../MainActivity.kt` — decode handler.
  - `mobile/android/app/src/main/jniLibs/arm64-v8a/libedm_dsp.so` — built
    artifact (gitignored; rebuilt by the documented command).
- `mobile/integration_test/spike_test.dart` — on-device decode→render→encode
  test (Task 5).

## Interfaces (defined once here; tasks must not rename)

Rust (`edm_dsp`):

```rust
pub struct PcmInfo { pub sample_rate: u32, pub channels: u16, pub frames: u64 }
pub struct RenderRequest {
    pub input_pcm: PathBuf,       // raw interleaved f32le
    pub info: PcmInfo,
    pub preset_id: String,        // spike: only "Zedd" is valid
    pub output_pcm: PathBuf,      // raw interleaved f32le
}
pub struct RenderStats { pub frames_out: u64, pub elapsed_ms: u64, pub peak_dbfs: f32 }
pub enum RenderError { Io(std::io::Error), UnsupportedPreset(String),
                       InvalidInfo(String), Cancelled }
pub fn render_file(req: &RenderRequest,
                   progress: &(dyn Fn(u8, &str) + Send + Sync),
                   cancel: &AtomicBool) -> Result<RenderStats, RenderError>
pub fn encode_wav24_file(pcm: &Path, info: &PcmInfo, out: &Path) -> Result<(), RenderError>
pub fn encode_mp3_file(pcm: &Path, info: &PcmInfo, bitrate_kbps: u32, out: &Path)
    -> Result<(), RenderError>   // implementation chosen in Task 6
```

C ABI (`lib.rs`, single render at a time):

```c
typedef void (*ProgressFn)(uint8_t percent, const char* stage, void* user);
int32_t edm_render(const char* input_pcm, const char* output_pcm,
                   uint32_t sample_rate, uint16_t channels,
                   const char* preset_id, ProgressFn progress, void* user);
// returns 0 ok, 1 cancelled, 2 error (see edm_last_error)
void edm_request_cancel(void);
const char* edm_last_error(void);   // valid until next edm_* call
```

Kotlin/Dart decode channel: `MethodChannel("edm.spike/decode")`,
method `decodeToPcm`, args `{inputPath: String, outputPath: String}`,
result `{sampleRate: Int, channels: Int, frames: Long, durationMs: Long}`,
error codes `UNSUPPORTED_FORMAT`, `DECODE_FAILED`.

Dart (`rust_bridge.dart`):

```dart
class SpikeRenderResult { final int framesOut; final int elapsedMs; }
class EdmRustSpike {
  static Future<SpikeRenderResult> render({
    required String inputPcm, required String outputPcm,
    required int sampleRate, required int channels,
    required String presetId,
    required void Function(int percent, String stage) onProgress,
  });
  static void requestCancel();
}
```

---

### Task 1: Toolchain record, device record, fixtures, CI

**Files:**
- Create: `docs/spike/toolchain.md`, `docs/spike/device.md`,
  `tools/fixtures/make_fixtures.py`, `.github/workflows/spike-rust.yml`
- Create: `rust/edm_dsp/Cargo.toml`, `rust/edm_dsp/src/lib.rs` (stub:
  `pub fn spike_stub() -> u32 { 42 }` + `#[cfg(test)]` smoke test)

**Interfaces:**
- Produces: pinned versions used by every later task; fixture files
  consumed by Tasks 2–6 with exact names:
  `tools/fixtures/out/tone30.raw` (30 s, 44.1 kHz, stereo f32le),
  `tone30.wav` (24-bit), `tone30.mp3` (320 kbps), `tone30_48k_mono.raw`
  (Review Focus 1), `silence5.raw`, `hot5.raw` (samples at ±0.99),
  `short05.raw` (0.5 s). Fixtures are generated, never committed as
  binaries except the small `tone30.mp3` test asset (≤ 200 KB, tones only).

- [ ] **Step 1: Record toolchain**

Run on the dev machine: `rustc --version`, `cargo --version`,
`cargo ndk --version`, `flutter --version`, `adb --version`.
Write each + the chosen `minSdkVersion` (proposal: 24) into
`docs/spike/toolchain.md`. Expected: file exists with 5 version lines
and one `minSdkVersion:` line.

- [ ] **Step 2: Record device**

Owner fills `docs/spike/device.md`: model, RAM, Android version, ABI
(`adb shell getprop ro.product.model`, `ro.build.version.release`,
`ro.product.cpu.abi`, RAM from `Settings > About` or
`adb shell cat /proc/meminfo | head -1`). Expected: 4 fields filled;
if the device ABI is not `arm64-v8a`, note it — Task 5 `.so` path
changes and the report must say so.

- [ ] **Step 3: Write fixture generator and generate**

`make_fixtures.py` synthesizes deterministic tones (sine mix +
chirp + noise burst bars, seeded PRNG) and writes the files listed in
Interfaces. MP3 via `lame`/`ffmpeg` if present; if neither exists,
install one (`pkg install lame` on Termux / `brew install lame`
elsewhere) — do not hand-roll an encoder for fixtures.

Run: `python3 tools/fixtures/make_fixtures.py`
Expected: all 7 files in `tools/fixtures/out/`, `tone30.raw` size =
30 × 44100 × 2 × 4 = 10,584,000 bytes exactly.

- [ ] **Step 4: Rust stub + CI, verify green**

`cargo test` in `rust/edm_dsp` passes the stub smoke test; push branch
and confirm `.github/workflows/spike-rust.yml` (`cargo test` on
ubuntu-latest) goes green. Expected: both local and CI PASS.

- [ ] **Step 5: Commit**

```bash
git add docs/spike/toolchain.md docs/spike/device.md tools/fixtures .github/workflows/spike-rust.yml rust/edm_dsp
git commit -m "spike: toolchain/device records, fixtures, rust stub CI"
```

### Task 2: Rust render — Zedd subset, literal port, file-based

**Files:**
- Create: `rust/edm_dsp/src/error.rs`, `params.rs`, `render.rs`, `synth.rs`, `encode.rs`
- Modify: `rust/edm_dsp/src/lib.rs` (real `render_file`)
- Test: `rust/edm_dsp/tests/render_spike.rs`

**Interfaces:**
- Consumes: `tone30.raw`, `tone30_48k_mono.raw`, `silence5.raw`,
  `hot5.raw`, `short05.raw` (Task 1); `PcmInfo`/`RenderRequest` as above.
- Produces: `render_file`, `encode_wav24_file` (24-bit, D1),
  `RenderStats`, `RenderError`. `encode_mp3_file` lands in Task 6
  (stub returning `Err(InvalidInfo("mp3 route undecided"))` until then).

Scope of the literal port (from `audioEngine.ts`, Zedd path only):
source-chain gain/filter setup for Zedd defaults, sidechain envelope,
`triggerSynthKick` (773), `triggerSynthSnare` (791),
`triggerSynthHiHat` (835), sub-bass + supersaw pad/arp elements from
`synthesizeGenreBassline`/`synthesizeGenreSynthArp` as used by Zedd,
vocal-chop *skeleton* (`synthesizeVocalChopper` 1239 — timing/segment
logic operating on the fixture's audio, even though the fixture is
tones). Everything else in the TS file is explicitly out of the spike.

- [ ] **Step 1: Write failing tests**

In `tests/render_spike.rs`, using fixture paths under
`../../tools/fixtures/out/`:

```rust
#[test] fn renders_zedd_30s_finite_and_bounded() {
    // render_file("Zedd") on tone30.raw -> frames_out == 30*44100 (±1 block),
    // every sample is_finite(), peak <= 1.0 (Review Focus 5, hot/silence below)
}
#[test] fn mono_48k_and_short_inputs_render() { /* tone30_48k_mono, short05: Ok, frames match info (Review Focus 1) */ }
#[test] fn silence_and_hot_inputs_stay_finite() { /* silence5 -> all |x| < 1e-6; hot5 -> finite, peak <= 1.0 */ }
#[test] fn invalid_info_and_unknown_preset_error() { /* channels=0 -> InvalidInfo; preset "Nope" -> UnsupportedPreset */ }
#[test] fn cancel_stops_render_and_yields_cancelled() {
    //_atomic preset true before call -> Err(Cancelled), output file absent (Review Focus 2, Rust half)
}
#[test] fn wav24_header_is_24_bit() { /* encode_wav24_file output: RIFF/WAVE, fmt audioFormat=1, bitsPerSample=24 */ }
#[test] fn progress_is_monotonic_to_100() { /* collect percents; non-decreasing, last == 100 */ }
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `cargo test --manifest-path rust/edm_dsp/Cargo.toml`
Expected: FAIL (functions not yet implemented / stub errors).

- [ ] **Step 3: Implement `render_file` + synth subset + WAV24**

One block at a time from `params.rs`: read raw f32le per `PcmInfo`
(validate in `InvalidInfo` on channels ∉ {1,2}, sample_rate ∉
[8000..192000], frames mismatch with file size). Render in blocks of
8192 frames: apply source chain, schedule Zedd kick pattern
(four-on-the-floor at `preset.defaultBpm`=128, `audioEngine.ts:24`),
sidechain gain per beat, sub + supersaw voices from `synth.rs`
(literal ports — copy coefficients/formulas from the TS functions named
above, citing line numbers in comments). Check `cancel` per block;
report `(percent, stage)` at 10/30/60/90/100 with today's stage
strings. Write output f32le; on `Err` delete partial output.
`encode_wav24_file`: interleaved signed 24-bit LE PCM writer.

- [ ] **Step 4: Run tests, verify pass**

Run: `cargo test --manifest-path rust/edm_dsp/Cargo.toml`
Expected: PASS (7 tests). Also `cargo clippy` clean-warnings or
warnings listed in commit body.

- [ ] **Step 5: Commit**

```bash
git add rust/edm_dsp
git commit -m "spike: rust Zedd-subset render + 24-bit wav (literal port subset)"
```

### Task 3: Desktop benchmark harness

**Files:**
- Create: `rust/edm_dsp/examples/render_bench.rs`
- Modify: `docs/spike/phase0-report.md` (create with desktop section)

**Interfaces:**
- Consumes: `render_file`, `encode_wav24_file`.
- Produces: timings table in the report — render time for `tone30`
  fixture, plus a generated 210 s fixture (`tone210.raw`, same
  generator with `--seconds 210`) rendered on desktop; output format:
  `fixture, seconds_render, realtime_ratio, peak_rss_mb` (RSS via
  `/usr/bin/time -v` on Linux; on macOS/Termux use the platform
  equivalent and name the method — do not fake cross-platform RSS).

- [ ] **Step 1: Write `render_bench` CLI**

Args: `<input.raw> <sample_rate> <channels> <preset> <out.raw>`;
prints one JSON line `{elapsed_ms, frames_out, peak_dbfs}` to stdout.
Progress callback prints stage lines to stderr.

- [ ] **Step 2: Run desktop benchmarks**

```bash
cargo run --release --manifest-path rust/edm_dsp/Cargo.toml --example render_bench -- \
  tools/fixtures/out/tone30.raw 44100 2 Zedd /tmp/out.raw
/usr/bin/time -v cargo run --release ... # RSS line, Linux; note method otherwise
```

Expected: JSON line printed; record both fixtures' rows in
`docs/spike/phase0-report.md` under "Desktop".

- [ ] **Step 3: TypeScript baseline note**

Record in the report: TS engine timing is **not** automated in the
spike (browser-only). Instead record the manual Chrome method: load
the web app from the demo track, time genre-select→playback-ready for
a 30 s clip, enter observed seconds with date/browser. If the owner
skips this, write "TS baseline: not measured (manual)" — the go/no-go
then rests on realtime ratio + device budget, and the report says so.

- [ ] **Step 4: Commit**

```bash
git add rust/edm_dsp/examples/render_bench.rs docs/spike/phase0-report.md
git commit -m "spike: desktop render benchmark harness + results"
```

### Task 4: Kotlin decode proof (MP3 → PCM temp file)

**Files:**
- Create: `mobile/` via `flutter create --project-name edm_spike mobile`
- Create: `mobile/android/app/src/main/kotlin/.../MainActivity.kt`
  (replace generated content: MethodChannel handler)
- Create: `mobile/lib/spike/decode_channel.dart`
- Create (assets): `mobile/assets/tone30.mp3` (copy from Task 1),
  `mobile/assets/tone_aac.m4a`, `mobile/assets/tone_flac.flac`,
  `mobile/assets/tone.ogg` (generate with ffmpeg/lame from the same
  tone WAV; keep each ≤ 300 KB, tones only)

**Interfaces:**
- Consumes: fixture assets above; channel contract in Interfaces.
- Produces: `decodeToPcm(inputPath, outputPath)` writing raw f32le +
  result map; `DecodeChannel.decodeToPcm(...)` Dart wrapper returning
  `DecodedPcmInfo{sampleRate, channels, frames, durationMs}`.

- [ ] **Step 1: Scaffold + channel skeleton, failing device check**

Create the app, register `edm.spike/decode`, handler returns
`PlatformException(code="DECODE_FAILED")` stub. Harness `main.dart`
button "Decode MP3" calls it and prints the error. Run on device:
`flutter run` → tap → log shows `DECODE_FAILED`. Expected: proves the
channel round-trip before real decode work.

- [ ] **Step 2: Implement MediaExtractor/MediaCodec decode**

Extractor → decoder by mime → drain into interleaved f32le file
(convert S16/S32/Float output buffers; preserve native sample rate/
channels; downmix nothing). EOF handling writes final partial buffer.
Format with no decoder → `UNSUPPORTED_FORMAT` with the mime in the
message.

- [ ] **Step 3: Device checklist (Review Focus 3)**

On the Task 1 device, decode each asset; record in
`docs/spike/phase0-report.md` a table: format, ok/error, durationMs
vs. fixture truth (±500 ms), channels, sampleRate. Expected: MP3 ok;
AAC/FLAC/OGG ok-or-`UNSUPPORTED_FORMAT`; zero hangs (30 s timeout per
decode in the checklist).

- [ ] **Step 4: Commit**

```bash
git add mobile docs/spike/phase0-report.md
git commit -m "spike: kotlin mediacodec decode proof + format checklist"
```

### Task 5: FFI render on device — progress, cancel, 3-minute budget probe

**Files:**
- Modify: `rust/edm_dsp/src/lib.rs` (C ABI exports above)
- Create: `mobile/lib/spike/rust_bridge.dart`, `mobile/lib/main.dart`
  (extend harness: Decode → Render → Encode buttons + progress log)
- Create: `mobile/integration_test/spike_test.dart`
- Build: `mobile/android/app/src/main/jniLibs/arm64-v8a/libedm_dsp.so`
  (path adapts to device ABI from Task 1; gitignored)

**Interfaces:**
- Consumes: `render_file` (Task 2), decoded PCM (Task 4), C ABI contract.
- Produces: `EdmRustSpike.render(...)` running the FFI call in a
  background `Isolate` (progress via `SendPort`, cancel via
  `edm_request_cancel`), `SpikeRenderResult{framesOut, elapsedMs}`.

- [ ] **Step 1: C ABI + Android cross-build**

Implement the four `edm_*` exports over `render_file` (static
`AtomicBool CANCELLED`, static `Mutex<String> LAST_ERROR`). Build:

```bash
cargo ndk -t arm64-v8a -o mobile/android/app/src/main/jniLibs build --release -p edm_dsp
```

Expected: `libedm_dsp.so` exists under the ABI dir; `nm -D` lists the
four symbols.

- [ ] **Step 2: Dart bridge with isolate + progress/cancel**

`rust_bridge.dart`: opens `libedm_dsp.so`, looks up `edm_render`,
`edm_request_cancel`, `edm_last_error`; isolate entry performs the
call, forwarding `(percent, stage)` through a `NativeFunction` →
`SendPort`. `requestCancel()` calls `edm_request_cancel` on the main
isolate. Errors map: 1 → `Cancelled`, 2 → exception with
`edm_last_error()` text.

- [ ] **Step 3: Integration test (device)**

`spike_test.dart`: copies `tone30.mp3` asset to temp, decodes (Task 4),
renders `Zedd` with progress collected, asserts: percents
non-decreasing ending 100, output PCM frames = 30 s ± 1 block,
elapsed recorded. Then a cancel case: start render of `tone210.raw`
(Task 3 fixture staged to device), cancel after first progress event,
assert `Cancelled` surfaces within 2 s and output file absent
(Review Focus 2, FFI half).

Run: `flutter test integration_test/spike_test.dart -d <device>`
Expected: PASS on the low-end device; elapsed logged to report.

- [ ] **Step 4: 3-minute probe on device (Review Focus 4)**

Render `tone210.raw` (210 s) on device via harness; record wall time
and memory (Android Studio profiler or `adb dumpsys meminfo <pkg>`
peak — name the method). Progress must reach 100 with no ANR dialog.
Record both numbers in the report under "Device". Expected: completes;
numbers feed Task 7 budgets (pass = Task 7 sets, not this task).

- [ ] **Step 5: Commit**

```bash
git add rust/edm_dsp/src/lib.rs mobile/lib mobile/integration_test docs/spike/phase0-report.md
git commit -m "spike: ffi render on device with progress/cancel + 3min probe"
```

### Task 6: MP3 encode route — prove one, decide with evidence (launch-blocking)

**Files:**
- Modify: `rust/edm_dsp/src/encode.rs` (real `encode_mp3_file`, 320 kbps)
- Modify: `rust/edm_dsp/Cargo.toml` (chosen encoder dependency only)
- Test: `rust/edm_dsp/tests/render_spike.rs` (add `mp3_roundtrip` test)
- Modify: `docs/spike/phase0-report.md` (decision table)

**Interfaces:**
- Consumes: rendered PCM from Tasks 2/5.
- Produces: `encode_mp3_file(pcm, info, 320, out)`; decision record
  covering quality, speed (encode 30 s fixture, seconds), licensing
  (crate/license names verbatim), sample rates supported (44.1/48 kHz
  minimum), implementation risk.

- [ ] **Step 1: Write failing roundtrip test**

```rust
#[test] fn mp3_roundtrip_30s_decodes_close() {
    // encode tone30 render -> out.mp3 (starts with ID3 or 0xFFFB frame sync);
    // decode with committed `lame --decode` in test harness script OR
    // symphonia/mp3-types in dev-dependencies; assert duration ±0.1 s and
    // RMS correlation > 0.9 vs PCM source.
}
```

(Decoding in-test via a Rust MP3 decoder dev-dependency is preferred so
CI stays hermetic; shelling to `lame` is acceptable if the CI workflow
installs it — pick one and note it in the test.)

- [ ] **Step 2: Run test, verify it fails**

Run: `cargo test mp3_roundtrip`
Expected: FAIL with `InvalidInfo("mp3 route undecided")`.

- [ ] **Step 3: Evaluate candidates, implement the winner**

Candidates in order: (a) Rust LAME binding crate, (b) Minimp3 encoder,
(c) MediaCodec — first query the Task 1 device
(`MediaCodecList` for `audio/mpeg` encoder) and record the answer; if
absent (expected), eliminate (c) with that evidence. Implement the
survivor behind `encode_mp3_file`; write the decision table into the
report (quality/speed/license/sample-rates/risk per candidate tried).

- [ ] **Step 4: Run tests + device encode check**

Desktop: `cargo test` PASS including roundtrip. Device: encode the
Task 5 render via a harness button (or the integration test extended),
play the MP3 back in the harness, record encode seconds in the report.
Expected: MP3 plays on device; values in table.

- [ ] **Step 5: Commit**

```bash
git add rust/edm_dsp docs/spike/phase0-report.md
git commit -m "spike: mp3 encode route proven (320kbps) + decision record"
```

### Task 7: Spike report, budgets, owner go/no-go + listening gate

**Files:**
- Modify: `docs/spike/phase0-report.md` (finalize all sections)
- Modify: spec file header status line only if owner decision changes
  approach (otherwise leave spec untouched)

**Interfaces:**
- Consumes: every measurement from Tasks 3–6.
- Produces: (1) numeric Phase 2 budgets — max render seconds and peak
  RSS MB for a 3–4 minute stereo track on the Task 1 device, proposed
  by the builder from measured data; (2) recommendation: continue Rust
  (approach A) or fall back to Kotlin core (approach B, spec §5);
  (3) owner's recorded decision + date.

- [ ] **Step 1: Finalize report**

Sections: device specs (from Task 1), toolchain, desktop timings,
device timings (30 s + 210 s probe), memory method + peaks, decode
format table, MP3 decision summary, TS-baseline note (Task 3 Step 3),
risks observed, proposed Phase 2 budgets, recommendation. No section
left as TBD — "not measured" with a reason is acceptable, blank is not.

- [ ] **Step 2: Owner listening gate (D5, spike scope)**

Export from the spike: web TS render and Rust render of the same Zedd
settings on the same fixture (WAV24/MP3 files via harness buttons).
Owner listens to both and records one paragraph in the report: matches
musically / diverges in (specify). Divergences become Phase 2 port
fix-list items, not silent redesigns.

- [ ] **Step 3: Go/no-go review**

Owner records in the report: decision (proceed Rust / pivot Kotlin /
stop), agreed numeric budgets, date. If pivot: this plan's Rust code is
archived to a `spike/phase0-rust` branch and approach B gets its own
plan (see Plan Map). If proceed: spike code becomes the Phase 1/2
starting skeleton per spec §7.

- [ ] **Step 4: Commit**

```bash
git add docs/spike/phase0-report.md
git commit -m "spike: phase 0 report + owner go/no-go decision"
```

---

## Self-Review Notes (writing-plans)

- **Spec coverage (§7 Phase 0):** Zedd-subset Rust render ✓ Task 2;
  desktop + low-end-device timing/memory ✓ Tasks 3, 5; Kotlin
  MP3→PCM decode ✓ Task 4; MP3 route proof ✓ Task 6; progress/cancel
  ✓ Tasks 2, 5; go/no-go with owner decision ✓ Task 7. Spec §6.3/§6.4
  interfaces (file-based render, channel contract, C ABI) pinned in
  Interfaces. Everything after Phase 0 is follow-on plans (below) by
  design — the spike's open answers decide their shape.
- **Step scan:** each step is one action with a checkable result;
  device-dependent steps name the exact command/output. No step
  requires inventing a name — all signatures are in Interfaces.
- **Type consistency:** `PcmInfo.frames: u64` vs Kotlin `frames: Long`
  (Dart int) — conversion at the bridge, noted in Task 5 Step 2
  expectations via frames equality assertion. `RenderError` variants
  used identically in Tasks 2/6. Channel/method names identical in
  Tasks 4–5.
- **Review Focus:** all 5 items have owning-task tests (listed inline).
- **Proportion:** this plan is the spike only; Phases 1–6 are not
  transcribed here (see Plan Map) — writing them now would guess at
  FFI/MP3/budget answers this spike exists to produce.

## Plan Map (follow-on plans, written after Task 7)

1. **Phase 1 — Shared schema + parity harness:** `shared/presets.json`
   from `GENRE_PRESETS`, web imports it unchanged, Rust primitive
   golden tests. Independent of spike outcome except FFI choice.
2. **Phase 2 — Full Rust core:** all 14 presets literal port, vocal
   engine, master chain; exit = owner listening approval ×14 (D5).
   Requires Task 7 budgets + MP3 decision.
3. **Phase 3 — Flutter app:** §6.4 screens/decode/playback/export/
   share on the Phase 2 core; internal-testing track.
4. **Phase 4 — Web PWA/responsive:** spec §6.6. **Independent — can be
   planned and shipped in parallel with Phases 0–2.**
5. **Phase 5 — Serverless Gemini:** spec §6.5. **Independent — can be
   planned in parallel; Flutter base URL plugs in at Phase 3.**
6. **Phase 6 — Public launch:** spec §6.7 checklist execution.
