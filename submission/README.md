# Submission package

One coherent package for the QuantumGrad Qiskit Fall Fest 2026 entry (Beyond track). **Start with [`SUBMIT_THIS.md`](SUBMIT_THIS.md)**: it lists the verified form fields, which link to enter, the single owner action that enables the live game and the checks only the team can do.

| File | What it is |
|---|---|
| [`SUBMIT_THIS.md`](SUBMIT_THIS.md) | exact form answers, link decision, owner actions |
| [`project_writeup.md`](project_writeup.md) / [`.pdf`](project_writeup.pdf) / [`.tex`](project_writeup.tex) | the short write-up (the `.tex` is pandoc-generated and not compiled) |
| [`presentation/`](presentation) | six-slide deck (`.pptx` and a PDF export), built from the real screenshots and benchmark data |
| [`demo/QTA6_demo.mp4`](demo/QTA6_demo.mp4) | scripted, silent, caption-annotated recording of the production build (1 min 44 s) |
| [`release/`](release) | `QTA6-v1.0-static.zip` (the playable game, no install) and its SHA-256 |
| [`screenshots/`](screenshots), [`figures/`](figures) | the images used by the write-up (the full set is in `../docs/screenshots/phase5/`) |
| [`release_manifest.json`](release_manifest.json) | every file above with size and SHA-256, and the commit it was verified at |

The runnable notebook is [`../notebooks/qta6_scientific_demo.ipynb`](../notebooks/qta6_scientific_demo.ipynb). Rebuild commands: `python scripts/build_writeup.py`, `python scripts/build_presentation.py`, `node frontend/e2e/record_demo.cjs`, `python scripts/make_release.py`, `python scripts/make_notebook.py --execute`, `python scripts/make_manifest.py`.
