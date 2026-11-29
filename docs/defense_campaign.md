# Syndrome Defense campaign: mechanics and the physics behind them

The game is one loop, played in six districts. Errors are hidden. The player only sees the stabilizer checks that fire (the syndrome) and fixes data qubits by clicking them. Every few rounds a checkpoint runs our Union-Find decoder on whatever is left and checks whether the remaining error is a logical operator. If it is, the player loses a heart.

Each district adds **one** idea on top of the ones before it, so the three pillars of the challenge are learned by playing:

| # | District | Pillar | New idea | Tools in the shop |
|---|---|---|---|---|
| 1 | Quantum Academy | basics | hidden errors, the syndrome, chains, edges (d = 3 only, slow clock) | Decoder hint |
| 2 | Neon Labs | **detection** | Sentinel and Discard round | + Sentinel, Discard round |
| 3 | Sunset Bay | **mitigation** | fake lights from readout errors | + Re-measure |
| 4 | Quantum Core | **correction** | code size 3 / 5 / 7 and the threshold, phase flips | + Decoupling shield |
| 5 | Circuit Harbor | resources | hidden hot qubit, cosmic-ray bursts, credits | + Calibrate |
| 6 | Nexus Central | final | everything at once, plus leakage | + Reset |

The original 8-wave game stays available as **Endless mode**, with Easy, Normal and Expert difficulty.

Rules: [`frontend/src/defense/campaign.ts`](../frontend/src/defense/campaign.ts) (the parameters of each mission) and [`frontend/src/defense/game.ts`](../frontend/src/defense/game.ts) (the engine). Tests: [`frontend/tests/defense_mechanics.test.ts`](../frontend/tests/defense_mechanics.test.ts), [`frontend/tests/defense_game.test.ts`](../frontend/tests/defense_game.test.ts) and [`frontend/tests/campaign.test.tsx`](../frontend/tests/campaign.test.tsx).

## Base noise model

The base model is the same as in the original mode. It is code-capacity noise on a rotated surface code of distance d:

- Independent bit flips (X) and, where a wave says so, phase flips (Z) hit the data qubits.
- The per-round flip probability is chosen so that one checkpoint interval of K = 6 rounds has the stated effective error rate:

  p_t = (1 − (1 − 2 p_eff)^{1/K}) / 2

- The checkpoint is a perfect final readout of the data qubits, as in a memory experiment.
- The frame is then reset (re-encoded), so every checkpoint interval is an independent trial.

Every error is applied identically to three frames:

- the player's frame
- the "waited" frame, where nobody acts until the checkpoint and the decoder then runs once (the regime of the Qiskit Aer numbers)
- the "computer alone" frame, where Union-Find decodes every round

This keeps the "you vs the computer" comparison fair.

## The new mechanics and what they stand for

| Mechanic | Game rule | Real effect or technique | Simplification we make |
|---|---|---|---|
| **Fake lights** (readout errors) | Each round every check shows the wrong value with probability q (Sunset Bay q = 0.06). The mask is fresh every round, so a fake light usually lasts one round while a real one stays. | Measurement (readout) errors on ancilla qubits. They are the reason syndromes are measured repeatedly and decoded in space and time. | Only the *displayed* syndrome is noisy. The checkpoint uses a perfect final data-qubit readout, so readout errors hurt only through the player's (or the computer's) actions. We do not build the full space-time (phenomenological) decoding graph. |
| **Computer alone with fake lights** | It decodes the same noisy lights every round. | A decoder that trusts every single round. | This is deliberately the naive baseline. A player who waits for a light to persist can beat it, which is the lesson. |
| **Re-measure** | The lights shown are the true syndrome for 2 rounds. | Repeating the syndrome measurement and taking the persistent value. | Abstracted to "clean view for 2 rounds" instead of simulating a majority vote. |
| **Discard round** | Throws away the current checkpoint round. Nothing is judged; the round restarts from a freshly encoded qubit. The end screen reports how many rounds were kept. | Post-selection: keep only the runs in which no alarm fired, and pay for it in acceptance rate. | Limited by the number of items, not by a measured acceptance. |
| **Sentinel** | Marks a qubit. When an error hits it, the marker flashes immediately and shows the error type. Up to 3 per wave. | An extra check that watches one location (flag-style detection). | Real flag qubits catch faults that spread through gates in the syndrome circuit. Our sentinel is a direct local detector, which is a teaching shortcut. |
| **Decoupling shield** | For 6 rounds the phase-flip (Z) rate is halved; bit flips are unchanged. | Dynamical decoupling refocuses slow dephasing noise. It does not protect against energy relaxation (bit flips). | A fixed factor of ½. |
| **Hot qubit + Calibrate** | One hidden qubit per wave has its error rate multiplied (5×). Calibrate reveals it and returns it to the normal rate. | A defective or drifted qubit, for example coupled to a two-level-system defect, found and retuned by calibration. | A single hot qubit with a fixed multiplier. |
| **Cosmic-ray burst** | At the start of a round a warning may appear. Two rounds later each qubit in a 3×3 patch flips with probability ½. | A high-energy impact causes a correlated burst of errors over a region of the chip (McEwen et al., *Nat. Phys.* 18, 107 (2022)). | A fixed footprint. The decoder still assumes independent errors, which is exactly why such bursts are dangerous. |
| **Leakage + Reset** | A leaked qubit gets a random X and a random Z every round (probability ½ each), so its neighbouring checks flicker. Reset ends it. At most one leaked qubit at a time. | Leakage to states outside the qubit subspace, removed by leakage-reduction units or reset. | A leaked qubit is modelled as fully depolarizing in the code space. |

## Difficulty

Before fixing the numbers we simulated every district with a simple bot player. The bot cleans the lights it sees with Union-Find every 1, 2 or 3 rounds, never uses tools, and plays 60 seeds per setting. Win rates with the smallest allowed code:

| District | Every round | Every 2 rounds | Every 3 rounds |
|---|---|---|---|
| Quantum Academy | 100 % | 100 % | 100 % |
| Neon Labs | 100 % | 100 % | 100 % |
| Sunset Bay | 100 % | 100 % | 100 % |
| Quantum Core | 97 % | 95 % | 98 % |
| Circuit Harbor | 92 % | 88 % | 92 % |
| Nexus Central | 58 % | 68 % | 75 % |

The simulation shows two things:

1. **Acting on every round is worse when the lights can lie.** In Sunset Bay with d = 5, the every-round bot keeps only 1.0 star on average; acting every third round, it keeps 2.0. This is the intended lesson of the mitigation district.
2. **Choosing the largest code is worse in the hard districts.** The noise there is near or above the threshold for this strategy, which is the intended lesson of the correction district.

Nexus Central is the final mission and is meant to need the tools.
