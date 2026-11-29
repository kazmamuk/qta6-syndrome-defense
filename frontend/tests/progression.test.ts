// Stars, Quantum XP, levels and badges: all derived from real results and the saved progress, none of it random.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { emptyProgress, mergeProgress, validateProgress, type Progress } from "../src/engine";
import { AXIS, BADGES, earnedBadges, evaluatePerformance, levelInfo, LEVELS, maxXp, missionXp, solvingLimit, starsOf, totalXp, axesOfPerformance, challengeSeconds } from "../src/progression";
import { CRISIS, OPERATIONS, WINGS, miniGame } from "../src/content/crisis";

const data = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/campaign.json"), "utf8"));
const wallet = (credits: number, used: number) => ({ credits, caps: {}, usedCredits: used, used: {} });
const prog = (done: Record<string, { axes?: number; challenge?: boolean }>): Progress => ({ ...emptyProgress(), completed: Object.fromEntries(Object.entries(done).map(([id, r]) => [id, { best_score: 80, attempts: 1, ...r }])) });
const a1 = data.missions.find((m: any) => m.id === "A1"), c3 = data.missions.find((m: any) => m.id === "C3");

describe("performance and stars", () => {
  const last = { score: 88, conditions: [{ met: true }, { met: true }] };
  it("a failed mission has no stars", () => {
    const p = evaluatePerformance(a1, { score: 30, conditions: [{ met: false }] }, wallet(40, 10), 1, false);
    expect(p.stars).toBe(0); expect(p.accuracy.met).toBe(false); expect(p.efficiency.met).toBe(false); expect(p.solving.met).toBe(false);
  });
  it("accuracy is star 1, efficiency (at most 75 % of the credit budget) star 2, problem solving (at most 3 runs) star 3", () => {
    expect(evaluatePerformance(a1, last, wallet(40, 30), 2, true).stars).toBe(3); // exactly 75 % still counts
    const heavy = evaluatePerformance(a1, last, wallet(40, 31), 2, true);
    expect(heavy.efficiency.met).toBe(false); expect(heavy.stars).toBe(2);
    const slow = evaluatePerformance(a1, last, wallet(40, 10), 4, true);
    expect(slow.solving.met).toBe(false); expect(slow.stars).toBe(2);
    expect(evaluatePerformance(a1, last, wallet(40, 31), 9, true).stars).toBe(1);
  });
  it("conditions are counted from the executed result", () => {
    const p = evaluatePerformance(a1, { score: 50, conditions: [{ met: true }, { met: false }, { met: true }] }, wallet(40, 10), 1, true);
    expect([p.accuracy.conditionsMet, p.accuracy.conditionsTotal]).toEqual([2, 3]);
  });
  it("a multi-instance mission gets one retry on top of its instances", () => {
    const n = c3.ui.instances.filter((i: any) => i.required !== false).length;
    expect(solvingLimit(c3)).toBe(n + 1); expect(solvingLimit(a1)).toBe(3);
  });
  it("the bit mask of a performance round-trips through starsOf", () => {
    const p = evaluatePerformance(a1, last, wallet(40, 10), 1, true);
    expect(axesOfPerformance(p)).toBe(AXIS.accuracy | AXIS.efficiency | AXIS.solving);
    expect(starsOf(prog({ A1: { axes: axesOfPerformance(p) } }), "A1")).toBe(3);
  });
});

describe("Quantum XP and levels", () => {
  it("XP is a base by difficulty plus 10 per star plus a 10 point challenge bonus", () => {
    expect(missionXp("beginner", 1)).toBe(30); expect(missionXp("intermediate", 2)).toBe(55); expect(missionXp("advanced", 3, true)).toBe(95);
  });
  it("total XP is recomputed from the save: replaying never counts twice, and an old save (no star mask) is worth the accuracy star", () => {
    const p = prog({ A1: {}, A2: { axes: 7 } });
    const xp = totalXp(data, p);
    expect(xp).toBe(missionXp("beginner", 1) + missionXp("beginner", 3));
    expect(totalXp(data, { ...p, completed: { ...p.completed, A1: { ...p.completed.A1, attempts: 99 } } })).toBe(xp);
  });
  it("levels follow the thresholds and the top level is reachable by playing the whole campaign", () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, title: "Intern", next: "Technician" });
    expect(levelInfo(49).level).toBe(1); expect(levelInfo(50).level).toBe(2);
    expect(levelInfo(LEVELS[LEVELS.length - 1].at)).toMatchObject({ level: LEVELS.length, span: null, next: null });
    expect(maxXp(data)).toBeGreaterThanOrEqual(LEVELS[LEVELS.length - 1].at);
  });
  it("the timed challenge is longer for harder missions", () => {
    expect(challengeSeconds("beginner")).toBeLessThan(challengeSeconds("intermediate")); expect(challengeSeconds("intermediate")).toBeLessThan(challengeSeconds("advanced"));
  });
});

