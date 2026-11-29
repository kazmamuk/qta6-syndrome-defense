# Phase 5 — audio audit

Scope: a technical audit of the audio system that shipped at the end of Phase 4, the replacement built in Phase 5, and **objective measurements** of the new sound. Nothing here is a statement about how the music *sounds to a person*: **no human has listened to it** (see `audio_listening_checklist.md`), and the soundtrack is an algorithmic composition rendered by Web Audio synthesis — it is not the work of a human composer and has not been mastered by an audio engineer.

## 1. Findings in the Phase 4 audio system

| # | Finding | Evidence | Status |
|---|---|---|---|
| A1 | **The background music never played.** `startAmbient()` existed but nothing in the UI called it, so the "Music volume" slider controlled nothing audible. | `grep` of all call sites at commit 90c823e: only the definition and the context wrapper. | Fixed: music is now chosen by screen (`App.tsx`) and the engine plays one track at a time. |
| A2 | **Unmuting could leave the engine muted** while the toggle showed "on". `unlockAudio` re-applied the settings captured when the button was rendered (still `muted: true`) after the new setting had already been applied. | Reproduced by a regression test that fails on the old code (`tests/intro_audio.test.tsx`, "unmuting leaves the engine unmuted"). | Fixed with a ref to the latest settings. |
| A3 | No tab-visibility handling: a hidden tab kept its context and timers running. | code review | Fixed: the context is suspended while hidden and resumed when visible (browser-verified, §6). |
| A4 | No bound on simultaneous voices and no rate limit: a double event played the same sound twice; rapid events could create unbounded nodes. | code review | Fixed: same cue ignored within 40 ms; at most 48 live effect sources; bounded in tests. |
| A5 | Gain staging unmeasured; effects and chords summed at up to 0.25 each into a default compressor. | code review | Replaced by a measured chain (§5). |
| A6 | Intro required a click on a gate screen before anything happened. | `Intro.tsx` | Replaced: the intro starts at once; sound is an opt-in button (browsers only allow audio after a gesture, so it is never auto-played). |
| A7 | No separate ambience channel; no soundtrack beyond one pad loop. | code review | Added: Master / Music / Ambience / Effects channels, six tracks, 22 cues. |

Checked and found fine: one `AudioContext` for the page lifetime, closed on dispose; muted by default; master output capped at 0.6 of full scale; `webkitAudioContext` fallback; envelopes end at ~-80 dB before a source stops (no clicks at note ends).

## 2. Architecture

```
voices (oscillators, noise, biquad filters, feedback delay, generated-impulse reverb)
  → per-track rig → track bus (fade in/out, ducking)
  → Music | Ambience | Effects bus → Master (capped at 0.6) → DynamicsCompressor → output
```

* **One implementation for live and offline.** `voices.ts`, `tracks.ts`, `sfx.ts` take any `BaseAudioContext`; the live engine schedules with a 0.45 s look-ahead from a 90 ms timer, and the measurements below were taken with an `OfflineAudioContext` through the *same* mixer chain (`buildChain`).
* **One background track at a time.** Switching cross-fades (0.9 s); the old scheduler and sources are stopped; the same track requested twice is ignored; one-shot cues (success, sting) duck the music and restore it.
* **Lifecycle.** Muted by default and until a user gesture; mute stops the scheduler; hidden tab → `suspend()`; `dispose()` closes the context and removes every timer and listener; `stopAll()` silences effects and music immediately (used when the intro closes, so no intro sound can be heard over the menu).
* **Determinism.** Noise and humanisation use a seeded generator, so renders are reproducible.

## 3. Soundtrack (original, algorithmic)

Style: retro-futuristic synthwave, 72–108 BPM, recurring five-note motif "A C E D C" (transposed, resolved in C major for success). Written as code: chord tables, bass/arpeggio/drum patterns. No phrase of any existing piece is used; nothing resembles Rockstar/GTA music.

