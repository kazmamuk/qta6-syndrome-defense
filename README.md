# QTA6: Syndrome Defense

**A real-time quantum error-correction game.** Quantum City's quantum network is failing. Errors hit the qubits of a surface code and you cannot see them. You see only the stabilizer checks that light up (the syndrome), and you fix qubits by clicking them before a chain of errors crosses the code. A Union-Find decoder that we implemented judges every checkpoint. Every number in the game is computed live in your browser.

QuantumGrad Qiskit Fall Fest 2026 · **Beyond** track · McGill University challenge *Gamifying Quantum Error Detection, Mitigation and Correction*.

![The campaign map of Quantum City](docs/screenshots/campaign/02_map.png)

## Play

| Way to play | How |
|---|---|
| **Portable release** (no install) | [`submission/release_defense/QTA6-v1.0-static.zip`](submission/release_defense). Unzip it, run `py -m http.server 8080` (Windows) or `python3 -m http.server 8080` in the folder, then open <http://localhost:8080/>. |
| **From source** | `cd frontend && npm ci && npm run build && npm run preview`, then open <http://127.0.0.1:4173>. |
| **Demo video** | [`submission/demo/Syndrome_Defense_demo.mp4`](submission/demo): a screen recording of the running game. |

The game needs no server and no Python. Press **Quick Demo** on the title screen for a 3-minute guided tour.

## The game

**One loop, six districts.** Each district of Quantum City is a Syndrome Defense mission that adds one new idea. The three pillars of the challenge are learned by playing them, not by reading about them.

| # | District | Pillar | What is new | New tool |
|---|---|---|---|---|
| 1 | Quantum Academy | basics | Hidden errors; a tile lights when an odd number of its qubits are broken; chains light only their ends | Decoder hint |
| 2 | Neon Labs | **detection** | Watch qubits; throw a bad round away instead of risking a heart | Sentinel, Discard round (post-selection) |
| 3 | Sunset Bay | **mitigation** | Fake lights from readout errors: a fake light blinks for one round, a real one stays | Re-measure |
| 4 | Quantum Core | **correction** | Choose the code size d = 3, 5 or 7; above the threshold a bigger code fails *more*; phase flips | Decoupling shield |
| 5 | Circuit Harbor | resources | A hidden hot qubit and cosmic-ray bursts; every tool costs credits | Calibrate |
| 6 | Nexus Central | final | Everything at once, plus leakage | Reset |

Between waves you buy tools with the credits you earn and carry up to three (keys 1, 2, 3). Every district gives up to three stars. Each mechanic stands for a real effect or technique, and the simplifications we make are listed in [`docs/defense_campaign.md`](docs/defense_campaign.md).

**Also in the game**
- **Endless mode:** the original 8-wave game with Easy, Normal and Expert.
- **Quick Demo:** a guided tour for a first-time player.
- **Circuit Lab:** drag gates onto two qubits and watch an exact simulation.
- **Quantum Codex:** plain-language concepts, including a Union-Find page.
- **Settings** and **Credits**.

| | |
|---|---|
| ![A district briefing](docs/screenshots/campaign/03_briefing.png) | ![The shop between waves](docs/screenshots/campaign/04_shop.png) |
| ![Fake lights and the tool bar](docs/screenshots/campaign/05_fake_lights.png) | ![A cosmic-ray warning](docs/screenshots/campaign/06_cosmic.png) |
| ![Union-Find at a checkpoint](docs/screenshots/defense/04_union_find_checkpoint.png) | ![You vs the algorithm](docs/screenshots/defense/20_threshold_chart.png) |

## The science

