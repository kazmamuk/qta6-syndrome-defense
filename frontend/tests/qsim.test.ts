// The Circuit Lab's exact state-vector simulator: known results, unitarity, the Bloch vector of entangled qubits, and the puzzle solutions.
import { describe, expect, it } from "vitest";
import { bits, bloch, fidelity, probabilities, PUZZLES, run, sample, zeroState, type Op } from "../src/qsim";
import { norm } from "../src/stats";

const close = (a: number, b: number, t = 1e-12) => expect(Math.abs(a - b)).toBeLessThan(t);
describe("single-qubit gates", () => {
  it("H|0> is an equal superposition, X flips, Z and S change only phases", () => {
    const h = run(1, [{ gate: "H", q: 0 }]); close(probabilities(h)[0], 0.5); close(probabilities(h)[1], 0.5);
    close(probabilities(run(1, [{ gate: "X", q: 0 }]))[1], 1);
    const z = run(1, [{ gate: "H", q: 0 }, { gate: "Z", q: 0 }]);
    close(bloch(z, 0).x, -1); // |-> sits on the -X axis
    const s = run(1, [{ gate: "H", q: 0 }, { gate: "S", q: 0 }]); close(bloch(s, 0).y, 1); // |+i>
    const t = run(1, [{ gate: "H", q: 0 }, { gate: "T", q: 0 }]); close(bloch(t, 0).x, Math.SQRT1_2); close(bloch(t, 0).y, Math.SQRT1_2);
  });
  it("every gate is unitary: the norm stays 1 after any sequence", () => {
    const ops: Op[] = ["H", "T", "S", "Y", "X", "Z", "H"].map((g, i) => ({ gate: g as any, q: i % 2 })).concat([{ gate: "CNOT", control: 0, target: 1 } as any]);
    close(probabilities(run(2, ops)).reduce((a, b) => a + b, 0), 1);
  });
  it("H H = identity, X X = identity, S S = Z, T T = S", () => {
    close(fidelity(run(1, [{ gate: "H", q: 0 }, { gate: "H", q: 0 }]), { re: [1, 0], im: [0, 0] }), 1);
    close(fidelity(run(1, [{ gate: "X", q: 0 }, { gate: "X", q: 0 }]), { re: [1, 0], im: [0, 0] }), 1);
    const plus = [{ gate: "H", q: 0 } as Op];
    close(fidelity(run(1, [...plus, { gate: "S", q: 0 }, { gate: "S", q: 0 }]), run(1, [...plus, { gate: "Z", q: 0 }]) as any), 1, 1e-9);
    close(fidelity(run(1, [...plus, { gate: "T", q: 0 }, { gate: "T", q: 0 }]), run(1, [...plus, { gate: "S", q: 0 }]) as any), 1, 1e-9);
  });
});

describe("two qubits", () => {
  const bell: Op[] = [{ gate: "H", q: 0 }, { gate: "CNOT", control: 0, target: 1 }];
  it("H then CNOT gives the Bell state: probability 1/2 on 00 and 11, none on 01 and 10", () => {
    const p = probabilities(run(2, bell)); close(p[0], 0.5); close(p[3], 0.5); close(p[1], 0); close(p[2], 0);
  });
  it("CNOT flips the target only when the control is 1", () => {
    close(probabilities(run(2, [{ gate: "CNOT", control: 0, target: 1 }]))[0], 1);
    close(probabilities(run(2, [{ gate: "X", q: 0 }, { gate: "CNOT", control: 0, target: 1 }]))[3], 1);
    close(probabilities(run(2, [{ gate: "X", q: 1 }, { gate: "CNOT", control: 0, target: 1 }]))[2], 1);
  });
  it("entanglement shows as a shrunken Bloch vector: each Bell qubit alone is maximally mixed (length 0), a product state qubit is pure (length 1)", () => {
    const s = run(2, bell); close(norm(bloch(s, 0)), 0); close(norm(bloch(s, 1)), 0);
    close(norm(bloch(run(2, [{ gate: "H", q: 0 }]), 0)), 1); close(norm(bloch(run(2, [{ gate: "H", q: 0 }]), 1)), 1);
  });
  it("bit strings follow the Qiskit order (qubit 0 is the rightmost bit)", () => {
    expect(bits(1, 2)).toBe("01"); close(probabilities(run(2, [{ gate: "X", q: 0 }]))[1], 1);
  });
});

describe("puzzles and sampling", () => {
  const solutions: Record<string, Op[]> = {
    flip: [{ gate: "X", q: 0 }], plus: [{ gate: "H", q: 0 }], minus: [{ gate: "H", q: 0 }, { gate: "Z", q: 0 }], quarter: [{ gate: "H", q: 0 }, { gate: "S", q: 0 }],
    eighth: [{ gate: "H", q: 0 }, { gate: "T", q: 0 }], bell: [{ gate: "H", q: 0 }, { gate: "CNOT", control: 0, target: 1 }],
    bell2: [{ gate: "H", q: 0 }, { gate: "CNOT", control: 0, target: 1 }, { gate: "X", q: 0 }],
  };
  it("every puzzle has a solution at its par gate count and the empty circuit is never a solution", () => {
    for (const p of PUZZLES) {
      expect(solutions[p.id], p.id).toBeDefined(); expect(solutions[p.id].length).toBe(p.par);
      expect(fidelity(run(2, solutions[p.id]), p.target), p.id).toBeGreaterThan(0.9999);
      expect(fidelity(zeroState(2), p.target), `${p.id} empty`).toBeLessThan(0.9999);
    }
  });
  it("sampling is reproducible for a seed, returns the requested number of shots and follows the exact distribution", () => {
    const p = probabilities(run(2, solutions.bell));
    const a = sample(p, 4000, 2, 7), b = sample(p, 4000, 2, 7);
    expect(a).toEqual(b); expect(Object.values(a).reduce((x, y) => x + y, 0)).toBe(4000);
    expect(a["01"] ?? 0).toBe(0); expect(a["10"] ?? 0).toBe(0); expect(Math.abs((a["00"] ?? 0) - 2000)).toBeLessThan(200);
  });
});
