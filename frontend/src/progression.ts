// Progression: stars, Quantum XP, levels and scientific badges. Everything here is DERIVED from the real, executed result of a mission and from the
// saved progress; there is no randomness, no hidden multiplier and nothing that cannot be recomputed from the save (replaying a mission can raise a
// star count but never counts XP twice). The scientific score itself (0-100, game-design weights) is computed elsewhere and is not changed by this file.
import type { Json, Progress, Wallet } from "./engine";

/** The three stars are the three axes of the performance summary. */
export const EFFICIENCY_LIMIT = 0.75; // star 2: at most this share of the mission's credit budget was spent
export const SOLVING_RUNS = 3; // star 3: found within this many executed runs (a multi-instance mission gets one retry on top of its instances)
export const CHALLENGE_BONUS_XP = 10;
const BASE_XP: Record<string, number> = { beginner: 20, intermediate: 35, advanced: 55 };
const XP_PER_STAR = 10;

export interface Performance {
  success: boolean;
  accuracy: { met: boolean; conditionsMet: number; conditionsTotal: number; score: number };
  efficiency: { met: boolean; usedCredits: number; credits: number; ratio: number | null };
  solving: { met: boolean; runs: number; limit: number };
  /** 0 when the mission was not solved, otherwise 1-3 (accuracy is star 1, efficiency star 2, problem solving star 3). */
  stars: number;
}

/** How many executed runs the third star allows for this mission. */
export function solvingLimit(mission: Json): number {
  const required = (mission?.ui?.instances ?? []).filter((i: Json) => i.required !== false).length;
  return (mission?.kind === "decoding" || mission?.kind === "repetition") && required > 0 ? required + 1 : SOLVING_RUNS;
}

export function evaluatePerformance(mission: Json, last: Json | null, wallet: Wallet | null, runs: number, success: boolean): Performance {
  const conds: Json[] = last?.conditions ?? [];
  const conditionsMet = conds.length ? conds.filter((c) => c.met).length : success ? 1 : 0;
  const conditionsTotal = conds.length || 1;
  const credits = wallet?.credits ?? 0, usedCredits = wallet?.usedCredits ?? 0;
  const ratio = credits > 0 ? usedCredits / credits : null;
  const limit = solvingLimit(mission);
  const eff = success && (ratio === null || ratio <= EFFICIENCY_LIMIT + 1e-9);
  const solve = success && runs >= 1 && runs <= limit;
  return {
    success,
    accuracy: { met: success, conditionsMet, conditionsTotal, score: Number(last?.score ?? 0) },
    efficiency: { met: eff, usedCredits, credits, ratio },
    solving: { met: solve, runs, limit },
    stars: success ? 1 + (eff ? 1 : 0) + (solve ? 1 : 0) : 0,
  };
}

/** Quantum XP of one solved mission: a base by difficulty, 10 per star, and a bonus for a finished timed challenge. */
export const missionXp = (difficulty: string, stars: number, challenge = false): number => (BASE_XP[difficulty] ?? BASE_XP.beginner) + XP_PER_STAR * Math.max(0, Math.min(3, stars)) + (challenge ? CHALLENGE_BONUS_XP : 0);

/** The saved star axes of a solved mission, a bit mask: 1 accuracy, 2 efficiency, 4 problem solving (best over all attempts). A save written before stars
 *  existed has no mask: a solved mission is worth its accuracy star. */
export const AXIS = { accuracy: 1, efficiency: 2, solving: 4 } as const;
export const axesOf = (progress: Progress, id: string): number => { const r = progress.completed[id]; return r ? ((r.axes ?? AXIS.accuracy) & 7) | AXIS.accuracy : 0; };
const popcount3 = (x: number) => (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1);
export const starsOf = (progress: Progress, id: string): number => popcount3(axesOf(progress, id));
/** The bit mask of a performance: which of the three stars were earned. */
export const axesOfPerformance = (p: Performance): number => (p.accuracy.met ? AXIS.accuracy : 0) | (p.efficiency.met ? AXIS.efficiency : 0) | (p.solving.met ? AXIS.solving : 0);

export function totalXp(data: Json | null, progress: Progress): number {
  if (!data) return 0;
  let xp = 0;
  for (const m of data.missions as Json[]) {
    const r = progress.completed[m.id];
    if (r) xp += missionXp(m.difficulty, starsOf(progress, m.id), !!r.challenge);
  }
  return xp;
}