| track | use | description |
|---|---|---|
| Quantum City Nights (opening and main menu) | menu | **Replaced in the final opening phase** (see "Opening and menu groove" below): 90 BPM G-minor funk groove; 4-bar build-up played once with the opening, then an 8-bar loop under the menu. |
| Quantum City Drive (campaign) | campaign | Steadier and brighter in E minor: eighth-note bass, syncopated arpeggio, straight kick; the motif returns at bar 5 and as a counter-line. |
| Cold Room (laboratory ambience) | lab | Beatless laboratory ambience: wide slow pads, a low hum, a few sparse pentatonic plucks. |
| Blackout Protocol (final mission) | tension | Pulsing bass pedal, four-on-the-floor kick, rising arpeggio, a riser every eight bars, the motif low and staccato. |
| Network Restored (success) | success | The motif resolved into C major over a bright pad; ends on a held C. |
| Sting | sting | Rising sweep into a minor chord and the first three notes of the motif. No longer part of the opening; it remains in the Settings sound test. |

Music is chosen by screen: title and campaign-complete → menu theme; map, briefings and most missions → campaign; Neon Labs and Sunset Bay missions → laboratory ambience (Ambience channel); the final mission → tension; success → resolution cue; the opening joins the menu theme at the bar line matching the poster on screen when the player turns sound on (see below). Sound is **off by default**; the game is fully playable without it.

## 4. Effects

Restrained single tones; ordinary negative results get a soft falling figure (not an alarm). Rate-limited and voice-capped (§2). Names: click, select, confirm, back, invalid, missionStart, spend, execute, checkOn, syndrome, edge, undo, calibrated, expSuccess, expFail, unlock, success, failure, complete, tick, briefing, sting. They are wired to: menu/map/briefing buttons (select/confirm/back/missionStart), sentinel placement (checkOn/click/invalid at budget), decoder edge toggles and undo (edge/undo), mission execution (execute, spend, then expSuccess/expFail), refused actions (invalid), results (success/failure, unlock when something opens), campaign completion (complete).

## 5. Objective measurements

Method: Chromium 158.0.8127.36 `OfflineAudioContext`, 44.1 kHz stereo, the shipped mixer chain, default slider values (master/music/effects/ambience 0.8) and *all sliders at maximum*; loop tracks rendered for two passes. Reproduce: `cd frontend && npm run audio:analyze` (about 5 minutes). Raw data: `results/phase5/audio_metrics.json`.

Metrics: sample peak and RMS over the non-silent part (dBFS), clipped samples (|x| ≥ 0.999), DC offset, level of the last 50 ms (does it end in silence), largest sample-to-sample step relative to the 99.9th percentile of steps (a click would be far above 1; the largest value anywhere is 2.4), loop seam (step across the loop point relative to the same percentile), band energies and spectral centroid.

### Tracks

| track | bus | BPM | loop length | default: peak / active RMS (dBFS) | maximum sliders: peak / RMS | clipped samples | DC offset | tail level after the last note | loop seam: step vs p99.9 step |
|---|---|---|---|---|---|---|---|---|---|
| Quantum City Nights (opening + main menu; superseded Neon Skyline, which was 96 BPM, peak −4.7 / RMS −21.4) | music | 90 | 32.0 s (4-bar intro + 8-bar loop) | -2.9 / -21.0 | -2.1 / -17.5 | 0 | -1.9e-04 | -135 dBFS | 0.11 |
| Quantum City Drive (campaign) | music | 100 | 38.4 s | -6 / -20.6 | -3.2 / -17 | 0 | 2.2e-04 | -100.3 dBFS | 0.05 |
| Cold Room (laboratory ambience) | ambience | 72 | 40.0 s | -12.4 / -25.2 | -8.5 / -21.4 | 0 | 1.5e-06 | -120.5 dBFS | 0.25 |
| Blackout Protocol (final mission) | music | 108 | 35.6 s | -2.8 / -20.8 | -1.6 / -17.3 | 0 | 4.6e-04 | -112 dBFS | 0.24 |
| Network Restored (success) | music | 100 | 4.8 s | -10.6 / -22.4 | -6.7 / -18.7 | 0 | 2.4e-05 | -109.7 dBFS | n/a (one-shot) |
| Sting (sound test only) | sfx | 120 | 2.0 s | -8.3 / -26.9 | -4.6 / -23.3 | 0 | 9.4e-05 | -80.5 dBFS | n/a (one-shot) |

