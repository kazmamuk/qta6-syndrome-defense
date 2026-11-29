# Syndrome Defense: pitch

Slide numbers refer to `presentation/Syndrome_Defense.pptx`. Replace [team names] before speaking.

## 2-minute version

**Hook.** We are [team names]. This is Syndrome Defense: you protect a quantum computer's data, and all you can see is a few lights.

**The problem.** You cannot look at a qubit without breaking it, so a surface code measures checks. A check lights when an odd number of its neighbours are broken. A chain of errors lights only its two ends; a chain across the whole code lights nothing and ruins the data.

**The game.** You read the lights and click the qubit between them. Every six rounds a Union-Find decoder that we wrote judges what is left, and you can watch it grow clusters step by step. Six districts add one idea each: detection (sentinels, discarding a bad round), mitigation (fake lights, re-measure), correction (choose code size 3, 5 or 7), then limited credits, cosmic rays and leakage. There is also an Endless mode and a three-minute Quick Demo.

**The science.** Everything is computed live in the browser. We checked the model with Qiskit Aer: 330 000 shots, zero syndrome mismatches. The d = 7 and d = 3 curves cross at p of about 0.08 to 0.11, so a bigger code is worse when the noise is too high. If you fix the lights every round, each round sees about p/6 and you stay below threshold. When the lights can lie, acting on every round is worse than waiting a round.

**Honest limits.** Code-capacity noise, perfect final readout, teaching models with fixed parameters. No hardware run and no human playtest yet. Next: space-time decoding and a comparison with matching.

**AI.** The code was written by Claude Code under our direction, and we say so. Please come and play.

## 30-second version

We are [team names]. Syndrome Defense lets you play the job of a quantum error decoder: errors are hidden, you see only lit checks, and you click to fix them. A Union-Find decoder we wrote runs live and judges you against the computer on the same errors. Six districts teach detection, mitigation and correction. Qiskit Aer validation: 330 000 shots, 0 mismatches. AI-assisted and fully disclosed.
