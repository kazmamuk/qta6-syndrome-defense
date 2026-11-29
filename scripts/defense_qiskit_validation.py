"""Syndrome Defense — Qiskit validation of the in-browser Union-Find model.

Standalone (no dependency on src/qta6). Ports the lattice + Union-Find + peeling decoder from
frontend/src/defense/code.ts, builds a Z-memory syndrome-extraction circuit in Qiskit with a bit-flip
noise layer (Aer NoiseModel, stabilizer method), decodes every shot, and sweeps (d, p).
Also cross-checks against the TypeScript `logicalFailureRate` via node/tsx.

Model: rotated surface code, code-capacity bit-flip noise, perfect syndrome extraction, one round.

Run:  .venv\\Scripts\\python.exe scripts\\defense_qiskit_validation.py
"""
from __future__ import annotations

import json
import math
import os
import platform
import shutil
import subprocess
import sys
import time
from collections import deque
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT_JSON = ROOT / "results" / "defense" / "uf_qiskit_sweep.json"
OUT_FIG = ROOT / "results" / "figures" / "defense_uf_threshold"
OUT_GAME = ROOT / "frontend" / "public" / "data" / "defense_qiskit.json"
FRONTEND = ROOT / "frontend"
NODE_DIR = Path(os.environ.get("NODE_DIR", r"C:\Users\kadir\tools\node22"))

DISTANCES = [3, 5, 7]
PS = [0.01, 0.02, 0.035, 0.05, 0.065, 0.08, 0.095, 0.11, 0.13, 0.16, 0.2]
SHOTS = int(os.environ.get("DEFENSE_SHOTS", "10000"))
BASE_SEED = 20261129
TS_POINTS = [(3, 0.05), (5, 0.05), (7, 0.05), (5, 0.11), (7, 0.13)]
TS_TRIALS = 20000
TS_SEED = 3


# ----------------------------------------------------------------------------- lattice (port of makeLattice)
def make_lattice(d: int) -> dict:
    if d < 3 or d % 2 == 0:
        raise ValueError(f"distance must be odd and >= 3, got {d}")
    plaquettes = []
    for b in range(-1, d):
        for a in range(-1, d):
            typ = "Z" if (a + b) % 2 == 0 else "X"
            interior = 0 <= a <= d - 2 and 0 <= b <= d - 2
            side = (a == -1 or a == d - 1) and 0 <= b <= d - 2
            top_bottom = (b == -1 or b == d - 1) and 0 <= a <= d - 2
            if not (interior or (side and typ == "Z") or (top_bottom and typ == "X")):
                continue
            qubits = [y * d + x for x, y in ((a, b), (a + 1, b), (a, b + 1), (a + 1, b + 1)) if 0 <= x < d and 0 <= y < d]
            plaquettes.append({"id": len(plaquettes), "type": typ, "a": a, "b": b, "qubits": qubits})
    n = d * d
    checks = {"X": [p for p in plaquettes if p["type"] == "Z"], "Z": [p for p in plaquettes if p["type"] == "X"]}

    def graph_for(cs):
        boundary = len(cs)
        touch = [[] for _ in range(n)]
        for k, p in enumerate(cs):
            for q in p["qubits"]:
                touch[q].append(k)
        edges = []
        for t in touch:
            if len(t) == 2:
                edges.append((t[0], t[1]))
            elif len(t) == 1:
                edges.append((t[0], boundary))
            else:
                raise ValueError(f"data qubit touches {len(t)} checks of one type")
        incident = [[] for _ in range(boundary + 1)]
        for e, (u, v) in enumerate(edges):
            incident[u].append(e)
            incident[v].append(e)
        return {"nodes": boundary + 1, "boundary": boundary, "edges": edges, "incident": incident}

    return {"d": d, "n": n, "plaquettes": plaquettes, "checks": checks, "graph": {"X": graph_for(checks["X"]), "Z": graph_for(checks["Z"])}}