### Effects

| cue | length incl. tail | default: peak / active RMS (dBFS) | maximum sliders: peak (dBFS) | clipped | level after the cue |
|---|---|---|---|---|---|
| click | 2.3 s | -21.4 / -29.9 | -17.6 | 0 | -180 dBFS |
| select | 2.3 s | -19.2 / -28.3 | -15.4 | 0 | -180 dBFS |
| confirm | 2.3 s | -14.7 / -27.4 | -10.8 | 0 | -180 dBFS |
| back | 2.3 s | -17.3 / -29.7 | -13.4 | 0 | -180 dBFS |
| invalid | 2.3 s | -18.4 / -29 | -14.5 | 0 | -180 dBFS |
| missionStart | 2.3 s | -13.8 / -30.5 | -9.9 | 0 | -147.7 dBFS |
| spend | 2.3 s | -18.7 / -28.5 | -14.9 | 0 | -180 dBFS |
| execute | 2.3 s | -15.6 / -27.3 | -11.7 | 0 | -180 dBFS |
| checkOn | 2.3 s | -17 / -27 | -13.1 | 0 | -180 dBFS |
| syndrome | 2.3 s | -20.3 / -29.6 | -16.4 | 0 | -180 dBFS |
| edge | 2.3 s | -21.9 / -31.4 | -18 | 0 | -180 dBFS |
| undo | 2.3 s | -18.5 / -30.1 | -14.6 | 0 | -180 dBFS |
| calibrated | 2.3 s | -15.7 / -34.3 | -11.8 | 0 | -134.6 dBFS |
| expSuccess | 2.3 s | -14.1 / -26.2 | -10.2 | 0 | -180 dBFS |
| expFail | 2.3 s | -18 / -29.9 | -14.1 | 0 | -180 dBFS |
| unlock | 2.3 s | -14.9 / -32.6 | -11 | 0 | -132.6 dBFS |
| success | 8.1 s | -10.6 / -22.4 | -6.7 | 0 | -109.7 dBFS |
| failure | 3.1 s | -16 / -33.3 | -12.2 | 0 | -101.6 dBFS |
| complete | 4.1 s | -12.3 / -25.9 | -8.4 | 0 | -96.3 dBFS |
| tick | 2.3 s | -23.6 / -31 | -19.7 | 0 | -180 dBFS |
| briefing | 2.3 s | -16.3 / -28.7 | -12.4 | 0 | -180 dBFS |
| sting | 4.3 s | -8.3 / -26.9 | -4.6 | 0 | -80.5 dBFS |

### What these numbers show — and do not

* **No clipping anywhere**: 0 clipped samples across all 28 renders, even with every slider at maximum (highest sample peak -1.6 dBFS).
* **No clicks detected**: the largest step is at most 2.4× the 99.9th-percentile step; every loop seam is 0.25× or less of that percentile (a seam smaller than the typical step cannot be a discontinuity). The level *does* rise at the downbeat of the loop (bar 1 starts with kick and bass), by design.
* **No DC offset** to speak of (≤ 4.6e-04); every cue and track ends below -76 dBFS in its last 50 ms.
* Spectral centroid 171–276 Hz and most energy below 500 Hz: **the mix is bass-heavy and has little energy above 6 kHz** (menu theme: -26 dB in the 2–6 kHz band, -32 dB above 6 kHz relative to the total). Whether that is pleasant on laptop speakers is exactly what a human review must judge.
* Not measured: loudness in LUFS, perceptual quality, masking, speech/effects balance on real devices, loudness consistency between tracks beyond RMS (default RMS is -20.6 to -25.2 dBFS for loops; the laboratory ambience is intentionally quieter).

## 6. Lifecycle verification

