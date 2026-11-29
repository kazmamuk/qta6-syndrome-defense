# Game design

QTA6 is a strategy game in which **every outcome is a quantum simulation result**, not a scripted number. The player is a quantum systems engineer in a fictional neon coastal city whose processors suffer different noise. District and mission names are provisional placeholders.

## Core loop

1. Receive a mission (story, learning objective, noise environment with provenance, resources, constraints, success conditions).
2. Inspect the hardware/circuit/lattice. 3. Choose a strategy and allocate resources (qubits, ancillas, shots, rounds, credits). 4. Execute: the chosen configuration's **actually simulated** result is shown. 5. Read the scientific analysis (conditions met/unmet, pedagogical score breakdown, four-level explanation). 6. Adapt, retry or replay; successful missions unlock the next ones.

The same mission supports several strategies; the best one depends on the noise and the budget (e.g. checks help at depth ≥ 3 and hurt at depth 2; ZNE loses to doing nothing at 2000 shots and wins at 40000; only d = 5 satisfies both the budget and the target in C6).

## World and districts

| District | Pillar | Scientific focus |
|---|---|---|
| Quantum Academy | tutorial | qubits, Pauli errors, measurement statistics, Bell correlations, repetition code |
| Neon Labs | detection | spacetime Pauli checks, ancillas, post-selection, fidelity vs acceptance, Clifford+T |
| Sunset Bay | mitigation | readout calibration, ZNE, shot allocation, bias–variance |
| Quantum Core | correction | syndromes, surface code, matching, boundaries, logical trap, distance, space-time decoding |
| Circuit Harbor | optimization | limited qubits, calibration drift, Pareto efficiency, shared budgets |
| Nexus Central | integrated | one shared budget for detection + mitigation + correction |

Quantum City is presented as an interactive 2D/2.5D SVG map with six districts (see [`art_direction.md`](art_direction.md)); the narrative layer, characters and the six-stage finale are described in [`narrative_design.md`](narrative_design.md). Counts of "meet all goals" are the actions that are both successful and affordable inside the mission budget ([`campaign_validation.md`](campaign_validation.md)).

## Missions (29)

| id | title | district | pillar | difficulty | kind | executed space |
|---|---|---|---|---|---|---|
| A1 | The First Qubit | academy | tutorial | beginner | experiment | 12 executed actions (5 meet all goals) |
| A2 | The Invisible Phase | academy | tutorial | beginner | experiment | 18 executed actions (9 meet all goals) |
| A3 | Entanglement Failure | academy | tutorial | beginner | experiment | 27 executed actions (15 meet all goals) |
| A4 | Protect the Message | academy | tutorial | beginner | repetition | 16 executed actions (7 meet all goals) |
| D1 | Sentinel Deployment | neon labs | detection | beginner | detection | 16 executed actions (14 meet all goals) |
| D2 | The Ancilla Budget | neon labs | detection | intermediate | detection | 16 executed actions (2 meet all goals) |
| D3 | Hidden Fault | neon labs | detection | intermediate | diagnosis | 1 diagnosis |
| D4 | T-Gate Crisis | neon labs | detection | advanced | detection | 32 executed actions (20 meet all goals) |
| D5 | Protection Paradox | neon labs | detection | intermediate | detection | 16 executed actions (1 meet all goals) |
| D6 | Fidelity Under Pressure | neon labs | detection | advanced | detection | 16 executed actions (1 meet all goals) |
| M1 | Corrupted Readout | sunset bay | mitigation | beginner | mitigation | 6 executed actions (3 meet all goals) |
| M2 | Shot Budget | sunset bay | mitigation | intermediate | mitigation | 6 executed actions (5 meet all goals) |
| M3 | Zero Noise | sunset bay | mitigation | intermediate | mitigation | 6 executed actions (4 meet all goals) |
| M4 | The Variance Trap | sunset bay | mitigation | advanced | mitigation | 12 executed actions (3 meet all goals) |
| M5 | Adaptive Calibration | sunset bay | mitigation | advanced | mitigation | 5 executed actions (3 meet all goals) |
| M6 | Precision Under Pressure | sunset bay | mitigation | advanced | mitigation | 48 executed actions (24 meet all goals) |
| C1 | Syndrome Initiation | quantum core | correction | beginner | repetition | 12 executed actions (7 meet all goals) |
| C2 | Surface Code Grid | quantum core | correction | beginner | decoding | 3 instances |
| C3 | Connect the Defects | quantum core | correction | intermediate | decoding | 3 instances |
| C4 | Boundary Escape | quantum core | correction | intermediate | decoding | 3 instances |
| C5 | The Logical Trap | quantum core | correction | intermediate | decoding | 2 instances |
| C6 | Distance Decision | quantum core | correction | advanced | distance | 3 executed actions (1 meet all goals) |
| C7 | Time Is a Resource | quantum core | correction | advanced | decoding | 2 instances |
| C8 | Human vs MWPM | quantum core | correction | advanced | decoding | 3 instances |
| O1 | Limited Qubits | circuit harbor | optimization | intermediate | optimization | 16 executed actions (3 meet all goals) |
| O2 | Calibration Drift | circuit harbor | optimization | advanced | drift | 24 executed actions (3 meet all goals) |
| O3 | Pareto Challenge | circuit harbor | optimization | advanced | optimization | 16 executed actions (9 meet all goals) |
| O4 | Resource Crisis | circuit harbor | optimization | advanced | joint | 192 executed actions (11 meet all goals) |
| N1 | City-Wide Blackout | nexus central | integrated | advanced | integrated | 768 executed actions (36 meet all goals) |

