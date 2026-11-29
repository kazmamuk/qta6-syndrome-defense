# SUBMIT THIS — QuantumGrad Qiskit Fall Fest 2026 · QTA6

**Deadline: 29 November 2026, 17:00 CET.** One entry per team. This file was checked against the live official pages on **28 November 2026**; the form was **not** submitted by the assistant and must be submitted by the team.

Official sources read for this file: the hackathon page (`quantumgrad.com/qiskit-fall-fest-2026/hackathon`), the terms page (`…/terms`), the event repository (`github.com/quantumgrad/Qiskit-Fall-Fest-2026`) and the submission form itself.

## 1. The form (verified field list)

Form: <https://docs.google.com/forms/d/e/1FAIpQLSdvtExSVxlkk_BC-Bdo_ZRzVP6OnC9hNToVfChGa-s1c9EXYg/viewform> — "QuantumGrad Qiskit Fall Fest 2026 Hackathon Project Submission". Its own instructions: *submit one entry per team by November 29, 2026 at 17:00 CET; the public repository should include a README with the problem, quantum approach, how to run the project and what you would do next; if you used AI assistance, describe it in the README; include a short demo or a notebook that runs end to end.*

| # | Field (exact label) | Required | What to enter |
|---|---|---|---|
| 0 | Your email (collected by the form) | yes | **Team input required** — the team leader's real address |
| 1 | Which track are you entering? | yes | **Beyond** |
| 2 | Team name | yes | **Team input required** — the name the team registered with |
| 3 | Team leader name | yes | **Team input required** — the leader's real name |
| 4 | Public project repository URL | yes | `https://github.com/emreq3/quantumgrad` |
| 5 | Demo or working notebook URL | yes | see §2 — one link, decided by a rule that needs nothing but a browser |

Nothing about the team (name, leader, e-mail, members, contributions) was invented in this repository.

## 2. Which link goes into field 5 — the decision

| Option | Link | Status on 28 Nov 2026 |
|---|---|---|
| **A — live playable game** | `https://emreq3.github.io/quantumgrad/` | **Does not exist yet.** GitHub Pages is not enabled for the repository (`has_pages: false`), and an assistant session cannot enable it (repository-settings writes are refused). Needs one owner action, §3. |
| **C — executed notebook** | `https://github.com/emreq3/quantumgrad/blob/main/notebooks/qta6_scientific_demo.ipynb` | **Verified**: HTTP 200 without login, renders on GitHub with stored outputs; executed from start to finish in a clean clone (see `docs/phase5_release_validation.md`) and in CI. |
| B — recorded gameplay | `https://github.com/emreq3/quantumgrad/blob/main/submission/demo/QTA6_demo.mp4` | Exists and loads (HTTP 200); a real 1 min 44 s caption-annotated screen recording of the game (scripted, silent). Not hosted on a video platform; do not present it as a human playthrough. |

**Rule — enter exactly one of these:**

1. If you have done §3 **and** `https://emreq3.github.io/quantumgrad/` opens the game in a private/incognito window and the Quick Demo can be started → enter **Option A** (the judges can play, which is the strongest option for technical execution and presentation).
2. Otherwise enter **Option C, the notebook link**. It is verified today and satisfies the form's "working notebook" field and the event rule "a short demo or runnable notebook".

Whichever you choose, the game itself is also playable from the **release archive** (§5) and from the README's two-command local run; mention it in the repository README (already done), not in the form.

## 3. The one owner action that enables the live game (≈ 2 minutes)

1. On GitHub: repository **Settings → Pages → Build and deployment → Source: "GitHub Actions"**.
2. **Actions → "Deploy static game (GitHub Pages)" → Run workflow** (branch `main`). It builds, type-checks, tests and publishes only the validated build. (Optionally also set the repository variable `PAGES_ENABLED=true` so that every push redeploys.)
3. Wait for the green run, then check from any machine:
   ```bash
   curl -sI https://emreq3.github.io/quantumgrad/ | head -1        # expect: HTTP/2 200
   curl -s  https://emreq3.github.io/quantumgrad/data/campaign.json | head -c 120
   ```
   and open the URL in a private window: the opening (four physicist posters, about 11 s) plays, **Quick Demo** starts, a mission can be played, mathematics is typeset.
4. If anything fails, do not spend the last hours on it: use Option C.

**The repository must stay public** (event rule). Do not change its visibility. A project licence has **not** been chosen (the terms say a public repository is published under whatever licence the team applies); choosing one is the team's decision — see `docs/known_limitations.md`.

## 4. Files that already exist in the repository

| What | Where |
|---|---|
| README (problem, quantum approach, how to run, what next, AI assistance) | `README.md` |
| Write-up (Markdown / PDF / LaTeX source) | `submission/project_writeup.md`, `.pdf`, `.tex` (the `.tex` is pandoc-generated and **not compiled**: no TeX engine was available; the PDF was printed with headless Chromium and checked by eye) |
| Presentation (six slides) | `submission/presentation/QTA6_presentation.pptx` and `.pdf` |
| Demo recording (silent, captioned, scripted) | `submission/demo/QTA6_demo.mp4` |
| Runnable notebook | `notebooks/qta6_scientific_demo.ipynb` (rebuild/execute: `python scripts/make_notebook.py --execute`) |
| Portable static game (no install) | `submission/release/QTA6-v1.0-static.zip` + `.sha256` |
| Screenshots / figures | `docs/screenshots/phase5/`, `submission/screenshots/`, `submission/figures/` |
| Claims, limits, validation | `docs/scientific_claims_register.md`, `docs/known_limitations.md`, `docs/phase5_*.md` |

Verified commit: **428858d3ed8a7065dca060b28c5c51a71df4b374 (`428858d`)** (last code commit; later commits change documentation only). Continuous-integration status for it is recorded in `docs/phase5_release_validation.md`.

## 5. Playing without Pages (for the README link and for judges)

```bash
unzip QTA6-v1.0-static.zip && cd QTA6-v1.0-static
python3 -m http.server 8080          # Windows: py -m http.server 8080
# open http://localhost:8080/        (opening index.html directly from disk does not work)
```

## 6. Checks only the team can do (the assistant cannot, and has not pretended to)

- [ ] **Every team member has an IQM Resonance account** — the rules make a submission valid *only if all members are registered*. Registration is individual and must be done before the deadline.
- [ ] Team registered (1–5 people, each person in one team only; members at least 16 years old; not resident in an excluded country — see the terms).
- [ ] The team leader's e-mail, the team name and the leader's name typed exactly as registered.
- [ ] **Read the README's "Team and AI assistance" section and make it true**: it states that an AI coding assistant produced the repository's code, tests, documentation, artwork and audio, and leaves the team's own contributions for the team to describe. Add the real contributions of real people; do not leave it vague — "personal work" is 15 % of the score and undisclosed AI use is a rules violation.
- [ ] Play the Quick Demo yourselves; watch the opening and listen to its music (the audio has been measured, never listened to by a person; the physicist portraits are original illustrations of real people, so check you are comfortable with them); look at it on a phone; read the write-up and the claims you will defend in front of judges.
- [ ] Decide on a licence for the public repository, if you want one.
- [ ] Do **not** use IQM hardware credits for this project unless you decide to; nothing here needs them.
- [ ] Submit the form once, before 17:00 CET on 29 November, then reopen the repository link in a private window to confirm it is public.