- **Code and noise.** Rotated surface code, d = 3, 5, 7, under code-capacity noise: independent bit and phase flips on the data qubits, with a perfect final readout at each checkpoint. Readout errors in the campaign change only what the player sees. Details: [`docs/defense_campaign.md`](docs/defense_campaign.md).
- **Decoder.** We wrote a Union-Find decoder (Delfosse and Nickerson, *Quantum* 5, 595 (2021)): half-edge cluster growth followed by a peeling decoder, in [`frontend/src/defense/code.ts`](frontend/src/defense/code.ts). The checkpoint animation shows it step by step.
- **Checked against Qiskit.** The failure rates shown when you choose a code size come from a Qiskit Aer stabilizer simulation of the syndrome-extraction circuit (330 000 shots), decoded with the same algorithm. The stabilizer checks agree with the game's lattice in every shot. The d = 7 and d = 3 curves cross at p ≈ 0.08–0.11. Script: [`scripts/defense_qiskit_validation.py`](scripts/defense_qiskit_validation.py); report: [`docs/defense_mode_validation.md`](docs/defense_mode_validation.md).
- **Fair comparisons.** Every error lands identically in three frames: yours; the computer alone, which decodes every round and sees the same lights you do; and a "nobody touches anything until the check" frame. The end screen compares your failure rate per wave with the computer and with the Qiskit curves.
- **Tested.** Unit tests cover:
  - stabilizer algebra and logical operators
  - the decoder clearing every syndrome and correcting every error of weight ≤ (d − 1)/2
  - threshold behaviour
  - every campaign mechanic and the shop

  End-to-end browser scripts cover gameplay, layout at four screen widths, keyboard use and accessibility.

![Union-Find logical failure vs p for d = 3, 5, 7 (Qiskit Aer)](results/figures/defense_uf_threshold.png)

The repository also contains the earlier Python engine of this project (`src/qta6`, Qiskit, Stim, PyMatching), with its tests and benchmark results under `results/`. It is kept as scientific background and is not used by the game.

## Reproduce

```bash
cd frontend && npm ci
npm run typecheck && npm test          # unit tests
npm run build && npm run preview       # the game at http://127.0.0.1:4173
npx playwright install chromium        # browser audits, e.g.:
node e2e/layout_audit.cjs              # every screen at 390, 768, 1280, 1920 px
```

Qiskit validation (Python 3.12): `pip install qiskit qiskit-aer matplotlib && python scripts/defense_qiskit_validation.py`.

## Limitations

- Code-capacity noise only. Measurement errors appear as fake lights for the player, but the checkpoint readout is perfect; we do not decode in space and time.
- The campaign mechanics are teaching models with fixed parameters (listed in [`docs/defense_campaign.md`](docs/defense_campaign.md)), not calibrated device noise.
- There has been no quantum-hardware run, no human playtest and no screen-reader test.
- No licence has been chosen yet.

More: [`docs/known_limitations.md`](docs/known_limitations.md).

## Team and AI assistance

**AI assistance (disclosed as the competition requires).** AI coding assistants wrote the code, tests, documentation, procedural artwork (SVG generated by code) and audio (Web Audio synthesis) in this repository. They also ran the tests and browser audits, and produced the screenshots, presentation and demo recording from the running code.

The Syndrome Defense game and its campaign were written on 28–29 Nov 2026 by Claude Code (Claude Opus 5.5) as coordinator, with sub-agents (Claude Opus 5.5 and Claude Sonnet 5.5). Google Gemini (through the Antigravity CLI) did independent read-only scientific reviews, and its valid findings were fixed.

A team member directed the work:
- chose the direction (turn the earlier mission-based game into one Syndrome Defense campaign)
- reported the interface defects found while playing
- chose the features
- decides what is submitted

No result was typed in by hand: all numbers come from running the code. Commits carry a team member's Git identity, but **the work in them is AI-generated**. The team must review and understand it before presenting it.

**Earlier version.** This game grew out of a teammate's earlier QTA6 prototype: a 29-mission campaign replaying a Python engine. Its opening, art, sound, Circuit Lab and Codex are kept here.

**Team contributions.** *The team must add here, before submitting, what each member actually did.*

## Credits

Built for QuantumGrad Qiskit Fall Fest 2026. All artwork is original procedural SVG and all sound is synthesised in the browser. Bundled third-party components are KaTeX (MIT), React (MIT) and the Orbitron, Rajdhani, Inter and JetBrains Mono fonts (SIL OFL 1.1); the inventory is in [`docs/asset_manifest.md`](docs/asset_manifest.md).

QTA6 is an independent project. It is not affiliated with, endorsed by or derived from any commercial game, and uses none of their assets. All rights are reserved by the project owner until a licence is added.
