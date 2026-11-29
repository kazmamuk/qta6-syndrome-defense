# Syndrome Defense: learning quantum error detection, mitigation and correction by playing one loop

**Team:** [team names] · **Track:** Beyond · **Challenge:** McGill University, *Gamifying Quantum Error Detection, Mitigation and Correction* · QuantumGrad Qiskit Fall Fest 2026

## Abstract

Syndrome Defense is a browser game in which the player protects the data qubits of a rotated surface code. Errors are hidden. The player sees only the stabilizer checks that light up (the syndrome) and fixes qubits by clicking them before an error chain crosses the code. At every checkpoint a Union-Find decoder that we implemented judges the result. Every number in the game is computed live in the browser; nothing is replayed from stored results. A six-district campaign adds one idea per district (hidden errors, detection, mitigation, code size and threshold, resource limits, leakage). An Endless mode and a three-minute Quick Demo complete it. We checked the model against a Qiskit Aer stabilizer simulation (330 000 shots, 0 syndrome mismatches). The game reproduces a real result: once the noise is high enough, a bigger code is worse than a smaller one.

## The challenge and our idea

The challenge asks for a game that teaches error detection, mitigation and correction. These are usually presented as separate topics. In practice they are parts of one job: you measure, you decide whether to trust what you measured, and you fix what you believe is broken. Our idea is to let the player do that one job and to introduce each pillar as a new difficulty in it:

- **Detection:** you cannot see errors, only the checks they trigger. You may also watch single qubits and throw away a round that looks bad.
- **Mitigation:** the lights themselves can lie (readout errors). You learn to trust a light only if it persists, or to measure again.
- **Correction:** you choose the code size and learn why a bigger code helps only below a threshold.

## The game

**Core loop.** A grid of qubits is hit by hidden errors every round. A tile lights up when an odd number of its corner qubits are broken, so a chain of errors lights only its two ends, and a chain that crosses the whole code lights nothing and corrupts the data. The player clicks qubits to fix them. Every six rounds a checkpoint runs the decoder on what remains and checks whether the remaining error is a logical operator. If it is, the player loses a heart. An animation shows the decoder at work: lit tiles seed clusters, clusters grow and merge, and a path is fixed inside each one.

**The six districts.** Each adds one new idea to the previous ones.

| # | District | Pillar | New idea | New tool |
|---|---|---|---|---|
| 1 | Quantum Academy | basics | Hidden errors; chains light only their ends (d = 3, slow clock) | Decoder hint |
| 2 | Neon Labs | detection | Alarm on one watched qubit; throw a bad round away | Sentinel, Discard round |
| 3 | Sunset Bay | mitigation | Fake or missing lights from readout errors | Re-measure |
| 4 | Quantum Core | correction | Code size 3, 5 or 7; threshold; phase flips | Decoupling shield |
| 5 | Circuit Harbor | resources | A hidden hot qubit; cosmic-ray bursts; every tool costs credits | Calibrate |
| 6 | Nexus Central | final | Everything together, plus leakage | Reset |

**Tools and shop.** Between waves the player buys tools with the credits earned and carries up to three (keys 1, 2, 3). Each district gives up to three stars. Each tool stands for a real technique (see the mechanics table below).

**Endless mode** is the original 8-wave game with Easy, Normal and Expert difficulty. **Quick Demo** is a guided tour of about three minutes for a first-time player. Circuit Lab (an exact two-qubit simulator with drag-and-drop gates), a plain-language Codex (including a Union-Find page), Settings and Credits are also included.

## Scientific model

**Code and noise.** We use a rotated surface code of distance d = 3, 5 or 7 under code-capacity noise: independent bit flips (and, in some waves, phase flips) on the data qubits. A checkpoint interval has K = 6 rounds and a stated effective error rate p_eff. The per-round flip probability is chosen so that the interval has exactly that rate:

p_t = (1 − (1 − 2 p_eff)^(1/6)) / 2.

The checkpoint is an idealised perfect readout of the data qubits, as in a memory experiment. The code is then re-encoded, so each interval is an independent trial.

