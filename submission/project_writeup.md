---
title: "QTA6 — Quantum City: a strategy game about spending a quantum error budget"
subtitle: "QuantumGrad Qiskit Fall Fest 2026 · Beyond track · McGill University challenge — *Gamifying Quantum Error Detection, Mitigation and Correction*"
---

**Repository:** <https://github.com/emreq3/quantumgrad> (public) · **Playable build, notebook and release archive:** see `SUBMIT_THIS.md` and the README.
**AI assistance:** substantial and disclosed in §11 and in the README. **New real-time mode:** Syndrome Defense, see §12.

## 1. Abstract

Noisy quantum hardware offers three families of remedies: *detect* errors and discard the affected runs, *mitigate* them by post-processing many noisy runs, or *correct* them with an error-correcting code. Each costs different resources and fails differently. **QTA6** is a browser game in which the player, an engineer in a fictional coastal city whose quantum network is failing, must choose among these remedies under limited qubits, shots and credits. Every number the game shows comes from an executed simulation by a Python scientific engine (Qiskit, Aer, `qiskit-paulice`, Stim, PyMatching); the browser replays precomputed experiments and never invents a result. The 29-mission campaign covers all three pillars and ends in an integrated mission, **N1**, in which detection, mitigation and a surface-code memory share a single budget. Quantitatively, the engine reproduces the textbook trade-offs and several uncomfortable negative results: in 77 of 252 benchmark cells the mitigated estimate was *worse* than doing nothing at a fixed total shot budget, spacetime checks lower fidelity at shallow depth, and the ordering of surface-code distances depends on the round policy, so no threshold is claimed. All noise models are synthetic and nothing ran on quantum hardware.

## 2. Motivation

Textbook treatments present detection, mitigation and correction separately. In practice a team with a fixed device, a fixed shot allowance and a fixed time budget must *choose*, and the interesting facts live in the trade-offs: post-selection raises the fidelity of the kept shots only by discarding others; zero-noise extrapolation removes bias by amplifying shot noise; a larger code distance helps only if the physical error rate and the number of rounds allow it. A game is a natural way to let a learner feel those trade-offs, provided the game is *honest*: its feedback must come from real simulations, with the failures included.

## 3. The challenge

The McGill University prompt asks for a quantum game for error detection, mitigation and correction. The event rules we targeted are the published ones: technical execution 35 %, originality 20 %, impact 15 %, presentation 15 % and personal work 15 % (AI assistance is allowed and must be disclosed); the project must use Qiskit (or run on hardware) in a meaningful way, live in a public repository and include a short write-up, a README (problem, quantum approach, how to run, what comes next, AI assistance) and a demo or runnable notebook. The mapping of each requirement to code, tests and documents is in `docs/implementation_traceability.md`.

## 4. The game

![Quick Demo: a guided path through six missions of the real campaign.](screenshots/04_quick_demo.webp){width=74%}

**Structure.** Six districts hold 29 missions (tutorial, detection, mitigation, correction, optimization and the integrated finale). A **Quick Demo** offers a guided, separately saved path through six of them — a tutorial on measurement bases (A2), sentinel-qubit detection (D1), a shot-budget split (M2), a hand-decoded surface-code puzzle (C3), a code-distance decision under a qubit budget (C6) and the finale N1 — so that a first-time player reaches an interactive mission from the title screen in one click.

**Three levels of information.** The *Game view* shows the objective, the resources, one action and a short result. *Scientific details*, one click away, expose baselines, estimator statistics and derivations with typeset mathematics. The *Quantum Codex* and its research mode hold definitions, assumptions and references. Nothing important is removed; it is only placed where it does not block play.

**Interaction.** Detection is placed directly on the circuit; mitigation is a visible shot budget with only the settings that were really simulated (nothing is interpolated); the surface-code mission is a puzzle in which the player connects the defects on a lattice and learns that *a cleared syndrome is not yet a saved logical qubit*; optimization and the finale make every spent shot, qubit and credit visible.

![The decoding puzzle: the controls sit beside the lattice; a cleared syndrome is not yet success.](screenshots/08_surface_code.webp){width=74%}

