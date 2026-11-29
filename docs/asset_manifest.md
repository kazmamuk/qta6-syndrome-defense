# Asset manifest

All assets were created during the competition window (27–28 November 2026 in this repository's history). **Creation method for every visual and audio asset: written as TypeScript/SVG/Web Audio code by the AI coding assistant used for this phase;
no image-generation, audio-generation or stock tool was used and nothing was downloaded** (so there is no external source to attribute). "AI-generated" below therefore means *AI-authored code that renders the asset*.

**Project license: none has been chosen yet.** Until the owner adds one, all rights in the original assets are reserved by the project owner. Third-party items keep their own licenses.

| Asset | File / symbol | Method | License | AI-authored |
|---|---|---|---|---|
| QTA6 wordmark | `frontend/src/art/index.tsx` → `Logo` | hand-written stroked SVG paths, mask, gradient | project (unlicensed yet) | yes |
| Opening sequence: four illustrated physicist portraits (Bohr, Feynman, Bell, Shor) and their scientific backdrops (Bohr atom and energy levels, Feynman diagrams and a circuit, entanglement and CHSH, the [[9,1,3]] code) | `frontend/src/art/physicists.tsx`, `frontend/src/screens/Opening.tsx` | hand-written SVG paths, gradients and text; drawn while looking at public-domain / CC BY reference photographs for features only — **no photograph is embedded, traced or stored** (provenance and licences: [`portrait_provenance.md`](portrait_provenance.md)); real persons, stylized, no endorsement claimed | project | yes (AI-authored vector code) |
| Skyline, sky, sun, stars, water, palm | `CityBackdrop`, `Sky`, `Stars`, `Skyline`, `Water`, `Palm` | seeded PRNG (mulberry32) generated rectangles, paths, gradients | project | yes |
| 6 district scenes | `DistrictScene(id)` | per-district motifs (dome/tower, circuit traces, sails/dishes, server towers, cranes/containers, central tower) | project | yes |
| Quantum City map | `MapSea`, `MapBlocks`, `MAP_DISTRICTS` | SVG shoreline, canal, bridges, piers, boats, palms, isometric blocks | project | yes |
| 6 character portraits | `Portrait` | parametric SVG busts | project | yes |
| 20 icons | `Icon` (lock, check, cross, settings, help, exit, play, map, book, flask, info, star, undo, reset, volume, mute, chip, warn, skip, users) | simple geometric stroke paths drawn for this project (not copied from an icon set) | project | yes |
| Favicon | `frontend/public/favicon.svg` | SVG | project | yes |
| Charts (bars, scatter, extrapolation, histogram, circuit, lattice) | `components/*.tsx` | generated from data | project | yes |
| Sound identity: original multi-track soundtrack (a 90 BPM funk-inspired **opening and menu** track with a 4-bar intro and an 8-bar loop, campaign, laboratory ambience, final-mission tension, success, sting), 22 interface cues | `frontend/src/audio/{voices,tracks,sfx,synth}.ts` | Web Audio oscillators, envelopes, filters, noise, shared by the live engine and the offline renderer (`audio/lab.ts`); nothing sampled, no melody or recording from any existing work | project | yes |
| Orbitron 5.3.0, Rajdhani 5.3.0, Inter 5.3.0, JetBrains Mono 5.3.0 | npm `@fontsource/*` → `dist/assets/*.woff2` (the unused `.woff` fallbacks are no longer shipped) | third-party fonts, latin subsets | SIL Open Font License 1.1 | no |
| Mathematical typesetting | npm `katex@0.19.1` → lazy chunk, `katex.css`, 13 `KaTeX_*.woff2` faces (192.7 kB) | third-party library and fonts, woff2 only | MIT (KaTeX); KaTeX fonts under their own free licences shipped in the package | no |
| Screenshots | `docs/screenshots/phase5/*.webp` (22, final production set), `docs/screenshots/phase4/*.webp` (24, historical), `docs/screenshots/baseline/*.png` (9), `docs/screenshots/*.png` (7, Phase 3) | captured from the running application with Playwright | project | derived from the above |

**Not used:** any Rockstar Games / Take-Two material, GTA assets, logos, lettering, maps, characters, textures, soundtracks or screenshots; any commercial game music; any downloaded image; any raster artwork in the shipped bundle
(the bundle contains JS, CSS, fonts, the Qiskit validation JSON and the SVG favicon). Third-party **code** dependencies and their licenses are listed in [`dependency_audit.md`](dependency_audit.md).

## Release material (Syndrome Defense)

| Asset | File | Method | AI-authored |
|---|---|---|---|
| Demo recording | `submission/demo/Syndrome_Defense_demo.mp4` | screen recording of the running production build (Playwright-driven, silent); no mock-up | scripted by the assistant |
| Presentation (11 slides) | `submission/presentation/Syndrome_Defense.pptx` (+ PDF) | built from screenshots of the running game and the Qiskit validation figure | yes |
| Write-up | `submission/project_writeup.md` | Markdown by the assistant | yes |
| Static archive | `submission/release_defense/QTA6-v1.0-static.zip` | built from `frontend/` (to be rebuilt after the last change) | build output |
| Validation figure | `results/figures/defense_uf_threshold.png` | `scripts/defense_qiskit_validation.py` (Qiskit Aer) | yes (code) |

The files of the earlier 29-mission prototype (`submission/release/`, `QTA6_demo.mp4`, `QTA6_presentation.*`, the notebook) are kept for history and are not part of the Syndrome Defense submission.

Third-party licence texts for the bundled components are shipped inside the archive (`THIRD_PARTY_NOTICES.txt`).

## Studio logo and opening sequence (final release)

| Asset | Files | How it was made | Licence / provenance |
|---|---|---|---|
| **GTU QOS GAMES studio logo** (rounded gradient square with a heavy slanted GQ and a star, studio name, PRESENTS) | `frontend/public/brand/gtu-qos-games-logo.svg` (full lock-up on black), `gtu-qos-games-emblem.svg` (emblem alone), `frontend/src/art/studioLogoData.ts` (generated), `frontend/src/art/StudioLogo.tsx`, `scripts/make_studio_logo.py` | the emblem is geometric SVG generated by the script (the letters are strokes, not a font and not traced from any mark); the two lines of lettering use Orbitron 800 and Rajdhani 700 (SIL OFL 1.1, from `@fontsource`) converted to outlines | original; the name GTU QOS GAMES was supplied by the project owner (no trademark search was made); inspired only by the square-emblem convention of game-studio logos |
| Vice City Classic palette and light theme | `frontend/src/styles.css` tokens, `src/art/index.tsx` palettes, component colours | design tokens; cyan `#01CDFE`, purple `#B967FF`, pink `#FF71CE`, gradient `linear-gradient(90deg,#01CDFE,#B967FF,#FF71CE)`; contrast values in `art_direction.md` §1 | project colours (no third-party asset) |
| Typeset formulas on the posters | `PosterMath` in `src/art/physicists.tsx` | KaTeX (already a dependency, MIT) renders the LaTeX over the SVG | MIT |

The previous studio intro (emblem, skyline, emergency broadcast, title reveal) and its `StudioEmblem` artwork were **removed**; the opening is now: black screen → studio logo (5 s) → four physicists → menu (`art_direction.md` §5). Reference photographs for likeness were retrieved from Wikimedia Commons (public domain, CC BY 3.0, CC BY 4.0) and **looked at only**; the table, authors and licences are in `portrait_provenance.md`. The music for it is original (`frontend/src/audio/tracks.ts`, track `menu`) and shares no melody with any existing piece, including the *Grand Theft Auto: San Andreas* theme, which was not consulted or reproduced; QTA6 remains independent of Rockstar Games and Take-Two Interactive.