**Decoder.** We wrote a Union-Find decoder after Delfosse and Nickerson (*Quantum* 5, 595, 2021): clusters grow by half-edges around lit checks and merge, and a peeling step then picks the correction inside each cluster (`frontend/src/defense/code.ts`). One simplification: both opposite boundaries are merged into one virtual boundary node. An independent review estimated that at d = 3 this turns 24 of the 36 weight-2 errors into failures, against 21 for single-boundary Union-Find and 18 for matching. We kept the validated implementation and document the difference.

**Three fair frames.** Every error is applied identically to three frames, so the comparison is fair:

1. *The player*, who acts as they like.
2. *The computer alone*, which decodes every round. When lights can lie it sees the same noisy lights as the player and acts only on lights present in two consecutive rounds (a two-round persistence filter). It does not use the player's Re-measure.
3. *Waited*, where nobody acts until the checkpoint and the decoder runs once. This is the regime that the Qiskit numbers describe.

The end screen compares the player's failure rate per wave with the computer and with the Qiskit curves.

## Campaign mechanics and their real counterparts

| Mechanic | Game rule | Real effect or technique | Simplification we make |
|---|---|---|---|
| Fake lights | Each round each check shows the wrong value with probability q (Sunset Bay: 0.06), with a fresh mask every round | Readout errors; repeated checks decoded in space and time | Only the displayed syndrome is noisy; the checkpoint readout is perfect; no full space-time decoding graph |
| Re-measure | True lights for 2 rounds | Repeat the measurement and take the persistent value | Clean view instead of a simulated majority vote |
| Discard round | Throw away the current round and re-encode | Post-selection, paid for by acceptance rate | Limited by item count, not by a measured acceptance |
| Sentinel | A watched qubit flashes when hit, with the error type; up to 3 per wave | Heralded error detection (erasure qubits) | Real heralding gives the location, not the Pauli type. Flag qubits (Chao and Reichardt 2018) are a different technique that catches faults spreading through gates |
| Decoupling shield | Phase-flip rate halved for 6 rounds | Dynamical decoupling suppresses slow dephasing (Viola and Lloyd 1998) | A fixed factor on memoryless noise; a teaching abstraction |
| Hot qubit + Calibrate | One hidden qubit with its error rate multiplied by 5; Calibrate finds and resets it | A defective or drifting qubit, for example one coupled to a two-level defect | One qubit, one fixed multiplier |
| Cosmic-ray burst | A 3×3 patch flips with probability ½, two rounds after a warning | Correlated bursts from cosmic rays (McEwen et al., *Nat. Phys.* 18, 107, 2022) | Real bursts come with no warning and cover more of the chip; the warning is a game aid |
| Leakage + Reset | A leaked qubit gets a random X and Z every round until reset; at most one at a time | Leakage out of the qubit subspace, removed by reset or leakage reduction (McEwen et al., *Nat. Commun.* 12, 1761, 2021) | Real leakage is hidden and spreads through gates; the grey colour is a game aid |

## Validation

- **Qiskit Aer sweep.** We built the Z-memory syndrome-extraction circuit (data qubits, one ancilla per Z-plaquette, CNOTs, Z measurement) in Qiskit with bit-flip noise and ran it on Aer's stabilizer simulator for d = 3, 5, 7 and 11 values of p from 0.01 to 0.20, with 10 000 shots per point and 330 000 in total. The syndrome was decoded by a Python port of our decoder. There were **0 syndrome mismatches** against the parity recomputed from the data bits, and the measured flip rate matched p at every point. The TypeScript decoder agreed statistically with the Python one at the 5 points we checked. Script: `scripts/defense_qiskit_validation.py`; report: `docs/defense_mode_validation.md`.
- **Unit tests.** They cover the stabilizer algebra and logical operators, the decoder clearing every syndrome and correcting every error of weight ≤ (d − 1)/2, threshold behaviour, every campaign mechanic (37 mechanics tests) and the shop.
- **Balance simulation.** A bot cleaned the lights it saw with Union-Find every 1, 2 or 3 rounds, used no tools, and played 60 seeds per setting. With the smallest allowed code its win rates were 100 % in the first three districts, 95–98 % in Quantum Core, 88–92 % in Circuit Harbor, and 58 %, 68 % and 75 % in Nexus Central (acting every 1, 2 and 3 rounds). The last district is meant to need the tools.
- **Browser layout audit.** Every screen is checked at 390, 768, 1280 and 1920 px width, together with end-to-end gameplay, keyboard-use and accessibility scripts.
- **Independent review.** Google Gemini did a read-only scientific review (29 Nov 2026). Its valid findings were fixed: the computer-alone baseline, the cosmic-ray timing, the hot-qubit rate scaling, the leakage timing, the discard reset, shield carry-over, no healing in practice mode, and the wording of the sentinel, cosmic warning and leakage.

