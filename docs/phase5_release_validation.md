# Phase 5 — release validation

Everything here was run on **28 November 2026**. Statements that need a person or a repository administrator are marked as such; nothing is reported as passed unless a log or a file shows it.

## 1. Clean-room run (commit `428858d`)

`scripts/clean_room_check.sh` clones the public repository into an **empty directory**, creates a new virtualenv from `requirements-lock.txt`, installs the frontend with `npm ci` and runs every gate. Nothing from the development tree is reused. Log: the script's `gates_summary.txt`.

| Gate | Result | Time |
|---|---|---|
| `git clone` (empty directory) | pass | 3 s |
| Python 3.12 virtualenv from the lock file + `pip install -e . --no-deps` | pass | 21 s |
| `python -m qta6.cli doctor` (environment diagnostics and smoke test) | pass | 6 s |
| `pytest` (full suite) | **282 passed** | 12 s |
| smoke benchmark (detection, mitigation, correction) | pass | 8 s |
| campaign export + JSON-schema validation (smoke profile) | pass | 12 s |
| notebook executed end to end (`scripts/make_notebook.py --execute`) | pass (13 cells) | 7 s |
| `npm ci` | pass | 2 s |
| `npm run typecheck` | pass | 1 s |
| Vitest | **190 passed**, 12 files | 12 s |
| `npm run build` | pass | 1 s |
| browser suites, Chromium 158 | **10/10 suites pass** | 266 s |
| browser suites, Firefox 155 | **10/10 suites pass** | 374 s |
| browser suites, WebKit 26.6 (Playwright) | **10/10 suites pass** | 349 s |
| static archive built | pass | 1 s |

The suites are listed in [`phase5_browser_validation.md`](phase5_browser_validation.md). The same run on the previous commit (`1fe3182`) found one failure — the WebKit responsive audit counting a cancelled optional-API probe as a page error — which was a test artifact and is fixed in `428858d`; it is recorded rather than hidden.

Not regenerated: the expensive standard benchmark (the numerical engine is unchanged; see `scientific_validation.md`).

## 2. Static release archive

`scripts/make_release.py` → `QTA6-v1.0-static.zip`: the production build (HTML, JS, CSS, the KaTeX and interface fonts as woff2, `data/campaign.json`), `START_HERE.txt`, `serve.py`, `THIRD_PARTY_NOTICES.txt` (KaTeX 0.19.1, React 19.3.1, the four `@fontsource` families, with licence texts), `VERSION.txt`. **733 kB, 40 files.**

| Property | Evidence |
|---|---|
| Contains no secrets, virtualenv, `node_modules`, caches, browser profiles or development paths | file list reviewed; `grep` for `/home/user`, `/root/`, `node_modules` over the extracted tree: no match |
| Deterministic | the same build gives the same bytes: the archive built in the fresh clone (`npm ci`) and the one built from the working tree have the **identical SHA-256 `acdc563b…f83f6`** (both at source commit `1fe3182`); the archive built at `428858d` differs from it in `VERSION.txt` only (`diff -rq` of the two extracted trees) |
| Committed copy | `submission/release/QTA6-v1.0-static.zip` + `.sha256` — `sha256sum -c` passes. Its `VERSION.txt` names `1fe3182`; the frontend sources have not changed since (later commits touch tests, e2e scripts, scripts and documentation) |

## 3. Extracted into an empty directory and played

The committed archive was verified, extracted into a new empty directory, served with the documented command `python3 -m http.server 8080 --bind 127.0.0.1`, and driven by the same suites as the source build:

| Check | Engine | Result |
|---|---|---|
| all 29 missions through the UI, unlock order, campaign-complete screen; 101 screens scanned for raw LaTeX | Chromium | 29/29, 0 raw LaTeX, **no console errors** |
| Quick Demo (six missions, separate save) | Chromium, Firefox, WebKit | 6/6 in each |
| N1 failure path then success path, 15 states scanned | Chromium, Firefox, WebKit | `ok` in each, 0 raw LaTeX |
| mathematics: 66 states incl. phone and enlarged text | Chromium | 336 KaTeX nodes, 0 errors, 0 raw LaTeX, 0 overflow |
| audio lifecycle | Chromium | muted creates no voices, resume after unmute, suspend when hidden, one context |
| asset types | — | `data/campaign.json` as `application/json`, `.woff2` as `font/woff2`, JS as `text/javascript` |
| the bundled helper `python3 serve.py 8090` | — | serves the folder (HTTP 200 for the page and the data file) |

**Opening `index.html` directly from disk (`file://`) does not work and is not claimed to:** observed blank pages in Chromium (module script blocked) and WebKit (CORS for origin `null`); Firefox rendered the intro but this was not tested further. The instructions therefore always say "serve it over http".

Not tested: Windows or macOS shells for the launch commands (`py -m http.server` is the documented Windows form); a real phone; Safari.

## 4. Notebook

`notebooks/qta6_scientific_demo.ipynb` (stored outputs, 13 cells, about 7 s on the CI machine): Paulice detection with exact post-selection, fixed-budget mitigation with the Richardson identity asserted, Stim/PyMatching memory experiments with Wilson intervals, an exact Pareto front, and the 77-of-252 count recomputed from the committed benchmark. It is executed **in CI** (Python job) and **in the clean room** above. Public link (HTTP 200 without login): `https://github.com/emreq3/quantumgrad/blob/main/notebooks/qta6_scientific_demo.ipynb`. Its small trial counts are labelled as such; the headline numbers it prints match the committed benchmark (51/60 000, 11 and 1 logical failures, Σγ² = 167/32).

## 5. GitHub Actions

| Commit | CI | Note |
|---|---|---|
| `f6671f3` (flaky-test fix) | success, 7/7 jobs | first run with the Windows fix |
| `822ccd7` | success | |
| `f2fec01`, `1fe3182` | **failure** in `browser (webkit)` only | the cancelled-probe page-error artifact above |
| **`428858d`** (last code commit) | **success, 7/7 jobs**: python (incl. notebook), frontend, browser × 3, smoke on Windows and macOS | |

The Windows job passed on the commits after the fix; one green run is not proof of stability by itself — the stability evidence is the root-cause reproduction and the 12 repeated local runs (`phase5_bug_register.md`, P5-19). Later commits change documentation only; the Actions tab shows their runs. The Pages workflow is skipped by design until Pages is enabled.

## 6. Public status

Repository `emreq3/quantumgrad`: **public** (`private: false`; unauthenticated HTTP 200 for the repository, the notebook, the write-up PDF and the demo recording). The assistant did **not** change its visibility. **GitHub Pages: not enabled** (`has_pages: false`); the live URL does not exist and no claim is made that it does. Enabling it is a repository-owner action (`../submission/SUBMIT_THIS.md` §3).

## 7. Performance and API (re-measured)

Four repeated measurements in Chromium (`phase5_performance.md`): throttled mobile-like title screen **1.44–1.80 s** (was 3.19 s before the Phase 5 optimization), desktop 252–324 ms (unchanged), mission start 53–92 ms. Local API load test repeated (`results/phase5/api_load_final.json`): 300/300 health checks 200, flood of malformed requests 50 × 413 + 150 × 422, **0 unexpected 5xx**, server alive afterwards; the number of 503 answers to the heavy burst varies with timing (1–6 of 12), which is the concurrency limit working. Extensions re-run: byte-identical results apart from wall-clock, 18 tests pass.