def syndrome(lat: dict, t: str, frame) -> list[int]:
    return [int(sum(int(frame[q]) & 1 for q in p["qubits"]) & 1) for p in lat["checks"][t]]


def is_logical(lat: dict, t: str, frame) -> bool:
    d = lat["d"]
    v = 0
    for k in range(d):
        v ^= int(frame[k if t == "X" else k * d]) & 1
    return v == 1


# ----------------------------------------------------------------------------- Union-Find + peeling (port of unionFind)
def union_find(g: dict, synd) -> list[int]:
    N, B, E = g["nodes"], g["boundary"], len(g["edges"])
    edges, incident = g["edges"], g["incident"]
    parent = list(range(N))
    parity = [0] * N
    has_b = [0] * N
    members = [[i] for i in range(N)]
    for k in range(B):
        parity[k] = int(synd[k]) & 1
    has_b[B] = 1

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra == rb:
            return
        if len(members[ra]) < len(members[rb]):
            ra, rb = rb, ra
        parent[rb] = ra
        parity[ra] ^= parity[rb]
        has_b[ra] |= has_b[rb]
        members[ra].extend(members[rb])
        members[rb] = []

    def active(r):
        return parity[r] == 1 and has_b[r] == 0

    support = [0] * E
    rounds = 0
    while True:
        # same root order as TS: first appearance over i = 0..N-1
        seen_roots = {}
        for i in range(N):
            r = find(i)
            if r not in seen_roots:
                seen_roots[r] = None
        roots = [r for r in seen_roots if active(r)]
        if not roots:
            break
        rounds += 1
        fused = []
        for r in roots:
            seen = set()
            for v in members[r]:
                for e in incident[v]:
                    if e in seen or support[e] >= 2:
                        continue
                    seen.add(e)
                    support[e] += 1
                    if support[e] == 2:
                        fused.append(e)
        for e in fused:
            union(edges[e][0], edges[e][1])
        if rounds > 4 * N:
            raise RuntimeError("union-find did not converge")

    grown = [1 if s >= 2 else 0 for s in support]
    correction = [0] * E
    mark = [0] * N
    for k in range(B):
        mark[k] = int(synd[k]) & 1
    visited = [0] * N
    parent_edge = [-1] * N
    order = []

    def bfs(root):
        queue = deque([root])
        visited[root] = 1
        while queue:
            v = queue.popleft()
            order.append(v)
            for e in incident[v]:
                if not grown[e]:
                    continue
                a, b = edges[e]
                w = b if a == v else a
                if visited[w]:
                    continue
                visited[w] = 1
                parent_edge[w] = e
                queue.append(w)

    bfs(B)
    for v in range(N):
        if not visited[v]:
            bfs(v)
    for v in reversed(order):
        e = parent_edge[v]
        if e < 0 or not mark[v]:
            continue
        correction[e] ^= 1
        mark[v] = 0
        a, b = edges[e]
        u = b if a == v else a
        if u != B:
            mark[u] ^= 1
    return correction


# ----------------------------------------------------------------------------- statistics
def wilson(k: int, n: int, z: float = 1.959963984540054) -> tuple[float, float]:
    if n == 0:
        return (0.0, 1.0)
    ph = k / n
    den = 1 + z * z / n
    c = (ph + z * z / (2 * n)) / den
    h = z * math.sqrt(ph * (1 - ph) / n + z * z / (4 * n * n)) / den
    return (max(0.0, c - h), min(1.0, c + h))


# ----------------------------------------------------------------------------- Qiskit circuit
def build_circuit(lat: dict):
    from qiskit import ClassicalRegister, QuantumCircuit, QuantumRegister

    n = lat["n"]
    zchecks = lat["checks"]["X"]  # Z plaquettes detect X errors
    m = len(zchecks)
    data = QuantumRegister(n, "data")
    anc = QuantumRegister(m, "anc")
    c = ClassicalRegister(m + n, "c")  # clbits 0..m-1 = syndrome, m..m+n-1 = data
    qc = QuantumCircuit(data, anc, c)
    # data in |0...0> = logical |0> of the Z-memory
    for q in range(n):
        qc.id(data[q])  # noise location: bit-flip channel attached to `id` via the NoiseModel
    qc.barrier()
    for k, p in enumerate(zchecks):
        for q in p["qubits"]:
            qc.cx(data[q], anc[k])
    qc.barrier()
    for k in range(m):
        qc.measure(anc[k], c[k])
    for q in range(n):
        qc.measure(data[q], c[m + q])
    return qc, m