## Results and what the player learns

- **Threshold.** At low p a larger code is better. At p = 0.05 the failure rates are 0.0508 (d = 3), 0.0295 (d = 5) and 0.0240 (d = 7); at p = 0.11 they are 0.1656, 0.1643 and 0.1919. The d = 7 and d = 3 curves cross between p = 0.08 and 0.11 (about 0.093 by interpolation), consistent with the published Union-Find code-capacity threshold of about 9.9 %. This is a finite-size crossing, and we do not claim a threshold value. For the "wait until the check" strategy, above roughly 8–11 % a bigger code is worse, and the code-size chooser in the game shows this.
- **Measuring every round.** If the player fixes lights every round, the same errors are spread over six rounds and each round sees about p/6, which is well below threshold. Frequent measurement is what makes error correction work.
- **Acting on every round is worse when lights can lie.** In the balance simulation of Sunset Bay with d = 5, the bot that acts every round keeps 1.0 star on average and the bot that acts every third round keeps 2.0.
- **Union-Find is not optimal.** At d = 3 it beats an unprotected qubit only below about p = 5 % (at p = 0.02: 0.0086 against 0.02). The game shows this instead of hiding it.

## Limitations and future work

- Code-capacity noise only. Readout errors change only what the player sees; we do not decode in space and time, and there is no circuit-level or correlated gate noise in the base model.
- Campaign mechanics are teaching models with fixed parameters, not calibrated device noise.
- The Qiskit validation covers bit-flip noise for one round; phase flips rely on the symmetry of the code.
- No quantum-hardware run, no human playtest and no screen-reader test have been done. No licence has been chosen.
- Future work: space-time (3D) decoding with measurement errors, comparison with minimum-weight matching, circuit-level noise, a classroom playtest.

The repository also keeps an earlier Python engine (`src/qta6`: Qiskit, Stim, PyMatching). It is background only and is not used by the game.

## AI assistance

AI coding assistants wrote the code, tests, documentation, procedural artwork and audio. The Syndrome Defense game and campaign were written on 28–29 Nov 2026 by Claude Code (Claude Opus 5.5) as coordinator, with sub-agents on Claude Opus 5.5 and Claude Sonnet 5.5. Google Gemini did read-only reviews. A team member directed the work: chose the direction, reported defects found while playing, chose features and decides what is submitted. No number was typed by hand; all come from running the code. [The team must add what each member actually did.]

## References

1. N. Delfosse and N. H. Nickerson, "Almost-linear time decoding algorithm for topological codes", *Quantum* 5, 595 (2021).
2. A. G. Fowler, M. Mariantoni, J. M. Martinis and A. N. Cleland, "Surface codes: Towards practical large-scale quantum computation", *Phys. Rev. A* 86, 032324 (2012).
3. M. McEwen et al., "Resolving catastrophic error bursts from cosmic rays in large arrays of superconducting qubits", *Nat. Phys.* 18, 107 (2022).
4. R. Chao and B. W. Reichardt, "Quantum error correction with only two extra qubits", *Phys. Rev. Lett.* 121, 050502 (2018) (flag qubits, cited only for contrast).
5. L. Viola and S. Lloyd, "Dynamical suppression of decoherence in two-state quantum systems", *Phys. Rev. A* 58, 2733 (1998).
6. M. McEwen et al., "Removing leakage-induced correlated errors in superconducting quantum error correction", *Nat. Commun.* 12, 1761 (2021).
7. Qiskit and Qiskit Aer, <https://qiskit.org>.
