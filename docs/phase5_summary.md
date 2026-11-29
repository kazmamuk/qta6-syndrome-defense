# Phase 5 — summary (start here)

Phase 5 made QTA6 easier to play, scientifically more trustworthy, visually and audibly coherent, and releasable. This page says what changed, what was verified (with pointers to the evidence) and what is still open. Every status word has one meaning: **verified** = a log or file shows it; **partially verified** = the missing part is named; **requires human review** / **requires owner action** = nobody can do it from a code session; **deferred** = deliberately not done.

## What changed

| Area | Change | Evidence |
|---|---|---|
| Information design | Game view / Scientific details / Quantum Codex; simplified menu, map, mission screens and N1 stepper; **Quick Demo** (six guided missions, separate save) | `phase5_ux_review.md`, `game_design.md` |
| Final polish (this release) | surface-code controls beside the board with a one-line instruction; Quick Demo highlighted on the menu; HUD only sticks when there is room; larger touch targets in Settings; footer links on a scrim | `game_design.md`, bug register P5-15, P5-17 |
| Mathematics | KaTeX (lazy, offline, MathML + hidden visual layer); 44,742 strings scanned, 5,432 with maths, 167 formulas; **raw LaTeX in the N1 status board found and fixed**; every mission screen now scanned | `phase5_math_rendering_audit.md`, P5-20 |
| Science text | Richardson variance statement corrected in 1,184 explanations; wording now names its comparison and gives the fixed-budget factor k·Σγ² (5; 501/32; 35/8) | claims register B3, B3b |
| Audio | original synthesized soundtrack and 22 cues; music-never-played and unmute bugs fixed; offline waveform measurements | `phase5_audio_audit.md`, P5-02, P5-03 |
| Reliability | API hardened (NaN/Infinity, 413, concurrency 503) with 39 tests and a load test; flaky Windows tests fixed at the root; no `/api/` request unless the Sandbox opens | P5-04…P5-06, P5-19 |
| Performance | throttled mobile-like start 3.19 s → 1.44–1.80 s; entry bundle 126 → 107 kB gzip | `phase5_performance.md` |
| Science extensions | probabilistic error cancellation, Pauli twirling, exact decoder comparison — validated, optional, not in the game | `phase5_scientific_extensions.md` |
| Release | executed notebook, static archive (reproducible SHA-256), write-up (PDF), six-slide deck, scripted demo recording, submission instructions | `phase5_release_validation.md`, `../submission/` |

## Verified results (clean room, commit `428858d`)

Fresh clone → virtualenv from the lock file → `pytest` **282 passed** → smoke benchmark → schema-validated export → notebook executed → `npm ci` → type check → Vitest **190 passed** → build → **10 browser suites in each of Chromium 158, Firefox 155 and WebKit 26.6** (all 29 missions, Quick Demo, N1 success and failure paths, mathematics, keyboard, 200 layouts, 34 axe scans, accessibility tree, audio, sub-path) → archive. GitHub Actions for the last code commit: **7/7 jobs green** (Linux Python + notebook, frontend, three browsers, Windows and macOS smoke). Details and the two red CI runs that were fixed: [`phase5_release_validation.md`](phase5_release_validation.md), [`phase5_browser_validation.md`](phase5_browser_validation.md).

## Open, by kind

| Kind | Items |
|---|---|
| **Requires repository-owner action** | enable GitHub Pages (live URL does not exist); choose a licence; keep the repository public |
| **Requires human review** | playtest ([protocol](human_playtest_protocol.md)); listen to the soundtrack ([checklist](audio_listening_checklist.md)); screen-reader, phone and Safari checks ([accessibility](phase5_accessibility.md)); scientific review of the [claims register](scientific_claims_register.md); the team's real contributions in the README; every member's IQM Resonance account |
| **Partially verified** | audio (waveforms measured, never heard; Firefox lifecycle unobservable without an audio device); accessibility (automated and structural only, no WCAG claim); the live Sandbox with the API in a browser |
| **Deferred optional research** | dynamical decoupling, PNA/SLC, tensor-network and union-find decoding, correlated noise, extended benchmark profile, PWA/offline installability |
| **Attempted and blocked** | GitHub Pages enablement and release publication (repository-settings writes are refused to the session); TeX compilation (no TeX engine) |

## Where to go next

[`../submission/SUBMIT_THIS.md`](../submission/SUBMIT_THIS.md) (what to enter in the form) · [`../README.md`](../README.md) · [`submission_checklist.md`](submission_checklist.md) · [`phase5_outstanding_work.md`](phase5_outstanding_work.md) · [`phase5_bug_register.md`](phase5_bug_register.md) (21 defects with root causes and guards) · [`known_limitations.md`](known_limitations.md).