def noise_model(p: float):
    from qiskit_aer.noise import NoiseModel, pauli_error

    nm = NoiseModel(basis_gates=["id", "cx", "measure"])
    nm.add_all_qubit_quantum_error(pauli_error([("X", p), ("I", 1 - p)]), ["id"])
    return nm


def run_point(sim_cls, lat, qc, m, p, shots, seed):
    sim = sim_cls(method="stabilizer", noise_model=noise_model(p), seed_simulator=seed)
    # no transpilation: run the circuit as built so the `id` noise locations are kept
    res = sim.run(qc, shots=shots, memory=True).result()
    mem = res.get_memory(qc)
    n, d = lat["n"], lat["d"]
    g = lat["graph"]["X"]
    zchecks = lat["checks"]["X"]
    failures = mismatches = raw_logical = 0
    flips = 0
    for s in mem:
        bits = s.replace(" ", "")[::-1]  # little-endian -> clbit index order
        synd = [int(bits[k]) for k in range(m)]
        dbits = [int(bits[m + q]) for q in range(n)]
        flips += sum(dbits)
        # consistency: ancilla syndrome == parity recomputed from the measured data bits
        recomputed = [sum(dbits[q] for q in pz["qubits"]) & 1 for pz in zchecks]
        if recomputed != synd:
            mismatches += 1
        if sum(dbits[:d]) & 1:
            raw_logical += 1
        corr = union_find(g, synd)
        frame = [dbits[q] ^ corr[q] for q in range(n)]
        assert sum(syndrome(lat, "X", frame)) == 0, "correction did not clear the syndrome"
        if is_logical(lat, "X", frame):
            failures += 1
    return failures, mismatches, flips / (shots * n), raw_logical


# ----------------------------------------------------------------------------- TS cross-check
def ts_rate(d: int, p: float, trials: int, seed: int):
    env = dict(os.environ)
    env["PATH"] = str(NODE_DIR) + os.pathsep + env.get("PATH", "")
    npx = shutil.which("npx", path=env["PATH"]) or str(NODE_DIR / "npx.cmd")
    code = f"import {{logicalFailureRate}} from './src/defense/code.ts'; console.log(JSON.stringify(logicalFailureRate({d},{p},{trials},{seed})))"
    out = subprocess.run([npx, "tsx", "-e", code], cwd=FRONTEND, env=env, capture_output=True, text=True, timeout=600)
    if out.returncode != 0:
        raise RuntimeError(f"tsx failed: {out.stderr[-2000:]}")
    line = [l for l in out.stdout.strip().splitlines() if l.startswith("{")][-1]
    return json.loads(line)


