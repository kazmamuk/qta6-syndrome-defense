"""Builds notebooks/qta6_scientific_demo.ipynb (source only) and, with --execute, runs it from start to finish and stores the outputs.

The notebook calls the real engine (``qta6``): Paulice spacetime checks with exact density-matrix post-selection, ZNE and readout
mitigation under fixed total shot budgets, Stim + PyMatching surface-code memory experiments and an exact Pareto front. It is deliberately
small (a few minutes on a laptop) and uses synthetic noise: it is a runnable companion to the game, not a replacement for the
benchmark suite (``python -m qta6.cli benchmark``).

    python scripts/make_notebook.py            # write the unexecuted notebook
    python scripts/make_notebook.py --execute  # write it, execute every cell, keep the outputs (what is committed)
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

import nbformat as nbf
from nbclient import NotebookClient

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "notebooks" / "qta6_scientific_demo.ipynb"

MD = nbf.v4.new_markdown_cell
CODE = nbf.v4.new_code_cell

CELLS = [
    MD("""# QTA6 — the scientific engine behind the game, end to end

QTA6 is a strategy game about **detecting, mitigating and correcting** quantum errors under limited qubits, shots and credits.
Every number a player sees comes from an executed simulation by the engine used here. This notebook runs four small experiments
with that engine, from a clean install:

1. **Detection** — Paulice spacetime Pauli checks with *exact* density-matrix post-selection: fidelity versus acceptance.
2. **Mitigation** — readout calibration and zero-noise extrapolation under a *fixed total shot budget* (calibration shots are charged).
3. **Correction** — rotated surface-code memory (Stim circuits, PyMatching decoding) with confidence intervals.
4. **Resource trade-offs** — an exact Pareto front over the detection strategies.

All noise models are **synthetic**; nothing here ran on quantum hardware. Run it with
`pip install -r requirements-lock.txt && pip install -e . --no-deps && pip install -e ".[notebook]"` and then open it in Jupyter, or
`python scripts/make_notebook.py --execute` to re-run every cell."""),
    CODE("""import platform, time
import numpy as np
import matplotlib
import matplotlib.pyplot as plt
import qiskit, qiskit_aer, stim, pymatching

from qta6.noise.profiles import PROFILES

matplotlib.rcParams.update({"figure.dpi": 110, "axes.grid": True, "grid.alpha": 0.25})
T0 = time.perf_counter()
print(f"python {platform.python_version()} | qiskit {qiskit.__version__} | qiskit-aer {qiskit_aer.__version__} | "
      f"stim {stim.__version__} | pymatching {pymatching.__version__}")
base = PROFILES["gate_dominated"].with_(ro01=0.01, ro10=0.01)   # two-qubit error 1 %, readout error 1 % (synthetic)
print("noise profile:", base.name, f"p2={base.p2}", f"readout={base.ro01}")"""),
    MD("""## 1 · Detection: spacetime checks trade acceptance for fidelity

`build_protected` places *k* Pauli checks (Paulice) around a random 4-qubit, depth-6 Clifford payload; `evaluate_protected` computes the
exact post-selected fidelity and the acceptance probability from the density matrix (no sampling noise). More checks raise the
fidelity of the **kept** shots but discard more of them — and every check is itself a noisy circuit."""),
    CODE("""from qta6.circuits.clifford import PayloadSpec, random_clifford_payload
from qta6.detection.evaluate import build_protected, evaluate_protected

SEEDS = (1, 2, 3)
KS = range(0, 5)
det = {k: [] for k in KS}
for seed in SEEDS:
    payload = random_clifford_payload(PayloadSpec(4, 6, seed))
    for k in KS:
        try:
            r = evaluate_protected(build_protected(payload, k, base, t_seed=seed), base)
        except ValueError as e:               # fewer than k checks can be placed on this payload
            print(f"seed {seed}, k={k}: not placeable ({e})"); continue
        det[k].append((r.unprotected_fidelity, r.postselected_fidelity, r.acceptance, r.extra_two_qubit_gates, r.ancilla_qubits))

summary = {}
print(f"{'checks':>6} {'F unprotected':>14} {'F post-selected':>16} {'acceptance':>11} {'extra 2q gates':>15} {'ancillas':>9}")
for k, v in det.items():
    if not v: continue
    a = np.array(v, dtype=float)
    summary[k] = a.mean(axis=0)
    u, f, acc, g, anc = summary[k]
    print(f"{k:>6} {u:>14.4f} {f:>16.4f} {acc:>11.3f} {g:>15.1f} {anc:>9.0f}")
print(f"mean over {len(SEEDS)} payload seeds; a documented configuration, not a guarantee")

