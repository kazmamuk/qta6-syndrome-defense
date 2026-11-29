# Submission checklist and completion evidence

**Nothing is submitted automatically.** The exact form answers are in [`../submission/SUBMIT_THIS.md`](../submission/SUBMIT_THIS.md). This page (1) maps each item of the final-phase brief to its evidence and (2) separates what only people can do.

Status words: **done and verified** · **done, partially verified** (what is missing is named) · **owner action** · **human review**.

## A. Completion checklist with evidence

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Fix the flaky Windows intro/audio tests | done and verified | root cause (cold lazy-chunk load racing a 1 s window) reproduced on Linux with injected delay; fix + guard test; 189→190 tests stable over 12 full runs incl. CPU contention; Windows CI green afterwards — `phase5_bug_register.md` P5-19, `phase5_release_validation.md` |
| 2 | `phase5_browser_validation.md` | done | [phase5_browser_validation.md](phase5_browser_validation.md) |
| 3 | `phase5_release_validation.md` | done | [phase5_release_validation.md](phase5_release_validation.md) |
| 4 | `phase5_summary.md` | done | [phase5_summary.md](phase5_summary.md) |
| 5 | Rewrite and simplify README | done | [README.md](../README.md); links checked by script |
| 6 | Final Phase 5 screenshots | done, each inspected | [docs/screenshots/phase5](screenshots/phase5) (22 production captures); `phase5_ux_review.md` |
| 7 | Known limitations | done | [known_limitations.md](known_limitations.md) |
| 8 | Asset manifest | done | [asset_manifest.md](asset_manifest.md) |
| 9 | Deployment documentation | done | [deployment.md](deployment.md) |
| 10 | Scientific validation documentation | done | [scientific_validation.md](scientific_validation.md), [scientific_claims_register.md](scientific_claims_register.md) |
| 11 | Clean static release archive | done and verified | `submission/release/QTA6-v1.0-static.zip` (+ `.sha256`); identical SHA-256 from a fresh clone with `npm ci` and from the working tree |
| 12 | Extract and test the archive in an empty directory | done and verified | `phase5_release_validation.md` §3 (Chromium: campaign 29/29, N1 both paths, maths, audio; Chromium, Firefox, WebKit: Quick Demo 6/6) |
| 13 | Full Python test suite | done and verified | 282 passed — clean-room log |
| 14 | Clean `npm ci` | done and verified | clean-room log |
| 15 | Frontend tests | done and verified | 190 passed (12 files) |
| 16 | Type checking | done and verified | `npm run typecheck`, clean-room log |
| 17 | Production build | done and verified | `npm run build`, clean-room log |
| 18 | Browser end-to-end tests | done and verified in Chromium, Firefox, WebKit (Playwright builds; WebKit is not Safari) | `phase5_browser_validation.md` |
| 19 | Final GitHub Actions results | see `phase5_release_validation.md` §5 (recorded once, for the last code commit; no per-commit documentation churn) | Actions tab |
| 20 | Final execution report | delivered in the session's closing message | — |

## B. Needs the repository owner

- [ ] **GitHub Pages** (the only thing between the current state and a live playable URL): `SUBMIT_THIS.md` §3. Until it is done and checked, the demo/notebook field gets the notebook link.
- [ ] **Licence** for the public repository (none chosen; the terms say a public repository is published under the licence the team applies).
- [ ] **Keep the repository public** (event rule).

## C. Needs people (not done, not claimed)

- [ ] **Every member has an IQM Resonance account** and is registered (submissions are valid only if all members are).
- [ ] Team name, leader name and e-mail typed as registered; the README's *Team contributions* paragraph completed with what each member really did.
- [ ] Human playtest ([human_playtest_protocol.md](human_playtest_protocol.md)), listening review ([audio_listening_checklist.md](audio_listening_checklist.md)), screen-reader and physical-phone checks ([phase5_accessibility.md](phase5_accessibility.md) checklist), independent scientific review of the [claims register](scientific_claims_register.md).
- [ ] Understand the implemented algorithms well enough to answer judges (the write-up and the claims register are the starting point).
- [ ] If hardware is wanted: the owner's credentials and credit budget ([iqm_adapter.md](iqm_adapter.md), [hardware_readiness.md](hardware_readiness.md)). No hardware job has been run and no IQM credits were consumed.

## D. Official requirements (read from the live pages on 28 November 2026)

Deadline **17:00 CET, 29 November 2026**. Public repository **and** a short write-up; a README covering the problem, the quantum approach, how to run it, what comes next and any AI assistance; a short demo **or** a runnable notebook; Qiskit used in a meaningful way; one form entry per team (fields in `SUBMIT_THIS.md`); every member registered on IQM Resonance. Judging: technical execution 35 % (scored partly automatically), originality 20 %, impact 15 %, presentation 15 %, personal work 15 % (AI assistance allowed, must be disclosed).