def main():
    import qiskit
    import qiskit_aer
    from qiskit_aer import AerSimulator

    t0 = time.time()
    # sanity: Python port reproduces the TS unit-test facts (n checks, single-error correction)
    for d in DISTANCES:
        lat = make_lattice(d)
        assert len(lat["checks"]["X"]) == (d * d - 1) // 2 and len(lat["checks"]["Z"]) == (d * d - 1) // 2
        for q in range(lat["n"]):
            f = [0] * lat["n"]
            f[q] = 1
            c = union_find(lat["graph"]["X"], syndrome(lat, "X", f))
            r = [f[i] ^ c[i] for i in range(lat["n"])]
            assert sum(syndrome(lat, "X", r)) == 0 and not is_logical(lat, "X", r), (d, q)

    points = []
    seeds = {}
    for di, d in enumerate(DISTANCES):
        lat = make_lattice(d)
        qc, m = build_circuit(lat)
        for pi, p in enumerate(PS):
            seed = BASE_SEED + 1000 * di + pi
            seeds[f"d{d}_p{p}"] = seed
            ts = time.time()
            fails, mism, flip_rate, raw = run_point(AerSimulator, lat, qc, m, p, SHOTS, seed)
            lo, hi = wilson(fails, SHOTS)
            pt = {"d": d, "p": p, "shots": SHOTS, "failures": fails, "rate": fails / SHOTS, "wilson_lo": lo, "wilson_hi": hi,
                  "syndrome_mismatches": mism, "measured_flip_rate": flip_rate, "uncorrected_row0_parity_rate": raw / SHOTS,
                  "seed": seed, "seconds": round(time.time() - ts, 2)}
            points.append(pt)
            print(f"d={d} p={p:<6} fail={fails:5d}/{SHOTS} rate={pt['rate']:.4f} [{lo:.4f},{hi:.4f}] flip={flip_rate:.4f} mism={mism} ({pt['seconds']}s)", flush=True)
    t_qiskit = time.time() - t0

    # crossing d=7 vs d=3
    by = {(pt["d"], pt["p"]): pt for pt in points}
    below = [p for p in PS if by[(7, p)]["wilson_hi"] < by[(3, p)]["wilson_lo"]]  # d=7 significantly better
    above = [p for p in PS if by[(7, p)]["wilson_lo"] > by[(3, p)]["wilson_hi"]]  # d=7 significantly worse
    lo_c = max(below) if below else None
    hi_cands = [p for p in above if lo_c is None or p > lo_c]
    hi_c = min(hi_cands) if hi_cands else None
    # point estimate: linear interpolation of the (rate7 - rate3) sign change
    est = None
    for p1, p2 in zip(PS, PS[1:]):
        r1 = by[(7, p1)]["rate"] - by[(3, p1)]["rate"]
        r2 = by[(7, p2)]["rate"] - by[(3, p2)]["rate"]
        if r1 < 0 <= r2:
            est = p1 + (p2 - p1) * (-r1) / (r2 - r1)
            break
    crossing = {"lo": lo_c, "hi": hi_c, "interp_estimate": est,
                "definition": "lo = largest p where d=7 is significantly below d=3 (Wilson 95% intervals disjoint); "
                              "hi = smallest larger p where d=7 is significantly above d=3; estimate = linear interpolation of rate7-rate3 sign change"}
    print("crossing", crossing, flush=True)

    # TS cross-check
    ts_table = []
    t1 = time.time()
    for d, p in TS_POINTS:
        r = ts_rate(d, p, TS_TRIALS, TS_SEED)
        q = by[(d, p)]
        r_ts, n_ts = r["rate"], r["trials"]
        r_py, n_py = q["rate"], q["shots"]
        se = math.sqrt(r_ts * (1 - r_ts) / n_ts + r_py * (1 - r_py) / n_py)
        diff = r_py - r_ts
        z = diff / se if se > 0 else 0.0
        lo_ts, hi_ts = wilson(r["failures"], n_ts)
        row = {"d": d, "p": p, "ts_trials": n_ts, "ts_failures": r["failures"], "ts_rate": r_ts, "ts_wilson_lo": lo_ts, "ts_wilson_hi": hi_ts,
               "qiskit_shots": n_py, "qiskit_rate": r_py, "diff": diff, "z": z, "agree_95": abs(diff) <= 1.96 * se}
        ts_table.append(row)
        print(f"TS d={d} p={p}: ts={r_ts:.4f} qiskit={r_py:.4f} z={z:+.2f} agree={row['agree_95']}", flush=True)
    t_ts = time.time() - t1

    total_mism = sum(pt["syndrome_mismatches"] for pt in points)
    runtime = time.time() - t0
    out = {
        "description": "Syndrome Defense validation: rotated surface code, code-capacity bit-flip noise, one perfect round of Z-stabilizer "
                       "extraction simulated in Qiskit Aer (stabilizer method), decoded per shot by a Python port of the game's Union-Find decoder.",
        "qiskit": qiskit.__version__, "aer": qiskit_aer.__version__, "python": platform.python_version(),
        "shots_per_point": SHOTS, "base_seed": BASE_SEED, "seeds": seeds,
        "points": points, "total_syndrome_mismatches": total_mism, "crossing_d7_vs_d3": crossing,
        "ts_crosscheck": {"trials": TS_TRIALS, "ts_seed": TS_SEED, "test": "|r_py - r_ts| <= 1.96*sqrt(se_py^2 + se_ts^2)", "rows": ts_table},
        "runtime_seconds": {"qiskit_sweep": round(t_qiskit, 1), "ts_crosscheck": round(t_ts, 1), "total": round(runtime, 1)},
    }
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(out, indent=2), encoding="utf-8")

    game = {
        "source": "scripts/defense_qiskit_validation.py — Qiskit Aer stabilizer simulation of Z-stabilizer extraction + Python port of the game's Union-Find decoder",
        "qiskit": qiskit.__version__, "aer": qiskit_aer.__version__,
        "model": "code capacity, bit-flip, 1 round, Union-Find",
        "points": [{"d": pt["d"], "p": pt["p"], "rate": round(pt["rate"], 5), "lo": round(pt["wilson_lo"], 5), "hi": round(pt["wilson_hi"], 5), "shots": pt["shots"]} for pt in points],
        "crossing": {"lo": lo_c, "hi": hi_c},
    }
    OUT_GAME.parent.mkdir(parents=True, exist_ok=True)
    OUT_GAME.write_text(json.dumps(game, indent=1), encoding="utf-8")

    make_figure(points, crossing)
    print(f"done in {runtime:.1f}s; mismatches={total_mism}", flush=True)
    if total_mism:
        sys.exit("syndrome mismatches detected")


