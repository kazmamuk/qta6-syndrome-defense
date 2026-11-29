# Known limitations

An honest list of what Syndrome Defense does not do or does only partially. The game is a teaching tool, not a device simulator.

## Scientific scope

* **Code-capacity noise only.** Independent X and Z errors on the data qubits (not depolarizing), perfect final readout at each checkpoint, no circuit-level noise, no correlated gate noise.
* **No decoding in space and time.** Readout errors in the campaign (fake lights) change only what the player and the computer-alone baseline see. The checkpoint readout is perfect, and we do not build the phenomenological (space-time) decoding graph. The computer-alone baseline under fake lights uses a simple two-round persistence filter.
* **Unweighted Union-Find** (half-edge growth plus peeling). It is fast but not optimal. At d = 3 it beats an unprotected qubit only below p ≈ 5 % per checkpoint (measured; see `defense_mode_validation.md`), and the game shows this comparison. Both opposite boundaries are merged into one virtual boundary node, which differs from Delfosse and Nickerson: at d = 3 this turns 24 of the 36 weight-2 errors into failures, against 21 for single-boundary Union-Find and 18 for matching (an independent estimate).
* **The d = 7 vs d = 3 crossing (p ≈ 0.08–0.11) is a finite-size crossing** from 10 000 shots per point. It is not a threshold estimate.
* **The Qiskit Aer validation** simulates the bit-flip syndrome-extraction circuit for one round with a stabilizer simulator. Phase flips are covered by the symmetry of the code, not simulated separately. Its rates are per error type; with both bit and phase flips active a checkpoint fails with 1 − (1 − P_L)². They describe decoding once at the checkpoint. A player who fixes lights every round faces about p/6 per round, and the in-game text says so.
* **No quantum-hardware run.** All noise is synthetic; see `hardware_readiness.md`.

## Campaign mechanics

The mechanics are teaching models with fixed parameters, not calibrated device noise (full table in `defense_campaign.md`):

* **Re-measure** is a clean view for 2 rounds, not a simulated majority vote.
* **Discard round** is limited by the number of items, not by a measured acceptance rate.
* **Sentinel** also reveals the error type; real heralding gives only the location.
* **Decoupling shield** halves the phase-flip rate by a fixed factor on memoryless noise, where real decoupling would not help.
* **Hot qubit** is a single qubit with a fixed 5x rate multiplier.
* **Cosmic-ray burst** comes with a warning and covers a 3x3 patch for one event; real bursts have no warning, spread over much of the chip and last many cycles.
* **Leakage** is shown (grey qubit) and modelled as fully depolarizing in the code space, with at most one leaked qubit at a time; real leakage is hidden and spreads through gates.
* Difficulty, scoring, credits and star thresholds are design choices. The balance numbers come from a simple bot player (60 seeds per setting), not from people.

## Game and testing

* **No human playtest.** Gameplay was exercised by automated drivers and a bot, which is not a user study. "You vs Union-Find" counts are per player session.
* **No screen-reader, switch or voice-control test**, and no physical-device test. Layout is checked at 390, 768, 1280 and 1920 px in Chromium (Playwright); this is not formal WCAG conformance.
* Artwork is procedural SVG and audio is synthesised in the browser. The audio has been measured by scripts but not listened to by a person.
* Characters, setting and dialogue are fiction, in English only.
* Chromium is the main tested browser. There is no service worker (not an installable PWA).

## Packaging

* The portable zip needs a local static server (`python -m http.server`); opening `index.html` from disk does not work. The zip is rebuilt from the final source before submission.
* The public repository `https://github.com/kazmamuk/qta6-syndrome-defense` is planned and not yet published.
* **No licence has been chosen.** Until the owner adds one, all rights are reserved.
* The earlier Python engine (`src/qta6`) and its documents in `docs/` (benchmarks, phase reports) describe the earlier prototype. They are kept as background and are not used by the game.