Unit tests against a fake Web Audio API (`tests/audio.test.ts`, 23 tests; `tests/intro_audio.test.tsx`, 15): single context; muted by default and no scheduling while muted; one track at a time with cross-fade and no timer accumulation; the same track twice is ignored; mute stops music at once and unmute restores the wanted track; hidden tab suspends and visible resumes; dispose closes the context and leaves no timer; `stopAll` silences everything; duplicate cue within 40 ms dropped; voice count bounded over 400 requests; every voice a cue starts ends and is deregistered; every track's notes in range and within its stated length.

Real-browser audit (`e2e/audio.cjs`, counts oscillators created/ended and context state):

| engine | result |
|---|---|
| chromium 158.0.8127.36 | **pass**: one context; running clock; menu music runs; mute → no voices created, none alive; unmute resumes; hidden tab → suspended, visible → running; max 26 live voices over 12 samples; no page errors |
| firefox 155.0 | **not observable here**: AudioContext stayed suspended after the user gesture (no audio output device in this environment); lifecycle not observed |
| webkit 26.6 | **pass**: one context; running clock; menu music runs; mute → no voices created, none alive; unmute resumes; hidden tab → suspended, visible → running; max 25 live voices over 12 samples; no page errors |

"WebKit" is Playwright's WebKit build, not Safari. Firefox could not be verified because its headless build in this container has no audio output device (the context never leaves `suspended`); the audio code path is the same as the one verified in the other engines.

## 6b. Opening and menu groove (final cinematic opening)

The old menu theme was replaced by one original track that serves the opening and the menu. It is **not** derived from, sampled from or a recreation of any existing piece (including the game series that inspired the *format* of the loading screens); it is written as code like the other tracks.

* **Style and tempo:** 90 BPM, G minor, 90s West-Coast-hip-hop / early-2000s-game-intro inspired in genre vocabulary only (swung boom-bap drums, a deep syncopated bass with an 808-style sub, funk synth stabs on off-beats, warm pads, a small whistle-like lead). Harmony: a G minor-9 / E♭ major-9 / D7♭9 vamp (one bar of C minor-9 in the last loop cycle); the bass line, drum pattern and the four-note whistle phrase are original material written as code, and no melody, bass line, chord sequence or drum pattern of any existing piece is used.
* **Structure (12 bars, 32 s):** bars 1–4 are the **opening build-up played once**, one layer per poster: Bohr — pad and sub; Feynman — plus funk stabs, hats and a soft kick on beats 1 and 3; Bell — plus the drums (kick, snare, clap) and the bass line; Shor — a stab/bass break with a rising snare fill into the drop. Bars 5–12 are the **8-bar loop** that continues under the main menu (the drop is a kick and open hat on the first beat of bar 5; the whistle phrase enters there and is answered on bar 9). `Track.loopFrom = 4` (zero-based), so a loop repeat jumps to bar 5, never back to the build-up. A riser leads into every bar line of the build-up.
* **Hand-off without a restart:** the opening joins the track at the bar line that matches the poster on screen (`setMusic("menu", {bar, delay})`); finishing or skipping the opening calls `advanceMusic()`, which keeps the same track playing and, if the intro is still ahead, jumps to bar 4 at the next bar line. `setMusic` for an already-playing track never restarts it, and the screen-music effect does nothing while the opening is up. If the player turns sound on after the opening has ended, the loop simply starts. Sound stays opt-in (browser autoplay rules): no audio plays before a button press.
* **Controls:** the opening has its own Turn sound on / Mute button and a volume slider bound to the master volume (persisted, shared with Settings); the master gain is capped at 0.6; mute fades the master gain and stops the scheduler (0 voices); one `AudioContext`; the scheduler, buses and listeners are disposed with the engine.
* **Measured offline** (Chromium 158 `OfflineAudioContext`, `results/phase5/audio_metrics_final.json`): peak −2.9 dBFS at default volumes (−2.1 dBFS at maximum sliders), 0 clipped samples, DC offset −1.9×10⁻⁴, **loop seam step 0.007 (0.11 × the 99.9th-percentile step: no click at the repeat)**, build-up bars at −23.5 / −24.1 / −20.9 / −21.0 dBFS RMS and the first loop bar at −20.1 dBFS (so the drop is 0.9 dB louder than the last build-up bar: a lift, not a jump), join step at the drop 0.028 (0.43 × p99.9), tail −135 dBFS. The second build-up bar is 0.6 dB quieter than the first (the stabs and hats come in while the sub steps back); the level never dips by more than that. The largest sample step of the render is the kick at the loop restart (3 × p99.9), a drum transient and not a seam artifact.
* **Unit tests** (`tests/audio.test.ts`, "opening groove" group): the track's structure, loop scheduling, start bar/delay, no restart when the same track is requested again, `advanceToLoop` wrapping to bar 5 (zero-based 4), mute and dispose. Browser lifecycle (Chromium, WebKit): one context, no restart gap at the opening → menu hand-off (about 0.5 s of scheduler latency at most), mute → 0 voices, volume persisted. **Firefox could not be observed** (no audio device in the container).
* **Not established:** that it sounds good. Whether the bass is too heavy, the stabs too busy, the groove fitting the physicists' pace, or the transition feeling smooth is a human listening question (`audio_listening_checklist.md`).

