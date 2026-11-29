# Audio previews (for the human listening review)

Listen to these before judging the sound; nobody has listened to them yet (see [`../../docs/audio_listening_checklist.md`](../../docs/audio_listening_checklist.md)).

* `track_*.mp3` — one pass of each of the six music tracks (`menu`, `campaign`, `lab`, `tension`, `success`, `sting`; `track_menu` is the 4-bar opening build-up, one bar per physicist, followed by one pass of the 8-bar groove) and `sfx_*.mp3` — the 22 interface cues, **rendered offline** by the game's own synthesis code (`frontend/src/audio`, Chromium `OfflineAudioContext`) at the **default volumes** (master/music/effects/ambience 0.8). They are lossy MP3 (96 kbit/s) copies of the measured WAV files; the shipped game synthesizes the same voices live in the browser, nothing is sampled.
* Measured, not judged: peak, RMS, clipped samples, DC offset, loop seam and band energy are in [`../../results/phase5/audio_metrics_final.json`](../../results/phase5/audio_metrics_final.json) (menu track: peak −2.9 dBFS at default volumes, 0 clipped samples, loop seam step 0.007). Waveform analysis cannot say whether the music is pleasant, repetitive or distracting — that is what the listening review is for.
* To hear it in the game: open it, press **Turn sound on** (sound is off by default), then Settings → sound test.
* Regenerate: `cd frontend && npm run audio:build && node e2e/audio_analysis.cjs ../results/phase5/audio_metrics_final.json ../results/phase5/audio_previews` (about 6 minutes).