fig, ax = plt.subplots(figsize=(5.4, 3.6))
ks = sorted(summary)
ax.plot([summary[k][2] for k in ks], [summary[k][1] for k in ks], "o-", color="#d0307c")
for k in ks: ax.annotate(f"{k} checks", (summary[k][2], summary[k][1]), textcoords="offset points", xytext=(6, 4), fontsize=8)
ax.axhline(summary[0][0], color="#1b8fa6", ls="--", label="unprotected circuit")
ax.set_xlabel("acceptance (fraction of shots kept)"); ax.set_ylabel("post-selected fidelity"); ax.legend(); ax.set_title("Detection: fidelity vs acceptance")
plt.tight_layout(); plt.show()"""),
    MD("""## 2 · Mitigation under a fixed total shot budget

Here the **whole budget** is spent either on the raw circuit or on a mitigated estimate; calibration and pilot shots are *charged* to the
same budget, so a method that looks better only because it used more shots cannot win. `evaluate_strategy` repeats each strategy
60 times to measure bias, variance and mean squared error (MSE) against the exact value. The Richardson coefficients for noise scale
factors (1, 3, 5) are checked against their closed form first."""),
    CODE("""from fractions import Fraction
from qta6.mitigation.zne import richardson_coefficients
from qta6.mitigation.experiments import evaluate_strategy, make_task, prepare_task_data, standard_strategies

g = richardson_coefficients((1, 3, 5))
print("Richardson gamma for scales (1,3,5):", np.round(g, 6), " sum gamma^2 =", round(float((g ** 2).sum()), 6), "(= 167/32 =", round(167 / 32, 6), ")")
assert np.allclose(g, [15 / 8, -5 / 4, 3 / 8]) and abs((g ** 2).sum() - 167 / 32) < 1e-12

task = make_task(3, 2, 4)                                   # 3 qubits, depth 2, payload seed 4
td = prepare_task_data(task, PROFILES["gate_dominated"])
chosen = ("unmitigated", "readout_tensor", "zne_linear_uniform", "zne_richardson3_uniform", "zne_richardson3_adaptive")
mit = {}
print(f"exact observable = {task.ideal:+.4f}")
print(f"{'budget':>7} {'strategy':<26} {'bias':>9} {'variance':>10} {'MSE':>10} {'MSE / unmitigated':>18}")
for N in (2000, 8000):
    results = {st.name: evaluate_strategy(td, st, N, 60, seed=1) for st in standard_strategies(3, N) if st.name in chosen}
    base_mse = results["unmitigated"].summary.mse
    for name in chosen:
        s = results[name].summary
        mit[(N, name)] = s.mse
        print(f"{N:>7} {name:<26} {s.bias:>+9.4f} {s.variance:>10.2e} {s.mse:>10.2e} {s.mse / base_mse:>18.2f}")

fig, ax = plt.subplots(figsize=(6.4, 3.4)); w = 0.38
for j, N in enumerate((2000, 8000)):
    ax.bar(np.arange(len(chosen)) + (j - 0.5) * w, [mit[(N, c)] for c in chosen], w, label=f"{N} shots")
ax.set_xticks(range(len(chosen))); ax.set_xticklabels([c.replace("_", "\\n") for c in chosen], fontsize=7)
ax.set_yscale("log"); ax.set_ylabel("MSE (60 trials)"); ax.legend(); ax.set_title("Mitigation MSE at a fixed total shot budget")
plt.tight_layout(); plt.show()
print("Mitigation can be WORSE than doing nothing; see section 5 for the committed 300-trial benchmark.")"""),
    MD("""## 3 · Correction: rotated surface code, Stim + PyMatching

`run_memory` samples a circuit-level-noise memory experiment from Stim, decodes it with minimum-weight perfect matching (PyMatching)
and counts logical failures. The 95 % Wilson interval is reported; when only a few failures are observed the interval is wide and the
point estimate must not be over-interpreted. Rounds equal the distance here (other round policies shift the numbers, which is why
the project claims **no threshold**)."""),
    CODE("""from qta6.correction.surface import run_memory

rows = []
print(f"{'p':>6} {'d':>2} {'shots':>7} {'failures':>8} {'p_L':>10} {'95% Wilson interval':>24} {'qubits':>7} {'qubit-rounds':>13}")
for p, shots in ((0.001, 60000), (0.01, 20000)):
    for d in (3, 5, 7):
        r = run_memory(d, d, p, shots, seed=11)
        lo, hi = r.estimate.wilson
        rows.append((p, d, r.estimate.p, lo, hi, r.failures))
        print(f"{p:>6} {d:>2} {shots:>7} {r.failures:>8} {r.estimate.p:>10.2e} [{lo:.2e}, {hi:.2e}] {r.active_qubits:>7} {r.qubit_rounds:>13}")

