# QTA6 — Quantum City

**An interactive quantum strategy game.** You are an engineer in a fictional coastal city whose quantum network is failing. Choose *how* to **detect**, **mitigate** and **correct** errors under limited qubits, shots and credits. Every outcome comes from a simulation run by the project's scientific engine (Qiskit, Aer, `qiskit-paulice`, Stim, PyMatching) — including the strategies that fail.

QuantumGrad Qiskit Fall Fest 2026 · **Beyond** track · McGill University challenge *Gamifying Quantum Error Detection, Mitigation and Correction*.

![QTA6 opening: the Niels Bohr poster with LaTeX formulas, the four-segment loading bar and the QTA6 logo](docs/screenshots/phase5/01_opening_1_bohr.webp)

## Play QTA6

| Way to play | Link / command | Status |
|---|---|---|
| **Live game** (GitHub Pages) | `https://emreq3.github.io/quantumgrad/` | **Not deployed yet** — a repository owner must enable Pages once (`submission/SUBMIT_THIS.md` §3). No claim is made that this URL works until then. |
| **Portable release** (no install) | [`submission/release/QTA6-v1.0-static.zip`](submission/release) — unzip, then `python3 -m http.server 8080` in the folder and open <http://localhost:8080/> (Windows: `py -m http.server 8080`) | built and verified from an empty directory in Chromium, Firefox and WebKit |
| **Portable release with Syndrome Defense** (no install) | [`submission/release_defense/QTA6-v1.0-static.zip`](submission/release_defense) — unzip, then `py -m http.server 8080` in the folder and open <http://localhost:8080/> | built from this version and smoke-tested from an empty folder in Chromium (Syndrome Defense opens, Qiskit data loads, the clock runs, no page errors) |
| **From source** (two commands after install) | `cd frontend && npm ci && npm run build && npm run preview` → <http://127.0.0.1:4173> | verified in CI and in a clean clone |
| **Runnable notebook** (the engine, no browser) | [`notebooks/qta6_scientific_demo.ipynb`](notebooks/qta6_scientific_demo.ipynb) — executed, outputs stored | executed from start to finish in CI and in a clean clone |
| **Demo recording** (scripted, silent, captioned) | [`submission/demo/QTA6_demo.mp4`](submission/demo/QTA6_demo.mp4) — 1 min 44 s of the real game | a screen recording of the running build, not a human playthrough |

The game needs **no server and no Python**: the campaign's simulation results were precomputed by the Python engine and are replayed in the browser (the interface says so). The game opens with a short illustrated sequence about four physicists (Bohr, Feynman, Bell, Shor) — press any key or tap to skip, sound is off until you turn it on. Press **Quick Demo** on the title screen for a guided path through six missions.

## NEW — Syndrome Defense (real-time decoding)

The campaign replays precomputed results. **Syndrome Defense** is the opposite: a real-time arcade mode in which **every number is computed live in the browser** (main menu → *Syndrome Defense*).

