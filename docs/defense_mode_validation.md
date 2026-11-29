# Syndrome Defense: Qiskit validation

**Question.** Does the in-browser model behind Syndrome Defense (rotated surface code, bit-flip noise, Union-Find decoder in `frontend/src/defense/code.ts`) agree with an actual quantum-circuit simulation?

**Method** (`scripts/defense_qiskit_validation.py`, Qiskit 2.6.2, Qiskit Aer 0.18.4, Python 3.11):

1. The lattice, Union-Find growth and peeling decoder are ported line by line from `code.ts`, using the same conventions: data qubit `q = j*d + i`, plaquette on corner (a,b) is Z-type iff a+b is even, and a zero-syndrome X frame counts as a logical failure iff its parity on row 0 is odd.
2. Qiskit circuit (Z-memory): d² data qubits start in |0…0⟩. This is a +1 eigenstate of every Z-stabilizer and of Z̄, but not the logical |0̄⟩ itself (the X-stabilizers are not prepared). For one round of pure bit-flip noise with Z-basis readout this gives exactly the same syndrome and Z̄ statistics as |0̄⟩, so the measured rates are valid for this experiment; the circuit is effectively a classical parity-check circuit. An `id` gate on every data qubit carries the Aer noise `pauli_error([('X',p),('I',1-p)])`. Each Z-plaquette gets one ancilla with CNOTs data→ancilla. All ancillas (the syndrome) and then all data qubits are measured in Z. Simulator: `AerSimulator(method="stabilizer")`, no transpilation.
3. For every shot, the ancilla syndrome is decoded with the Python UF and the correction is applied to the measured data bits. Row-0 parity = 1 counts as a logical failure. Each shot also checks that the ancilla syndrome equals the parity recomputed from the data bits.
4. Sweep: d ∈ {3,5,7}, 11 values of p from 0.01 to 0.20, 10 000 shots per point, fixed seeds. Error bars are Wilson 95% intervals.
5. Cross-check: the TypeScript `logicalFailureRate` was run via `tsx` (20 000 trials, seed 3). The two use different RNGs, so they are compared statistically: |Δ| ≤ 1.96·σ_combined.

**Results.** Total runtime is about 2.5 min on a laptop. There were **0 syndrome mismatches** across 330 000 shots, and the measured data flip rate matched p at every point.

| p | d=3 | d=5 | d=7 |
|---|---|---|---|
| 0.02 | 0.0086 [0.0070, 0.0106] | 0.0024 [0.0016, 0.0036] | 0.0011 [0.0006, 0.0020] |
| 0.05 | 0.0508 [0.0467, 0.0553] | 0.0295 [0.0264, 0.0330] | 0.0240 [0.0212, 0.0272] |
| 0.08 | 0.1019 [0.0961, 0.1080] | 0.0871 [0.0817, 0.0928] | 0.0875 [0.0821, 0.0932] |
| 0.11 | 0.1656 [0.1584, 0.1730] | 0.1643 [0.1572, 0.1717] | 0.1919 [0.1843, 0.1997] |

- At low p, larger codes do better (d=7 < d=5 < d=3). d=7 already ties d=5 at p ≈ 0.08 and crosses d=3 near p ≈ 0.093; the full order inversion (d=3 < d=5 < d=7) appears above p ≈ 0.11 (at p = 0.20: 0.34 / 0.38 / 0.44).
- **d=7 vs d=3 crossing: between p = 0.08 and 0.11**, with an interpolated estimate of ≈ 0.093. d=7 is significantly better at 0.08, statistically tied at 0.095 and significantly worse at 0.11. This fits the published UF code-capacity threshold of ≈ 9.9% (Delfosse & Nickerson, Quantum 5, 595, 2021). Finite-size crossings are not the asymptotic threshold, so we do not claim a threshold value.
- TS vs Qiskit+Python: all 5 checked points agree within 95% (z = +1.83, +0.02, −0.95, −0.87, +0.39 at (3,.05), (5,.05), (7,.05), (5,.11), (7,.13)).

Figure: [`results/figures/defense_uf_threshold.png`](../results/figures/defense_uf_threshold.png) (`.svg` also available). Full data: `results/defense/uf_qiskit_sweep.json`. Game data: `frontend/public/data/defense_qiskit.json`.

**Caveats.**
- **Code capacity only.** Stabilizer measurements are perfect: there are no measurement errors, no noise on ancillas or CNOTs, and only one round. The Qiskit circuit therefore tests syndrome extraction and the decoder's logic, not fault tolerance. Under circuit-level noise the threshold is much lower (≈ 1% or less).
- Only bit-flip (X) noise in a Z-memory experiment is tested. Z errors and X-type plaquettes are symmetric by construction but were not simulated here. The table gives the failure rate P_L for ONE error type; in game waves where bit and phase flips are both active, a checkpoint fails if either type fails, so the per-checkpoint rate is 1 − (1 − P_L)² (the game's code-size chooser uses this). These rates describe decoding ONCE at the checkpoint; a player who fixes lights every round faces ≈ p/6 per round and stays below threshold in every wave.
- The noise is synthetic and i.i.d. This is a simulation, not a run on quantum hardware.
- Union-Find is not an optimal decoder. With the unweighted UF, d=3 beats an unencoded qubit only below p ≈ 5 % (p = 0.02: 0.0086 vs 0.02; p = 0.05: 0.0508 vs 0.05, a tie). Two implementation details differ from Delfosse & Nickerson: both opposite boundaries are merged into ONE virtual boundary node that roots the peeling forest, and growth also increments edges internal to a cluster (harmless for clearing the syndrome, but it can change tie-breaking). An independent review estimated that at d=3 this turns 24 of the 36 weight-2 errors into failures versus 21 for single-boundary-rooted UF (18 for MWPM). We kept the validated implementation and document the difference.