fig, ax = plt.subplots(figsize=(5.2, 3.5))
for p, col in ((0.001, "#1b8fa6"), (0.01, "#d0307c")):
    pts = [r for r in rows if r[0] == p]
    ax.errorbar([r[1] for r in pts], [max(r[2], 1e-7) for r in pts], yerr=[[max(r[2] - r[3], 0) for r in pts], [r[4] - r[2] for r in pts]],
                fmt="o-", capsize=3, color=col, label=f"physical p = {p}")
ax.set_yscale("log"); ax.set_xticks([3, 5, 7]); ax.set_xlabel("code distance d (rounds = d)"); ax.set_ylabel("logical failure probability")
ax.legend(); ax.set_title("Surface-code memory, circuit-level noise"); plt.tight_layout(); plt.show()
few = [r for r in rows if r[5] < 10]
if few: print("note: fewer than 10 failures observed for", [(r[0], r[1], r[5]) for r in few], "-> wide interval, not a precise suppression factor")"""),
    MD("""## 4 · Resource trade-offs: an exact Pareto front

Detection strategies from section 1 are compared on three objectives — post-selected fidelity (higher is better), acceptance (higher is
better) and extra two-qubit gates (lower is better). A strategy is *dominated* if another is at least as good on every objective and
better on one. The front is exact for this finite candidate set; it says nothing about strategies that were not enumerated."""),
    CODE("""from qta6.optimization.pareto import Candidate, Objective, dominated_by, pareto_front

objectives = [Objective("fidelity", "max"), Objective("acceptance", "max"), Objective("extra_2q", "min")]
cands = [Candidate(f"{k} checks", {"fidelity": float(summary[k][1]), "acceptance": float(summary[k][2]), "extra_2q": float(summary[k][3])}) for k in sorted(summary)]
front = {c.id for c in pareto_front(cands, objectives)}
for c in cands:
    status = "Pareto-efficient" if c.id in front else "dominated by " + ", ".join(dominated_by(c, cands, objectives))
    print(f"{c.id:<9} fidelity {c.metrics['fidelity']:.4f}  acceptance {c.metrics['acceptance']:.3f}  extra 2q {c.metrics['extra_2q']:>4.1f}   {status}")"""),
    MD("""## 5 · Representative validated results (committed benchmark)

The experiments above are small on purpose. The full benchmark (300 trials per cell) is committed under `results/`; the next cell
recomputes a headline number from that file rather than quoting it."""),
    CODE("""import json
from pathlib import Path

root = next(p for p in [Path.cwd(), *Path.cwd().parents] if (p / "pyproject.toml").exists())
rows = json.loads((root / "results" / "mitigation" / "mitigation_standard.json").read_text())["rows"]
mitigated = [r for r in rows if r["strategy"] != "unmitigated" and r.get("mse_ratio_vs_unmitigated") is not None]
worse = [r for r in mitigated if r["mse_ratio_vs_unmitigated"] > 1]
print(f"{len(worse)} of {len(mitigated)} benchmark cells ({len(worse)/len(mitigated):.0%}): the mitigated estimate had a LARGER MSE than doing nothing (fixed total shots).")
print(f"total notebook run time: {time.perf_counter() - T0:.0f} s")"""),
    MD("""### Limitations

Synthetic noise models (not IQM or IBM calibration data); no quantum-hardware execution; the game replays campaign outcomes that were
precomputed with these functions (the Sandbox can run them live through the optional API); small trial counts here (see the committed
benchmark and `docs/scientific_validation.md` for the full ones); no surface-code threshold is claimed."""),
]


def build() -> nbf.NotebookNode:
    nb = nbf.v4.new_notebook()
    nb.cells = CELLS
    nb.metadata["kernelspec"] = {"display_name": "Python 3", "language": "python", "name": "python3"}
    nb.metadata["language_info"] = {"name": "python"}
    return nb


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--execute", action="store_true")
    args = ap.parse_args()
    nb = build()
    OUT.parent.mkdir(exist_ok=True)
    if args.execute:
        t0 = time.perf_counter()
        NotebookClient(nb, timeout=900, kernel_name="python3", resources={"metadata": {"path": str(OUT.parent)}}).execute()
        print(f"executed {len(nb.cells)} cells in {time.perf_counter() - t0:.0f} s")
    nbf.write(nb, OUT)
    print("wrote", OUT.relative_to(ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
