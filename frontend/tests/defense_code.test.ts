// Syndrome Defense core: lattice structure, stabilizer algebra, logical operators and the Union-Find decoder.
import { describe, expect, it } from "vitest";
import { isLogical, logicalFailureRate, makeLattice, rng, syndrome, unionFind, type Pauli } from "../src/defense/code";

const DS = [3, 5, 7];

describe("rotated surface code lattice", () => {
  it.each(DS)("d=%i has d² data qubits and (d²-1)/2 checks of each type", (d) => {
    const lat = makeLattice(d);
    expect(lat.n).toBe(d * d);
    expect(lat.checks.X.length).toBe((d * d - 1) / 2);
    expect(lat.checks.Z.length).toBe((d * d - 1) / 2);
  });
  it.each(DS)("d=%i: every X-type check commutes with every Z-type check (even overlap)", (d) => {
    const lat = makeLattice(d);
    for (const zc of lat.checks.X) for (const xc of lat.checks.Z) {
      const overlap = zc.qubits.filter((q) => xc.qubits.includes(q)).length;
      expect(overlap % 2).toBe(0);
    }
  });
  it.each(DS)("d=%i: every data qubit is in one or two checks of each type", (d) => {
    const lat = makeLattice(d);
    for (const t of ["X", "Z"] as Pauli[]) for (let q = 0; q < lat.n; q++) {
      const k = lat.checks[t].filter((c) => c.qubits.includes(q)).length;
      expect(k === 1 || k === 2).toBe(true);
    }
  });
  it.each(DS)("d=%i: logical X̄ (a column) and Z̄ (a row) have zero syndrome and are detected as logical", (d) => {
    const lat = makeLattice(d);
    for (let col = 0; col < d; col++) {
      const f = new Uint8Array(lat.n); for (let j = 0; j < d; j++) f[j * d + col] = 1;
      expect([...syndrome(lat, "X", f)].every((s) => s === 0)).toBe(true);
      expect(isLogical(lat, "X", f)).toBe(true);
    }
    for (let row = 0; row < d; row++) {
      const f = new Uint8Array(lat.n); for (let i = 0; i < d; i++) f[row * d + i] = 1;
      expect([...syndrome(lat, "Z", f)].every((s) => s === 0)).toBe(true);
      expect(isLogical(lat, "Z", f)).toBe(true);
    }
  });
  it.each(DS)("d=%i: stabilizers are not logical (multiplying by a stabilizer never changes the logical class)", (d) => {
    const lat = makeLattice(d);
    for (const t of ["X", "Z"] as Pauli[]) {
      // an X-type stabilizer generator is an X frame with zero X-syndrome; it must be trivial (likewise Z)
      for (const st of lat.checks[t === "X" ? "Z" : "X"]) {
        const f = new Uint8Array(lat.n); st.qubits.forEach((q) => (f[q] = 1));
        expect([...syndrome(lat, t, f)].every((s) => s === 0)).toBe(true);
        expect(isLogical(lat, t, f)).toBe(false);
      }
    }
  });
  it("the logical check is consistent: for any zero-syndrome frame every row has the same parity", () => {
    const lat = makeLattice(5), r = rng(7);
    for (let trial = 0; trial < 300; trial++) {
      const f = new Uint8Array(lat.n);
      for (let q = 0; q < lat.n; q++) f[q] = r() < 0.2 ? 1 : 0;
      const { correction } = unionFind(lat.graph.X, syndrome(lat, "X", f));
      f.forEach((v, q) => (f[q] = v ^ correction[q]));
      const rows = Array.from({ length: 5 }, (_, j) => { let v = 0; for (let i = 0; i < 5; i++) v ^= f[j * 5 + i]; return v; });
      expect(new Set(rows).size).toBe(1);
    }
  });
});

describe("Union-Find decoder", () => {
  it.each(DS)("d=%i: the correction always clears the syndrome (random frames, both error types)", (d) => {
    const lat = makeLattice(d), r = rng(d);
    for (const t of ["X", "Z"] as Pauli[]) for (let trial = 0; trial < 400; trial++) {
      const f = new Uint8Array(lat.n);
      for (let q = 0; q < lat.n; q++) f[q] = r() < 0.15 ? 1 : 0;
      const { correction } = unionFind(lat.graph[t], syndrome(lat, t, f));
      const res = f.map((v, q) => v ^ correction[q]);
      expect([...syndrome(lat, t, res)].every((s) => s === 0)).toBe(true);
    }
  });
  it.each(DS)("d=%i: corrects every single error and every pair of errors when d ≥ 5 (distance guarantee)", (d) => {
    const lat = makeLattice(d);
    const tMax = Math.floor((d - 1) / 2);
    const check = (qs: number[]) => {
      const f = new Uint8Array(lat.n); qs.forEach((q) => (f[q] ^= 1));
      const { correction } = unionFind(lat.graph.X, syndrome(lat, "X", f));
      expect(isLogical(lat, "X", f.map((v, q) => v ^ correction[q]))).toBe(false);
    };
    for (let a = 0; a < lat.n; a++) { check([a]); if (tMax >= 2) for (let b = a + 1; b < lat.n; b++) check([a, b]); }
  });
  it("empty syndrome gives an empty correction", () => {
    const lat = makeLattice(5);
    const res = unionFind(lat.graph.X, new Uint8Array(lat.checks.X.length));
    expect([...res.correction].every((v) => v === 0)).toBe(true);
    expect(res.rounds).toBe(0);
  });
  it("records growth steps for the animation, ending with no odd cluster", () => {
    const lat = makeLattice(5);
    const f = new Uint8Array(lat.n); f[6] = 1; f[18] = 1;
    const res = unionFind(lat.graph.X, syndrome(lat, "X", f), true);
    expect(res.steps.length).toBe(res.rounds + 1);
    expect(res.steps[res.steps.length - 1].odd.every((o) => !o)).toBe(true);
  });
  it("below threshold a larger code fails less; far above threshold it does not help (code capacity, Monte Carlo)", () => {
    const low = DS.map((d) => logicalFailureRate(d, 0.03, 4000, 11).rate);
    expect(low[1]).toBeLessThan(low[0]);
    expect(low[2]).toBeLessThan(low[1]);
    const high = DS.map((d) => logicalFailureRate(d, 0.2, 3000, 12).rate);
    expect(high[2]).toBeGreaterThan(high[0]);
  });
});