**Quantum Crisis.** The campaign is framed as an emergency at the QTA6 Quantum Research Centre, whose critical processor NEXUS-1 is failing: each of the 29 missions has a code name, an operational objective and a play style (*Qubit Measurement Challenge*, *Error Hunter*, *Quantum Circuit Puzzle*, *Decoherence Control Room*, *Error Mitigation Challenge*, *Surface Code Defense*, and the final *Quantum Meltdown*), and the live visuals show what the player does with the real results: in the Academy experiments a histogram fills as results arrive, a 95 % interval narrows with the data and an interactive Bloch sphere is estimated from the actual counts (the statistics are tested against the Python engine's own numbers); in the repetition-code missions the injected error, the syndrome and the chosen recovery are animated and the health gauge is the real logical fidelity. Each solved mission earns up to three stars (accuracy, resource efficiency, problem solving), Quantum XP and scientific badges, all derived from the executed result; an optional timed challenge never blocks play. The **Circuit Lab** is a free-form puzzle in which gates dragged onto two qubits are simulated exactly and live in the browser. The mission tree, the scientific engine and the scoring are unchanged.

**Opening.** The game opens with a black screen and the GTU QOS GAMES studio logo (5 s), then one short illustrated loading screen (about 11 s, skippable at once by any key or tap): four stylized portraits — Niels Bohr, Richard Feynman, John Stewart Bell and Peter Shor — each in front of a background (with every formula typeset as LaTeX) that shows the idea the game borrows from them (quantized atomic levels and Balmer lines; Feynman diagrams and a CNOT circuit; an entangled pair and the CHSH bound 2 against 2√2; the [[9,1,3]] code with its stabilizer checks and one flipped qubit). Its four-segment loading bar (0 → 25 → 50 → 75 → 100 %) shows the progress of the sequence; the real loading (data, fonts, lazy screens, mathematics renderer) runs in parallel and the menu opens only when all of it has finished, so the bar never claims that something has loaded that has not. Sound is off until the player turns it on; the original 90 BPM groove that accompanies the posters continues, without restarting, under the main menu. The portraits are original vector drawings made by the AI coding assistant after looking at openly licensed photographs (provenance in `docs/portrait_provenance.md`); they are illustrations, imply no endorsement by the people shown, and use no artwork from any commercial game.

## 5. Scientific methods

**Detection.** Spacetime Pauli checks are placed by `qiskit-paulice` [2,3] around a Clifford payload. The engine simulates the circuit exactly with a density matrix and reports the *post-selected* fidelity and the *acceptance*,
$$\kappa=\operatorname{Tr}[\Pi_{\mathrm{acc}}\rho],\qquad F_{\mathrm{ps}}=\frac{\langle\psi|\operatorname{Tr}_{\mathrm{anc}}[\Pi_{\mathrm{acc}}\rho]|\psi\rangle}{\kappa},$$
with the overhead $1/\kappa$ and explicit handling of $\kappa=0$ (fidelity undefined, overhead infinite). Four baselines are never merged: the original circuit, a matched skeleton, the protected circuit before post-selection and the post-selected result. Non-Clifford T gates are tracked separately: a T gate placed without regard to the checks invalidates them.

**Mitigation.** Readout errors are corrected by calibration and inversion [11] (negative quasi-probabilities are not silently clipped). Zero-noise extrapolation folds the circuit to noise scales $\lambda_i$ and combines the measured values, $\hat E(0)=\sum_i\gamma_i\hat E(\lambda_i)$ [9,10,12]. For scales $(1,3)$ the weights are $\gamma=(\tfrac32,-\tfrac12)$ and $\sum_i\gamma_i^2=\tfrac52$; for $(1,3,5)$ they are $\gamma=(\tfrac{15}{8},-\tfrac54,\tfrac38)$ and $\sum_i\gamma_i^2=\tfrac{167}{32}\approx5.22$. These sums multiply the shot-noise variance *of one noise level measured with the same number of shots*, assuming equal per-shot variance. Under a **fixed total budget** $N$ split evenly over $k$ levels the relevant factor, against spending all $N$ shots at the native noise level, is $k\sum_i\gamma_i^2$ — $5$ for scales $(1,3)$ and $\tfrac{501}{32}\approx15.7$ for $(1,3,5)$. The two numbers are quoted with their assumptions in the game and are unit-tested against the analytic values. Estimators are compared by $\mathrm{MSE}=\mathrm{Bias}^2+\mathrm{Var}$ over repeated trials, with calibration and pilot shots charged to the same budget; uniform, Neyman and adaptive shot allocations are implemented. A single-run error is never presented as an MSE.

**Correction.** The repetition code and the rotated surface code ($d=3,5,7$, $n_{\mathrm{phys}}=2d^2-1$) are simulated with Stim [4] under circuit-level noise (the code and its matching-graph decoding follow [7,8]) and decoded by minimum-weight perfect matching with PyMatching [5,6]; logical failure rates carry 95 % Wilson intervals. The manual decoder works on the code-capacity and phenomenological graphs with edge weights $w_e=\ln\frac{1-p_e}{p_e}$, and a valid path is judged twice: does it clear the syndrome, and is the logical class right?

**Optimization.** A ledger tracks ancillas, extra gates, shots, qubit-rounds, qubits and credits. Pareto fronts are exact for the enumerated action spaces; regret is $(x-x^\ast)/\max(x^\ast,10^{-6})$; robustness is assessed under calibration drift.

## 6. How the game uses the engine

A Python pipeline runs every action a mission allows, records the result with its provenance (exact numerical, Monte Carlo, or deterministic rule) and exports one versioned JSON file (3.6 MB, 180 kB compressed). The browser replays it and labels it as *precomputed*; an optional FastAPI service reruns the same functions live for the Sandbox. The finale **N1** enumerates 768 executed plans (512 feasible, 36 successful) over detection, mitigation and code-distance choices that share one shot, qubit and credit budget: the cheapest winning plan reaches a post-selected fidelity of 0.944 (acceptance $\ge 0.6$), a mitigated MSE of $0.49\times$ the unmitigated one and a logical failure probability of 0.0033, inside the shared budget. A feasible plan that misses a target produces an informative alternate ending and an immediate retry.

![N1: each subsystem is judged against its own scientific target inside one shared budget.](screenshots/10b_final_mission_restored.webp){width=74%}

## 7. Experimental results

All results below use synthetic noise (profile *gate-dominated*: two-qubit error 1 %) and are reproducible with `python -m qta6.cli benchmark --profile standard`; the committed files are regenerated and compared with no tolerance loosened.

**Detection** (n = 4, depth 6, $p_2=0.01$, 4 checks, 1 % ancilla readout error; mean over five payload seeds — a documented configuration, not a guarantee): the post-selected fidelity rises from 0.9126 to 0.9583 while the acceptance falls to 0.82. At shallow depth the checks do not help: in 9 of 215 protected runs the post-selected fidelity was not above the unprotected one (all at depth 2), because the checks are themselves noisy circuits. With three checks and eight T gates placed blindly the checks are fully invalidated and the fidelity of the kept shots is 0.291 against 0.906 unprotected.

![Post-selected fidelity versus acceptance for 0–4 checks.](figures/detection_fidelity_vs_acceptance.png){width=58%}

**Mitigation** (fixed total shots): in **77 of 252** benchmark cells the mitigated estimate had a larger MSE than the unmitigated one. For the gate-dominated profile at 2000 shots the unmitigated MSE is $1.85\times10^{-3}$, uniform three-point Richardson $5.92\times10^{-3}$ and adaptive allocation $1.22\times10^{-2}$; adaptive allocation is 4.65× and 2.06× *worse* than uniform at 1000 and 2000 shots and better from 4000 shots on, because the pilot shots it needs are charged to the budget.

![MSE versus total shots for the mitigation strategies.](figures/mitigation_mse_vs_shots.png){width=58%}

**Correction** (logical failure per memory experiment, 95 % Wilson intervals):

| $p$ | rounds | $d=3$ | $d=5$ | $d=7$ |
|---|---|---|---|---|
| 0.001 | $d$ | $8.5\times10^{-4}$ (51/60 000) | $1.8\times10^{-4}$ (11) | $1.7\times10^{-5}$, **one** failure |
| 0.001 | 3 | $8.2\times10^{-4}$ (164/200 000) | $6.5\times10^{-5}$ (13) | $5.0\times10^{-6}$, **one** failure |
| 0.01 | $d$ | $5.9\times10^{-2}$ | $8.3\times10^{-2}$ | $1.0\times10^{-1}$ |
| 0.01 | 3 | $5.9\times10^{-2}$ | $4.9\times10^{-2}$ | $3.8\times10^{-2}$ |

A larger distance helps at the low error rate; where the ordering reverses depends on the round policy, so **no threshold is claimed**, and the $d=7$ entries rest on a single observed failure, so the ratio of point estimates is not a precise suppression factor.

![Logical failure probability versus code distance.](figures/correction_logical_vs_distance.png){width=58%}

## 8. Resource optimization

Under calibration drift (true noise = estimate drifted by ×2.5; out-of-sample seeds) the strategy that looks best on the stale calibration has a regret of 129 % relative to the best strategy under the true noise, whereas the robust choice has 0 %; buying a fresh calibration costs 10 % of the shots. In the finale a random feasible plan scores 55.4 on average, a greedy one 67.4 and the best enumerated one 67.4 (the score is a pedagogical weighting of the three real outcomes and the remaining credits, not a physical quantity). Optimality claims hold only inside the enumerated action spaces.

![Regret of strategies chosen on stale versus robust information.](figures/optimization_drift_regret.png){width=58%}

## 9. Verification

* **Science.** The engine is checked against analytic and exhaustive references (independent Pauli propagation, exact single-fault classification, coefficient identities such as $\sum_i\gamma_i^2=\tfrac{167}{32}$). A text audit found and corrected a wrong variance statement in 1 184 mitigation explanations before release; the corrected wording is covered by analytic tests.
* **Software.** 282 Python tests and 253 frontend tests pass; the type check and production build pass; CI runs the Python, frontend and three-engine browser suites on Linux and a smoke subset (Python unit and physics tests, frontend tests, production build) on Windows and macOS.
* **Browsers.** The production build is exercised end to end in Chromium, Firefox and WebKit (Playwright builds — WebKit is not Safari): all 29 missions through the real interface, Quick Demo, the finale along both its success and its failure path, mathematics (no raw LaTeX in any of the more than 180 audited screen states), keyboard-only play, 200 screen/viewport layouts, axe-core accessibility scans, the opening sequence (order and timing of the four posters, real loading progress, skip, reduced motion, phone layout, hand-off to the menu) and audio lifecycle checks. Audits found and fixed real defects, among them raw LaTeX shown in the finale and a sticky HUD covering the board on phones.
* **Not done.** No human playtest, no human listening review of the algorithmic soundtrack (including the opening groove), no review of the portraits by anyone but the assistant, no screen-reader or physical-device test, no quantum-hardware run.

## 10. Limitations and future work

Noise is synthetic; campaign outcomes are precomputed; the manual decoder is a simplified model; $d=7$ results rest on very few failures; the game does not establish educational impact. Future work: a human playtest and listening review, a hardware adapter (an isolated IQM environment and a fake-backend run exist; hardware needs the owner's credentials and budget), further mitigation and decoding methods (a small validated set — probabilistic error cancellation in a toy model, Pauli twirling, exact decoder comparison — is documented but not part of the game), correlated noise, and an offline-installable version.

## 11. AI assistance

An AI coding assistant wrote the code, tests, scripts, documentation and procedural artwork and audio of this repository, working inside the repository under the project owner's Git identity. The competition asks teams to disclose AI assistance and says that work substantially one's own is rewarded; the team's own contribution and the review of every claim are described in the README and must be confirmed by the team. No image- or audio-generation model was used. Results were produced by running the engine, not typed in.

## 12. Syndrome Defense (real-time mode)

**Problem.** In real error correction nobody sees the errors, only the syndrome (the stabilizer checks that fire). Syndrome Defense turns reading that pattern into an arcade game on a rotated surface code (d = 3, 5, 7): bit flips (blue) and, from wave 4, phase flips (pink) hit hidden data qubits; the player clicks qubits to put the lights out; every 6 rounds a checkpoint judges the data and a failure (an error chain from edge to edge) costs a heart.

**Quantum approach.** Our own Union-Find decoder (Delfosse and Nickerson 2021, `frontend/src/defense/code.ts`) runs live in the browser at each checkpoint, animated with step-through controls. "You vs the computer" replays the same errors with Union-Find fixing the lights every round, so both sides have the same information. The code-size chooser shows the chance to lose a heart if nobody fixes anything until the check.

**Qiskit usage.** `scripts/defense_qiskit_validation.py` builds syndrome-extraction circuits, simulates them with Qiskit Aer (stabilizer method, Qiskit 2.6.2, Aer 0.18.4) and decodes every shot with a Python port of the game's decoder: 10 000 shots per point, 330 000 shots, fixed seeds, **0 syndrome mismatches**; the TypeScript decoder agrees statistically at all 5 cross-checked points. The measured rates drive the chooser and the end-of-game chart.

**Results** (logical failure per decoding round, bit flips, `results/defense/uf_qiskit_sweep.json`):

| p | d = 3 | d = 5 | d = 7 |
|---|---|---|---|
| 0.02 | 0.86 % | 0.24 % | 0.11 % |
| 0.08 | 10.19 % | 8.71 % | 8.75 % |
| 0.11 | 16.56 % | 16.43 % | 19.19 % |

**Insight.** d = 7 stops beating d = 3 between p = 0.08 and 0.11, consistent with the published Union-Find code-capacity threshold of about 9.9 % (a finite-size crossing, not a threshold estimate). Fixing the lights every round splits the errors over 6 rounds (about p/6 each) and stays below threshold: measuring often is what makes error correction work.

**Limitations.** Code-capacity noise only (perfect measurements, no measurement errors, no circuit-level noise); our Union-Find merges both boundaries into one node; synthetic noise, no hardware; no human playtest yet. An independent review by a second AI (Gemini) found documentation errors that we fixed. Claude Code wrote the code under a team member's direction (see section 11).

**Run it.** Menu, then *Syndrome Defense* (`cd frontend && npm run build && npx vite preview`); `?wave=5` starts above threshold, `?demoSummary=1` shows the end screen. Slides: `submission/presentation/Syndrome_Defense.pptx` (`python scripts/build_defense_presentation.py`), demo video: `submission/demo/Syndrome_Defense_demo.mp4`.

## References

1. A. Javadi-Abhari *et al.*, *Quantum computing with Qiskit*, arXiv:2405.08810 (2024).
2. S. Martiel and A. Javadi-Abhari, *Low-overhead error detection with spacetime codes*, arXiv:2504.15725 (2025).
3. E. van den Berg *et al.*, *Single-shot error mitigation by coherent Pauli checks*, Phys. Rev. Research **5**, 033193 (2023).
4. C. Gidney, *Stim: a fast stabilizer circuit simulator*, Quantum **5**, 497 (2021).
5. O. Higgott, *PyMatching: a Python package for decoding quantum codes with minimum-weight perfect matching*, ACM Trans. Quantum Comput. **3**, 1 (2022).
6. O. Higgott and C. Gidney, *Sparse Blossom*, Quantum **9**, 1600 (2025).
7. E. Dennis *et al.*, *Topological quantum memory*, J. Math. Phys. **43**, 4452 (2002).
8. A. G. Fowler *et al.*, *Surface codes: towards practical large-scale quantum computation*, Phys. Rev. A **86**, 032324 (2012).
9. K. Temme, S. Bravyi and J. M. Gambetta, *Error mitigation for short-depth quantum circuits*, Phys. Rev. Lett. **119**, 180509 (2017).
10. T. Giurgica-Tiron *et al.*, *Digital zero noise extrapolation for quantum error mitigation*, IEEE QCE (2020), doi:10.1109/QCE49297.2020.00045.
11. S. Bravyi *et al.*, *Mitigating measurement errors in multiqubit experiments*, Phys. Rev. A **103**, 042605 (2021).
12. A. Kandala *et al.*, *Error mitigation extends the computational reach of a noisy quantum processor*, Nature **567**, 491 (2019).