export const LEVELS: { at: number; title: string }[] = [
  { at: 0, title: "Intern" }, { at: 50, title: "Technician" }, { at: 150, title: "Engineer" }, { at: 300, title: "Senior Engineer" }, { at: 500, title: "Lead Engineer" },
  { at: 750, title: "Principal Engineer" }, { at: 1050, title: "Chief Engineer" }, { at: 1400, title: "Quantum Architect" }, { at: 1800, title: "Quantum Savior" },
];
export interface LevelInfo { level: number; title: string; xp: number; into: number; span: number | null; next: string | null }
export function levelInfo(xp: number): LevelInfo {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].at) i++;
  const cur = LEVELS[i], nxt = LEVELS[i + 1];
  return { level: i + 1, title: cur.title, xp, into: xp - cur.at, span: nxt ? nxt.at - cur.at : null, next: nxt ? nxt.title : null };
}

/** The maximum Quantum XP the campaign offers (every mission at three stars, no challenge bonus): the top level is reachable. */
export const maxXp = (data: Json | null): number => (data ? (data.missions as Json[]).reduce((a, m) => a + missionXp(m.difficulty, 3), 0) : 0);

export const CHALLENGE_SECONDS: Record<string, number> = { beginner: 240, intermediate: 360, advanced: 540 };
export const challengeSeconds = (difficulty: string): number => CHALLENGE_SECONDS[difficulty] ?? CHALLENGE_SECONDS.beginner;

// ---------------------------------------------------------------------------------------------------------------- badges
export interface Badge { id: string; name: string; text: string; earned: (c: BadgeContext) => boolean }
export interface BadgeContext { missions: Json[]; progress: Progress; level: number }
const done = (c: BadgeContext, id: string) => !!c.progress.completed[id];
const allOf = (c: BadgeContext, pick: (m: Json) => boolean) => { const ms = c.missions.filter(pick); return ms.length > 0 && ms.every((m) => done(c, m.id)); };
const withAxis = (c: BadgeContext, axis: number) => c.missions.filter((m) => done(c, m.id) && (axesOf(c.progress, m.id) & axis) !== 0).length;

/** Scientific achievement badges. Each is earned by what the player actually accomplished in the simulations. */
export const BADGES: Badge[] = [
  { id: "first_measurement", name: "First Measurement", text: "Estimated an error rate from finite shots (A1).", earned: (c) => done(c, "A1") },
  { id: "phase_hunter", name: "Phase Hunter", text: "Saw a phase error that the Z readout cannot see (A2).", earned: (c) => done(c, "A2") },
  { id: "entangler", name: "Link Inspector", text: "Verified entanglement correlations in several bases (A3).", earned: (c) => done(c, "A3") },
  { id: "tutorial", name: "Training Complete", text: "Finished every mission of the Training Wing.", earned: (c) => allOf(c, (m) => m.district === "academy") },
  { id: "sentinel", name: "Sentinel Captain", text: "Completed every detection mission: post-selection with sentinel qubits.", earned: (c) => allOf(c, (m) => m.kind === "detection") },
  { id: "mitigator", name: "Noise Whisperer", text: "Completed every error-mitigation mission: calibration and extrapolation.", earned: (c) => allOf(c, (m) => m.kind === "mitigation") },
  { id: "decoder", name: "Surface Guardian", text: "Completed every surface-code decoding mission.", earned: (c) => allOf(c, (m) => m.kind === "decoding") },
  { id: "pareto", name: "Pareto Thinker", text: "Found a plan that no other plan beats on every objective (O3).", earned: (c) => done(c, "O3") },
  { id: "meltdown", name: "Meltdown Survivor", text: "Restored NEXUS-1 in the final mission (N1).", earned: (c) => done(c, "N1") },
  { id: "efficient", name: "Budget Master", text: "Solved five missions using at most 75 % of the credit budget.", earned: (c) => withAxis(c, AXIS.efficiency) >= 5 },
  { id: "clean", name: "Clean Solver", text: "Solved five missions within the run limit of the third star.", earned: (c) => withAxis(c, AXIS.solving) >= 5 },
  { id: "perfect", name: "Perfectionist", text: "Earned three stars on ten missions.", earned: (c) => c.missions.filter((m) => starsOf(c.progress, m.id) === 3).length >= 10 },
  { id: "challenger", name: "Against the Clock", text: "Finished a mission inside its optional timed challenge.", earned: (c) => c.missions.some((m) => c.progress.completed[m.id]?.challenge) },
  { id: "veteran", name: "Quantum Veteran", text: "Reached level 5, Lead Engineer.", earned: (c) => c.level >= 5 },
];
export function earnedBadges(data: Json | null, progress: Progress): Badge[] {
  if (!data) return [];
  const level = levelInfo(totalXp(data, progress)).level;
  const ctx: BadgeContext = { missions: data.missions, progress, level };
  return BADGES.filter((b) => b.earned(ctx));
}