Every mission record contains id, district, difficulty, pillar, story, learning objective, noise profile (category + provenance), initial resources, allowed actions, constraints, success conditions, replay policy, provenance, unlock requirements and kind-specific scientific data (circuit/lattice, outcomes, reference strategies). Experiments (A1–A3) are interactive measurements, not quizzes: the player chooses basis and shot count under a shot budget and the success criterion is statistical (e.g. deviation > 5 σ or a 95 % Wilson half-width ≤ 0.02).

## Resource economy

Physical resources (qubits, ancillas, extra two-qubit gates, shots, qubit-rounds) come from the engine and are enforced by a `Ledger`. **Quantum credits are a fictional currency** priced by a transparent list (`game/economy.py`: ancilla 4, extra 2q gate 0.5, shot 0.002, qubit-round 0.1, physical qubit 0.5, calibration refresh 5); they are unrelated to IQM Resonance credits and are not physical constants. Unknown or negative resources are rejected; refunds are exactly-once; no purchases or gambling mechanics.

## Scoring (separate from science)

Scores are weighted sums of normalized components (`game/scoring.py`). Each component records the scientific value, weight, whether it is exact or statistical, and a note; the UI shows this table ("Why this score?"). Weights are **pedagogical game-design choices**. Detection scores include acceptance and resource terms so that high post-selected fidelity with near-zero acceptance is not rewarded; mitigation scores use repeated-trial MSE; correction scores separate validity, syndrome clearing and logical success; optimization scores include Pareto status and regret.

## Educational feedback

`game/feedback.py` generates messages from the measured numbers with deterministic rules (no LLM, no network): plain summary → scientific explanation → mathematical detail → pointer to `research/`. Examples: why a check was harmful (break-even), why variance rose, why a clean syndrome still fails (logical trap), why a candidate is Pareto-dominated.

## Progression, difficulty, persistence

Beginner → intermediate → advanced follow real scientific complexity (single-qubit statistics → repetition code → spacetime checks, T gates, temporal detection events, calibration uncertainty, shared budgets), not larger penalties. Missions are unlocked by prerequisites, replayable (fixed scenario seeds, alternative strategies), and progress is stored locally (`localStorage`, schema `qta6.save/1`, validated on load; corrupted data falls back to a fresh campaign). A difficulty selector highlights the chosen level.

## Scientific sandbox

