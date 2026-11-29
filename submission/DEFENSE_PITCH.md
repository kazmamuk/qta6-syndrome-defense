# Syndrome Defense: pitch scripts

Slide numbers refer to `presentation/Syndrome_Defense.pptx`. Replace [team names] before speaking.

## 2-minute version (about 280 words)

**Slide 1.** Hi, we are [team names]. This is Syndrome Defense, a game where you protect a quantum computer's data and the only thing you can see is a few lights.

**Slide 2.** Here is the real problem in error correction: you cannot look at a qubit without breaking it. So a surface code measures checks instead. A check lights up when it sees an odd number of errors next to it. A chain of errors lights only its two ends, and a chain from one edge to the other lights nothing at all and ruins the data.

**Slide 3.** In the game, you read the lit tiles and click the qubit between them. New errors keep arriving. Every six rounds there is a checkpoint, and an edge-to-edge chain costs you a heart. A five-step tutorial teaches this in a minute.

**Slide 4.** At the checkpoint, a Union-Find decoder that we wrote ourselves cleans up what you left. You can watch it: lit tiles start clusters, clusters grow and merge, then it fixes a path inside each one, and you can step forward and back.

**Slide 5.** To check that our browser model is honest we rebuilt it in Qiskit. Syndrome-extraction circuits, Aer's stabilizer simulator, 10 000 shots per point, 330 000 in total, and zero mismatches between the syndromes and the data.

**Slide 6.** The insight: with bigger codes, errors get rarer, until the noise is too high. Around 8 to 11 percent, a size-7 code stops beating size 3, which fits the known Union-Find threshold of about 10 percent. But if you fix the lights every round, the same errors are spread over six rounds and you stay below threshold. Measure often. That is what makes error correction work.

**Slide 7.** At the end you see your result against the algorithm on exactly the same errors. This screenshot is from a scripted run, not a human.

**Slide 8.** Honest limits: code-capacity noise only, no measurement errors, no human playtest yet. Next: 3D decoding and a comparison with matching.

**Slide 9.** The code was written by Claude Code under our direction, and we say so. Thank you, please come and play.

## 30-second version (about 75 words)

We are [team names]. Syndrome Defense lets you play the job of a quantum error decoder: errors are hidden, you only see lit checks, and you click to fix them. A Union-Find decoder we wrote runs live and judges you against the computer on the same errors. We validated the model with Qiskit Aer, 330 000 shots, and the game shows the real lesson: bigger codes stop helping above the threshold, but measuring every round keeps you safe. AI-assisted, fully disclosed.