## 7. Preview assets

`npm run audio:analyze` can also write 22.05 kHz mono WAV previews of every track and cue (`node e2e/audio_analysis.cjs ../results/phase5/audio_metrics.json ../results/phase5/audio_previews`, about 11 MB, git-ignored). In the game, **Settings → Sound test and soundtrack notes** plays each track (loop preview with Stop) and each effect live.

## 8. Remaining work (needs people)

* Human listening review of every track and cue on laptop speakers and headphones — `audio_listening_checklist.md`.
* Decide whether the bass-heavy balance and the loudness of effects relative to music suit the intended devices.
* Optional: replace the algorithmic music with a human-composed score; the engine plays any track that implements the `Track` interface.

## Final release verification (28 November 2026)

The soundtrack and cues were **not changed** in the release phase (the menu theme was replaced afterwards by the opening groove, §6b); the earlier corrections were re-verified rather than assumed. The numbers below are those of the release phase; the menu-track figures are superseded by §6b.

* **Re-measured offline** (Chromium 158 `OfflineAudioContext`, 361 s render, `results/phase5/audio_metrics_final.json`): 1,255 measured values compared with the earlier measurement — **11 differences, all floating-point noise below 1e-6** (the measurement is reproducible). Examples: menu track peak −4.7 dBFS at default volumes and −2.6 dBFS at maximum, 0 clipped samples, DC offset about −2×10⁻⁴, loop seam step 0.0119 (0.23 × the 99.9th-percentile step, i.e. no click at the loop join); **0 clipped samples across all six tracks and 22 cues at default and at maximum volumes; the loudest peak anywhere is −1.6 dBFS.** The master channel is capped (0.6) and passes a limiting compressor, so no combination of sliders exceeded full scale in the measurement.
* **Lifecycle re-verified in real engines** inside the clean-room run: no `AudioContext` before opt-in, the intro runs on the audio clock, mute creates 0 voices, unmute resumes (the old stale-closure bug stays fixed — regression test fails on the old code), a hidden tab suspends and a visible tab resumes, exactly one context — **Chromium and WebKit pass every assertion; Firefox could not be observed** (no audio device: the context stays suspended; recorded as unverifiable, not as a pass). Unit tests cover the same lifecycle with a fake Web Audio implementation: master/music/effects volume, mute and persistence, track switching, intro and mission cleanup.
* **Music-initialization fix stays effective:** music is chosen by screen and a single track plays at a time (`tests/audio.test.ts`; the browser lifecycle suite observes menu-music voices being scheduled after opt-in: 6 per 3 s in the menu).
* **Previews for the team:** [`../submission/audio_previews/`](../submission/audio_previews) (six tracks, 22 cues, MP3 from the offline renders).
* **Still pending (human review):** whether any of it sounds good, balanced, repetitive or distracting, and whether the music stays below the feedback cues in practice. Waveform analysis does not establish that.
