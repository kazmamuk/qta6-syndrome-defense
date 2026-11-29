# What to submit: QuantumGrad Qiskit Fall Fest 2026 · Syndrome Defense

**Deadline: 29 November 2026, 17:00 CET.** One entry per team, track **Beyond**. The form fields were read from the official form on 28 November 2026 (Google Form "QuantumGrad Qiskit Fall Fest 2026 Hackathon Project Submission"). Re-check the form before use: the fields below may have changed.

## Form fields

| Field | What it needs |
|---|---|
| Your email | the team leader's address (team input) |
| Track | Beyond |
| Team name | as registered (team input) |
| Team leader name | as registered (team input) |
| Public project repository URL | planned: `https://github.com/kazmamuk/qta6-syndrome-defense` (not yet published; the repository must be public) |
| Demo or working notebook URL | a link to the demo video or to the playable game; see the deliverables below |

Nothing about the team (name, members, contributions) has been invented in this repository.

## Deliverables

| What | Where |
|---|---|
| Game (portable, no install; to be rebuilt from the final source) | `submission/release_defense/QTA6-v1.0-static.zip` and `.sha256` |
| Presentation (11 slides) | `submission/presentation/Syndrome_Defense.pptx` and `.pdf` |
| Demo video (screen recording of the running game) | `submission/demo/Syndrome_Defense_demo.mp4` |
| Write-up | `submission/project_writeup.md` |
| README (problem, approach, how to run, what next, AI assistance) | `README.md` |
| Validation | `docs/defense_mode_validation.md`, `docs/defense_campaign.md`, `docs/known_limitations.md` |

The files `submission/release/`, `submission/demo/QTA6_demo.mp4` and `submission/presentation/QTA6_presentation.*` belong to the earlier 29-mission prototype and are not part of this submission.

Run the game: unzip, then `python3 -m http.server 8080` in the folder (Windows: `py -m http.server 8080`) and open <http://localhost:8080/>. Opening `index.html` from disk does not work.

## Checks only the team can do

- [ ] Every team member has an IQM Resonance account; the rules make an entry valid only if all members are registered.
- [ ] The team is registered (1–5 people, each in one team only; see the terms for age and country rules).
- [ ] The leader's email, team name and leader name are typed as registered.
- [ ] In the README section "Team and AI assistance", add what each member actually did. The README discloses that AI assistants wrote the code, tests, documentation, artwork and audio. Personal work is part of the score, and undisclosed AI use is a rules violation.
- [ ] Replace `[team names]` in `project_writeup.md` and `DEFENSE_PITCH.md`.
- [ ] Play the Quick Demo and the six districts yourselves, on a phone too. The game has had no human playtest. Read the write-up and be ready to defend its claims.
- [ ] Decide on a licence for the public repository, if you want one.
- [ ] After the repository is public, open its link in a private window to confirm.