def make_figure(points, crossing):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    colors = {3: "#2a6fdb", 5: "#e07b00", 7: "#1a9e5c"}
    markers = {3: "o", 5: "s", 7: "^"}
    fig, ax = plt.subplots(figsize=(6.4, 4.4), dpi=150)
    if crossing["lo"] is not None and crossing["hi"] is not None:
        ax.axvspan(crossing["lo"], crossing["hi"], color="#888888", alpha=0.15, lw=0, label="d=7 / d=3 crossing region")
    for d in DISTANCES:
        pts = [pt for pt in points if pt["d"] == d]
        x = np.array([pt["p"] for pt in pts])
        y = np.array([pt["rate"] for pt in pts])
        lo = np.array([pt["wilson_lo"] for pt in pts])
        hi = np.array([pt["wilson_hi"] for pt in pts])
        m = y > 0
        ax.errorbar(x[m], y[m], yerr=[y[m] - lo[m], hi[m] - y[m]], color=colors[d], marker=markers[d], ms=4.5, lw=1.6, capsize=2.5, label=f"d = {d}")
        if (~m).any():  # zero-failure points: plot the Wilson upper bound as a downward caret
            ax.plot(x[~m], hi[~m], ls="none", marker="v", mfc="none", color=colors[d], ms=5)
    ax.plot([0.01, 0.2], [0.01, 0.2], ls=":", color="#555555", lw=1, label="unencoded (P = p)")
    ax.set_yscale("log")
    ax.set_xlabel("physical bit-flip probability p")
    ax.set_ylabel("logical failure rate (per round)")
    ax.set_title("Rotated surface code, Union-Find, code-capacity bit-flip\nQiskit Aer stabilizer simulation, Wilson 95% intervals", fontsize=9.5)
    ax.grid(True, which="both", alpha=0.25)
    ax.legend(fontsize=8, frameon=False, loc="lower right")
    fig.tight_layout()
    OUT_FIG.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT_FIG.with_suffix(".png"))
    fig.savefig(OUT_FIG.with_suffix(".svg"))
    plt.close(fig)


if __name__ == "__main__":
    main()