* **You see what a real decoder sees.** Bit flips (and, from wave 4, phase flips) hit the data qubits of a rotated surface code every round, but the errors are **hidden**: only the stabilizer checks that touch an odd number of errors light up. Click qubits to fix them; a chain of errors lights only its two ends.
* **Checkpoints are judged by a Union-Find decoder we implemented** (Delfosse & Nickerson 2021; growth by half-edges + peeling, [`frontend/src/defense/code.ts`](frontend/src/defense/code.ts)). Every few rounds it grows clusters from the lights you left (animated on screen), fixes them, and checks whether the residual is a logical operator. If so, you lose a shield.
* **You vs Union-Find, on equal terms.** Each checkpoint also replays *exactly the same errors* through the decoder alone, given the same information as the player (it looks at the lights every round). The game tells you whether your corrections beat the algorithm, or whether they completed an error chain it would have avoided.
* **Threshold as a gameplay decision.** Before each wave you pick the code distance d = 3, 5 or 7. The chooser shows the chance of losing a heart *if nobody fixes anything until the check* (one decoding round at the checkpoint's error rate p). Those rates come from a Qiskit Aer simulation of the syndrome-extraction circuit, decoded with the same algorithm ([`scripts/defense_qiskit_validation.py`](scripts/defense_qiskit_validation.py), [`docs/defense_mode_validation.md`](docs/defense_mode_validation.md)). In that regime a bigger code becomes **worse** above p ≈ 0.08–0.11. Fixing lights every round splits the same errors over six rounds (≈ p/6 each), which keeps you below threshold in every wave: the game's lesson is that measuring often is what makes error correction work.
* **Made to be understood.** A 5-step tutorial (one error → a chain lights only its ends → an edge error lights one tile → an invisible edge-to-edge chain is how you lose → play), hover highlights that show which tiles watch a qubit, labelled danger edges, red hidden errors after every check, a red line through the chain that broke the data, undo, and plain-language text throughout.
* **Watch the decoder think.** The checkpoint animation can be paused and stepped forwards/backwards (◀ ▶ ⟲) to explain Union-Find live.
* **You vs the algorithm.** The end screen plots your failure rate per wave against the Qiskit Aer curves and against the computer fixing the same errors every round.
* **Difficulty and flow:** Easy (bit flips only, slower), Normal, Expert (phase flips from wave 2, faster); clean-streak bonus; change the code size at any time (costs points mid-round); sound cues for new and cleared lights. Reachable from the main menu, from the Quantum Core district of the campaign, and from a Union-Find page in the Quantum Codex. `?wave=N` starts at wave N.
* **Model, stated plainly:** code-capacity noise (independent X/Z errors on data qubits, perfect stabilizer measurements). Measurement errors and circuit-level noise are not modelled in this mode.

Tests: `frontend/tests/defense_code.test.ts` (stabilizer algebra, logical operators, decoder always clears the syndrome, corrects every weight ≤ (d−1)/2 error, threshold behaviour) and `frontend/tests/defense_game.test.ts` (noise schedule, checkpoints, scoring, counterfactual).

| | |
|---|---|
| ![Choose the code distance with Qiskit-measured failure rates](docs/screenshots/defense/02_choose_distance.png) | ![Checkpoint: Union-Find grows clusters from the lit checks](docs/screenshots/defense/04_union_find_checkpoint.png) |
| ![Above threshold: no code size beats an unprotected qubit](docs/screenshots/defense/05_above_threshold.png) | ![Phase-flip wave: pink checks see Z errors (practice mode shows the hidden errors)](docs/screenshots/defense/06_phase_flips.png) |
| ![Tutorial step 1: two lit tiles share one qubit](docs/screenshots/defense/10_tutorial_step1.png) | ![A failed check: the red line is the chain that broke the data](docs/screenshots/defense/13_failed_chain.png) |
| ![You vs the algorithm: your failure rate per wave vs Qiskit Aer curves](docs/screenshots/defense/20_threshold_chart.png) | ![Step through the decoder; difficulty levels](docs/screenshots/defense/21_stepper.png) |

Measured with Qiskit Aer (code capacity, 10 000 shots per point, Wilson 95 % intervals): ![Union-Find logical failure vs p for d = 3, 5, 7](results/figures/defense_uf_threshold.png)

## Gameplay preview

| | |
|---|---|
| ![Quick Demo](docs/screenshots/phase5/04_quick_demo.webp) | ![City map](docs/screenshots/phase5/05_city_map.webp) |
| ![Detection: place sentinel checks](docs/screenshots/phase5/06_detection.webp) | ![Mitigation: split a fixed shot budget](docs/screenshots/phase5/07_mitigation.webp) |
| ![Surface-code puzzle](docs/screenshots/phase5/08_surface_code.webp) | ![Final mission N1](docs/screenshots/phase5/10b_final_mission_restored.webp) |
| ![Operation briefing: code name, operational objective and play style](docs/screenshots/phase5/20_operation_briefing.webp) | ![Live experiment: histogram, interval and Bloch sphere from the real counts](docs/screenshots/phase5/21_live_experiment_bloch.webp) |
| ![Performance summary: three stars, Quantum XP, badges](docs/screenshots/phase5/22_performance_summary.webp) | ![Circuit Lab: drag gates, exact live simulation](docs/screenshots/phase5/24_circuit_lab.webp) |

Real captures of the production build ([all screenshots](docs/screenshots/phase5)).

## What makes QTA6 different

Games exist for single pieces of the problem. QTA6 puts **detection, mitigation and correction on one shared budget** and checks each against an exact reference: the final mission (N1) restores a city network only if all three subsystems meet their own scientific target inside one shot, qubit and credit budget. The game never invents a number, keeps negative results (mitigation that is *worse* than doing nothing, checks that lower fidelity) and puts the mathematics one click behind the play. This is a statement about the sources we read ([`research/11_research_gaps.md`](research/11_research_gaps.md)), not a proof of novelty, and we do not claim that it teaches better than alternatives: that needs a study we have not run.

## Scientific approach

| Pillar | What is implemented |
|---|---|
| **Detection** | Spacetime Pauli checks via `qiskit-paulice`; exact density-matrix post-selection (post-selected fidelity, acceptance κ, overhead 1/κ, explicit κ = 0 case); four never-merged baselines; independent Pauli propagation and exact single-fault classification; Clifford versus Clifford+T (T gates placed without regard to the checks invalidate them) |
| **Mitigation** | Readout calibration and inversion (negative quasi-probabilities not clipped); global-folding zero-noise extrapolation with Richardson/linear extrapolation; uniform, Neyman and adaptive shot allocation; **fixed total shot budgets** (calibration and pilot shots are charged); bias–variance–MSE over repeated trials |
| **Correction** | Repetition code; rotated surface code d = 3, 5, 7 (Stim, circuit-level noise) decoded by PyMatching; Wilson and Clopper–Pearson intervals; qubit-round accounting; hand-decoding puzzles on code-capacity and phenomenological graphs (a cleared syndrome and a preserved logical qubit are judged separately) |
| **Optimization** | Resource ledger, exact Pareto fronts, baselines (random, greedy, exhaustive, robust), relative regret, calibration-drift robustness |

Details: [`docs/scientific_engine.md`](docs/scientific_engine.md) · [`docs/scientific_validation.md`](docs/scientific_validation.md) · every claim with its method and caveat: [`docs/scientific_claims_register.md`](docs/scientific_claims_register.md).

## Key findings (synthetic noise, committed benchmark)

* **Detection** (n = 4, depth 6, p₂ = 1 %, 4 checks, 1 % ancilla readout error, mean over 5 payload seeds — one documented configuration, not a guarantee): post-selected fidelity 0.9126 → 0.9583 while acceptance falls to 0.82. At shallow depth the checks do not help (in 9 of 215 protected runs the fidelity was not above the unprotected one). Blindly placed T gates invalidate the checks (3 checks, 8 T gates: 0.291 against 0.906 unprotected).
* **Mitigation** (fixed total shots): in **77 of 252** benchmark cells the mitigated estimate was *worse* than doing nothing. Gate-dominated, 2000 shots: unmitigated MSE 1.85 × 10⁻³, uniform 3-point Richardson 5.92 × 10⁻³, adaptive 1.22 × 10⁻². Richardson weights for scales (1,3,5) are (15/8, −5/4, 3/8): Σγ² = 167/32 ≈ 5.22 against one level with the same shots per point, and k·Σγ² = 501/32 ≈ 15.7 against spending the whole budget at the native noise level.
* **Correction** (logical failure per memory experiment, p = 0.001, rounds = d): 8.5 × 10⁻⁴ (d = 3, 51/60 000), 1.8 × 10⁻⁴ (d = 5, 11 failures), 1.7 × 10⁻⁵ (d = 7, **one** failure — not a precise suppression factor). Where distances cross over depends on the round policy: **no threshold is claimed**.
* **Optimization:** under calibration drift a strategy chosen on stale knowledge showed 129 % regret, a robust choice 0 %. Final mission N1: 768 executed plans, 512 feasible, 36 successful.

Tables, figures and negative results: [`docs/benchmark_results.md`](docs/benchmark_results.md), [`results/`](results).

## How to play

**Quantum Crisis.** You are a quantum systems engineer at the QTA6 Quantum Research Centre; its computers are failing and everything leads to the critical processor NEXUS-1. Press **Quick Demo** for six guided missions, or **Play** for the 29-mission campaign (6 wings). Every mission has a code name, an operational objective and a play style (*Qubit Measurement Challenge*, *Error Hunter*, *Quantum Circuit Puzzle*, *Decoherence Control Room*, *Error Mitigation Challenge*, *Surface Code Defense*, and the final *Quantum Meltdown*); the live visuals show what you are doing and the real results — a histogram that fills as results arrive, a 95 % interval that narrows with the data, an interactive Bloch sphere, syndrome lights and error animations. Each solved mission earns up to **three stars** (accuracy, resource efficiency, problem solving), **Quantum XP**, levels and scientific badges; an optional timed challenge never blocks play. The **Circuit Lab** (main menu) is a free-form puzzle: drag gates onto two qubits and watch an exact live simulation. *Advanced Scientific Details* (baselines, estimator statistics, mathematics) and the *Quantum Codex* are optional. Details: [`docs/quantum_crisis_missions.md`](docs/quantum_crisis_missions.md). Sound is off until you turn it on; any key or tap skips the opening. Keyboard, touch and enlarged-text modes are supported.

## How to reproduce

Requires Python 3.12 and Node.js ≥ 20 (no GPU). Playwright browsers are only needed for the end-to-end tests.

```bash
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-lock.txt && pip install -e . --no-deps
python -m qta6.cli doctor                               # environment diagnostics and a smoke test
pip install -e ".[dev,notebook]" && pytest              # Python tests
python scripts/make_notebook.py --execute               # re-run the notebook end to end
python -m qta6.cli benchmark --profile standard         # about 60 s on 4 cores; regenerates results/
python scripts/compare_results.py HEAD                  # scientific regression against the committed results
```

```bash
cd frontend && npm ci && npm run typecheck && npm test  # frontend tests
npm run build && npm run preview                        # the game at http://127.0.0.1:4173
npx playwright install chromium firefox webkit && npm run e2e   # real-browser audits (QTA6_BROWSER=firefox|webkit for the others)
cd .. && python scripts/make_release.py                 # portable static archive in release/
```

The **live Sandbox** (optional): `uvicorn qta6.api.app:app --port 8000`. A full clean-room check (fresh clone, fresh environment, every gate) is `scripts/clean_room_check.sh`; its latest result is in [`docs/phase5_release_validation.md`](docs/phase5_release_validation.md).

## Limitations

Synthetic noise models only (not IQM or IBM calibration data); **no quantum-hardware execution**; campaign outcomes are precomputed, not simulated in the browser; the manual decoder uses simplified models (named in the game); d = 7 results rest on very few failures; the live game URL is not deployed; **no human playtest, no human listening review of the (algorithmic) soundtrack, no screen-reader or physical-device test**; no project licence has been chosen. Validated extras (probabilistic error cancellation, Pauli twirling, exact decoder comparison) are documented but not part of the game; dynamical decoupling, tensor-network decoding (union-find exists only in the Syndrome Defense mode), PNA/SLC and correlated noise are deferred. See [`docs/known_limitations.md`](docs/known_limitations.md) and [`docs/phase5_outstanding_work.md`](docs/phase5_outstanding_work.md). **What we would do next:** a human playtest and listening review, a hardware adapter (an isolated IQM environment and a fake-backend run exist), more mitigation and decoding methods, correlated noise.

## Team and AI assistance

**AI assistance (disclosed as the competition requires).** An AI coding assistant (a large language model used through an agentic coding tool in a cloud environment) **wrote the code, tests, benchmark and figure scripts, frontend, CI configuration, schemas, documentation, procedural artwork (SVG generated by code) and audio (Web Audio synthesis) in this repository**, ran the tests, benchmarks and headless-browser audits, and produced the screenshots, notebook, write-up, presentation and demo recording from the running code. No image- or audio-generation model was used, and no result was typed in by hand: all numbers come from running the engine. Commits carry the project owner's Git identity, but **the work in them is AI-generated and must not be read as independently written by the team**; the team must review, understand and verify it before presenting it as its own. Phase-by-phase account: [`docs/ai_assistance.md`](docs/ai_assistance.md).

**Look and opening.** The interface uses the *Vice City Classic* palette (cyan `#01CDFE`, purple `#B967FF`, pink `#FF71CE` and their gradient) on a light, colourful theme with dark-ink text for readability. The game opens with a black screen and the **GTU QOS GAMES** studio logo (original artwork; SVG in [`frontend/public/brand/`](frontend/public/brand)), then four physicist posters (Bohr, Feynman, Bell, Shor) whose formulas are typeset LaTeX, with a four-segment loading bar (0 → 25 → 50 → 75 → 100 %, the progress of the sequence; the menu opens only when the real resources are ready) and finally the main menu. The four physicist portraits and their backdrops are original vector illustrations drawn by the assistant while looking at public-domain and Creative-Commons reference photographs for likeness (provenance: [`docs/portrait_provenance.md`](docs/portrait_provenance.md)); no photograph is embedded; the portraits are stylized interpretations, not endorsed by the scientists. The 90 BPM opening music is an original composition written as code and shares nothing with any commercial game.

**Syndrome Defense (added on 29 Nov 2026).** AI coding assistants wrote the Syndrome Defense mode, directed by a team member: Claude Code (Claude Opus 5.5) as the coordinator, with sub-agents (Claude Opus 5.5 for the tutorial and clarity features; Claude Sonnet 5.5 for the chart/levels/streak, the campaign link and Codex page, the end-to-end audit and the presentation package). Google Gemini (via the Antigravity CLI) did an independent read-only scientific review; its valid findings were fixed (see the commit log). The assistants wrote `frontend/src/defense/`, `frontend/src/screens/Defense.tsx`, `frontend/src/screens/defense/`, the related tests, styles and e2e scripts, the Qiskit Aer validation (`scripts/defense_qiskit_validation.py`, `results/defense/`, `docs/defense_mode_validation.md`) and this README section, and ran the tests, the sweep and the browser screenshots. The team member chose the direction, reported the UI defects found while playing, chose the features and decides what is submitted. All numbers come from running the code.

**Team contributions.** The project owner chose the challenge and the track, wrote the specification of every development phase (scope, constraints, quality bar, what must not be claimed), and decides what is submitted. *The team must add here, before submitting, what each member actually did — reading, testing, decisions, changes — and nothing else is claimed on their behalf.* The competition rewards work that is substantially the team's own.

## Documentation

[`docs/phase5_summary.md`](docs/phase5_summary.md) (start here) · [write-up (PDF)](submission/project_writeup.pdf) · [presentation](submission/presentation) · [submission instructions](submission/SUBMIT_THIS.md) · [architecture](docs/architecture.md) · [scientific engine](docs/scientific_engine.md) · [game design](docs/game_design.md) · [benchmark results](docs/benchmark_results.md) · [claims register](docs/scientific_claims_register.md) · [math rendering audit](docs/phase5_math_rendering_audit.md) · [audio audit](docs/phase5_audio_audit.md) · [browser validation](docs/phase5_browser_validation.md) · [accessibility](docs/phase5_accessibility.md) · [performance](docs/phase5_performance.md) · [release validation](docs/phase5_release_validation.md) · [deployment](docs/deployment.md) · [human playtest protocol](docs/human_playtest_protocol.md) · [audio listening checklist](docs/audio_listening_checklist.md) · research: [`research/`](research/README.md).

## Credits and attribution

Built for QuantumGrad Qiskit Fall Fest 2026. All artwork is original procedural SVG and all sound is synthesised in the browser; bundled third-party components are KaTeX (MIT), React (MIT) and the Orbitron, Rajdhani, Inter and JetBrains Mono fonts (SIL OFL 1.1) — inventory in [`docs/asset_manifest.md`](docs/asset_manifest.md). QTA6 is an independent project: it is **not affiliated with, endorsed by or derived from Rockstar Games, Take-Two Interactive or any Grand Theft Auto title**, and uses none of their assets, names, logos, maps, characters or music. No project licence has been chosen yet; all rights are reserved by the project owner until one is added.
