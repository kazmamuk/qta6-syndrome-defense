# Phase 5 — browser validation

Production build (`npm run build`, served by `vite preview` or, for the archive, by `python3 -m http.server`) exercised end to end in three engines through Playwright 1.63: **Chromium 158.0.8127.36**, **Firefox 155.0** and **WebKit 26.6**. "WebKit" is Playwright's build of the engine: **it is not Safari on an Apple device, and Safari-specific behaviour (iOS audio policy, viewport chrome, gestures) is untested.** All three ran in headless mode on Linux; nothing was run on Windows or macOS browsers (only the unit/build smoke jobs run there in CI).

The whole matrix below was executed from an empty directory — a fresh `git clone`, a virtualenv from `requirements-lock.txt` and `npm ci` — by `scripts/clean_room_check.sh` on commit `428858d`; every suite passed in every engine.

## Results per suite (identical in the three engines unless stated)

| Suite | What it does | Result |
|---|---|---|
| `campaign` | plays **all 29 missions** through the real interface with each mission's winning strategy, unlock order enforced, then the campaign-complete screen; scans the **briefing, the executed workspace and the result screen of every mission for raw LaTeX** (101 states) | 29/29 pass, 0 raw LaTeX, 0 console errors |
| `demo` | the six-mission **Quick Demo**; checks the demo save is separate and the campaign save is untouched | 6/6, demo-complete screen shown, campaign save untouched |
| `n1_paths` | the final mission along **both paths**: a feasible plan that misses a target (alternate ending, advice, nothing saved, retry with the full 150-credit budget) and then a winning plan (all three subsystems restored, success ending, saved); scans every stage and ending for raw LaTeX (15 states) | 9 checks + 0 raw LaTeX, in each engine |
| `math` | Codex (both tabs) and the briefing and result detail panels of ten representative missions, every `<details>` open, at 1280 × 900, 390 × 844 and 390 × 844 with enlarged text (66 screen states) | 0 render errors, 0 raw LaTeX, 0 console issues, 0 pages wider than the viewport, 0 display equations overflowing without scrolling; 336 KaTeX nodes (Firefox, WebKit) |
| `keyboard` | real key presses: A1 keyboard-only, lattice target by Enter/Space, Ctrl+Z, dialog focus entry/trap/Escape/return, intro Escape, skip link | 11/11 |
| `responsive` | 10 viewports × 20 screens (intro gate, title, map, briefing, every workspace type, result, N1 stages, Codex, Settings, Credits, Sandbox, **Quick Demo hub**) = **200 combinations**: no horizontal overflow, no clipped control | 0 problems |
| `a11y` | axe-core 4.14.1 (wcag2a/aa, 21a/aa, 22aa, best-practice), **34 scans** at 1280 × 720 and 390 × 844 | 0 violations |
| `a11y_tree` | accessibility-tree structure on 21 states (3 viewport modes): one `main`, a heading, every control and dialog named (native `<label>` counted), no duplicate ids, no overflow | 0 problems |
| `audio` | AudioContext lifecycle on the real page (see below) | Chromium and WebKit: all assertions; **Firefox: not observable here** |
| `subpath` | serves the build at `/quantumgrad/` on a non-local host name with 404 for everything outside the prefix; plays A1, reloads, checks saved progress | pass, 0 requests outside the prefix, 0 failed requests |

Also in CI per commit: the 190 Vitest tests, the type check, the production build, the 282 Python tests, the smoke benchmark, the schema-validated export and the notebook execution.

### Audio lifecycle (what the suite asserts)

No `AudioContext` exists before the player opts in; the intro runs on the audio clock; muting creates **no** voices and leaves **0** live voices; unmuting resumes; a hidden tab suspends the context and a visible tab resumes it; exactly one context exists in total. **Chromium and WebKit** satisfy every assertion. **Firefox:** the context stays `suspended` after the user gesture because the container has no audio output device, so the lifecycle could not be observed there (`results/phase5/audio_lifecycle_firefox.json` records this as "unverifiable", not as a pass). The unit tests (a fake Web Audio implementation) cover the same lifecycle independently of any engine.

## Engine-specific findings (all fixed)

| Engine | Finding | Fix |
|---|---|---|
| Firefox | `mathvariant="script"` from `\mathcal` triggered a deprecation warning on every Codex view | symbol replaced; unit test forbids script/fraktur variants |
| Firefox, WebKit | the **sticky mission HUD covered the circuit and lattice targets** on phones and short screens (the phone override sat before its base rule in the stylesheet) — Chromium's scroll strategy had hidden it | rule order fixed, HUD static on narrow/short screens; `tests/css_cascade.test.ts` fails on the old CSS |
| Firefox | keyboard audit assumed focus wraps at the end of the page | audit searches forward and backward |
| WebKit | reports a cancelled optional-API probe ("Fetch API cannot load …/api/health") as a *page error* when an audit navigates away mid-request; this failed the CI `browser (webkit)` job on commits `f2fec01` and `1fe3182` | the responsive audit ignores exactly that message (a cancelled request, not an application error); the probe itself moved to the moment the Sandbox opens, so playing never makes an `/api/` request |
| all | raw LaTeX in the N1 status checklist (found by looking at a screenshot) | rendered through the math component; the campaign and N1 audits now scan for it |

## Not tested

Safari on macOS/iOS; Chrome, Edge, Firefox on Windows or macOS; Android Chrome; any physical device or touch screen (touch is emulated); screen readers; browsers older than the Playwright builds above; hardware audio output (waveforms were measured offline, see `phase5_audio_audit.md`); the live Sandbox together with the Python API in a browser beyond the unit and API tests (the Sandbox screen is exercised without an API and with a mocked one).