describe("badges", () => {
  it("none are earned on an empty save, and each is earned by what was actually accomplished", () => {
    expect(earnedBadges(data, emptyProgress())).toHaveLength(0);
    const ids = (p: Progress) => earnedBadges(data, p).map((b) => b.id);
    expect(ids(prog({ A1: {} }))).toContain("first_measurement");
    expect(ids(prog({ A1: { challenge: true } }))).toContain("challenger");
    expect(ids(prog({ N1: {} }))).toContain("meltdown");
    const all = Object.fromEntries(data.missions.map((m: any) => [m.id, { axes: 7 }]));
    expect(earnedBadges(data, prog(all)).map((b) => b.id).sort()).toEqual(BADGES.map((b) => b.id).filter((id) => id !== "challenger").sort()); // the clock badge needs a finished timed challenge
    expect(earnedBadges(data, prog({ ...all, A1: { axes: 7, challenge: true } })).map((b) => b.id).sort()).toEqual(BADGES.map((b) => b.id).sort());
  });
});

describe("save format", () => {
  it("an old save loads unchanged; the optional star mask and challenge flag are validated and a malformed one is dropped, not an error", () => {
    const base = { schema: "qta6.save/2", failures: {}, difficulty: "beginner", tutorial_done: false };
    expect(validateProgress({ ...base, completed: { A1: { best_score: 50, attempts: 1 } } }).completed.A1).toEqual({ best_score: 50, attempts: 1 });
    expect(validateProgress({ ...base, completed: { A1: { best_score: 50, attempts: 1, axes: 5, challenge: true } } }).completed.A1).toEqual({ best_score: 50, attempts: 1, axes: 5, challenge: true });
    expect(validateProgress({ ...base, completed: { A1: { best_score: 50, attempts: 1, axes: 99, challenge: "yes" } } }).completed.A1).toEqual({ best_score: 50, attempts: 1 });
  });
  it("merging two tabs keeps every star ever earned and the challenge flag", () => {
    const m = mergeProgress(prog({ A1: { axes: 1 } }), prog({ A1: { axes: 6, challenge: true } }));
    expect(m.completed.A1).toMatchObject({ axes: 7, challenge: true });
  });
});

describe("Quantum Crisis story layer", () => {
  it("every mission has an operation (code name, objective, beat) and a mini-game; every district a wing and chapter", () => {
    for (const m of data.missions) {
      const op = OPERATIONS[m.id]; expect(op, m.id).toBeDefined();
      expect(op.code.length).toBeGreaterThan(3); expect(op.goal.length).toBeGreaterThan(30); expect(op.beat.length).toBeGreaterThan(30);
      expect(miniGame(m).name, m.id).not.toBe("Mission");
    }
    for (const d of data.districts) expect(WINGS[d.id], d.id).toBeDefined();
    expect(Object.keys(OPERATIONS)).toHaveLength(data.missions.length);
    expect(CRISIS.title).toBe("Quantum Crisis");
  });
  it("the seven requested mini-games are all present in the campaign", () => {
    const names = new Set(data.missions.map((m: any) => miniGame(m).name));
    for (const n of ["Qubit Measurement Challenge", "Error Hunter", "Quantum Circuit Puzzle", "Decoherence Control Room", "Error Mitigation Challenge", "Surface Code Defense", "Final Boss: Quantum Meltdown"]) expect(names.has(n), n).toBe(true);
  });
});