The sandbox (menu → Sandbox) evaluates **live** detection, mitigation and correction configurations through the FastAPI backend with bounded inputs and shows provenance (experiment id, kind, runtime) and JSON export. Without the backend it states that it is unavailable; the campaign itself always works offline.

## Final polish (Phase 5, release)

Decisions made after playing the production build screen by screen (an automated, single-player inspection; **not** a human playtest):

* **Main menu.** One dominant action (*Play* or *Continue*), *Quick Demo* as the highlighted second action for judges, then *New campaign* (only with a save), *Sandbox* and *Settings*; the Codex, research mode and credits are text links on a scrim so they stay readable over the skyline on phones. No introductory paragraphs, badges or developer text.
* **Quick Demo composition.** A2 (tutorial: a simple error), D1 (detection: fidelity of kept shots against acceptance and cost), M2 (mitigation: a fixed shot budget split between calibration and signal), C3 (correction: a hand-decoded surface-code puzzle), C6 (resource decision: the code distance that fits a 60-qubit budget and a failure target), N1 (the integrated finale). C6 was kept as the optimization step on purpose: the Circuit Harbor missions (O1–O4) are strategy tables and reuse the detection workspace, which is the dropdown-style interaction the design avoids in a short demo. Progress is stored separately (`qta6.demo.save`), needs no campaign progress and never writes the campaign save.
* **Surface-code puzzle.** The correction controls (live defect count, status sentence, Undo, Clear, Submit, instance picker) sit beside the lattice instead of below the fold, so the board and the Submit button are visible together at 1280 × 800; a one-line instruction ("click circles to place errors that explain the pink alarms") sits above the board and the model description moved into Scientific details. Paths stay graph-valid, a cleared syndrome is still reported as *not yet a success*, and any correction in the right logical class is accepted.
* **Final mission.** Six stages with a step rail, nothing spent before the confirmation dialog, a review stage, and a status board whose condition texts are rendered through the math renderer (they once showed raw LaTeX). A feasible plan that misses a target gives *network still down* or *partial restoration*, advice, and an immediate retry with the full budget; both paths are played in real browsers (`frontend/e2e/n1_paths.cjs`).
* **Layout.** The mission HUD only sticks when there is room (not on phones, not on screens shorter than 560 px); sliders and selects are at least 44 px on touch or narrow screens.
* **Not changed on purpose.** Success conditions, resource budgets and every simulated number are untouched (the campaign data differ from the previous build only in the wording of the variance explanation: 0 numeric differences).

## Quantum Crisis: story, mini-games, progression

The campaign keeps its 29 missions, its unlock tree and every scientific result; a story frame and a play-style layer sit on top. The premise (a research centre whose computers fail, the critical processor NEXUS-1), the six wings, every mission's code name, operational objective, mini-game and live visuals, the star / Quantum XP / level / badge rules, the optional timed challenge and the Circuit Lab are documented in [`quantum_crisis_missions.md`](quantum_crisis_missions.md) (generated from the data by `scripts/make_mission_doc.py`). Source: `frontend/src/content/crisis.ts` (story), `src/progression.ts` (stars, XP, badges), `src/components/progress.tsx`, `BlochSphere.tsx`, `LiveHistogram.tsx`, `src/qsim.ts` and `src/screens/CircuitLab.tsx`.

## The opening (final release)

One cinematic opening replaces the old studio intro: a black screen and the GTU QOS GAMES logo (5 s), then four illustrated posters (Niels Bohr, Richard Feynman, John Stewart Bell, Peter Shor), one bar of a 90 BPM soundtrack each, a slow camera pan, LaTeX formulas, the QTA6 logo and a four-segment loading bar (0-25-50-75-100 %, the sequence's progress; the menu opens only when the real resources — campaign data, fonts, gameplay chunks, maths renderer — have finished), then the main menu — whose music is the same track's loop, so nothing restarts. It is skippable at once, silent until the player opts in, and has a still reduced-motion variant. Details and rationale: `art_direction.md` §5; legal and provenance notes for the portraits: `portrait_provenance.md`.
