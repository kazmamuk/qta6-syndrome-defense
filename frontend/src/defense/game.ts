// Syndrome Defense — game rules as pure functions (no React), so they can be unit-tested and replayed from a seed.
//
// Loop: the code runs in rounds ("ticks"). Every tick each data qubit suffers a bit flip (and, when the wave says so, a phase flip) with a small
// probability. The player only sees the stabilizer lights (the syndrome), never the errors, and fixes qubits by clicking them. After K ticks a
// CHECKPOINT reads the logical qubit out: the Union-Find decoder first cleans whatever syndrome is left, then we check whether the residual is a
// logical operator. If it is, a shield is lost. The frame is then reset (re-encoding), so every checkpoint interval is an independent trial.
//
// Per-interval noise: K independent flips of probability p_t give an odd number of flips with probability p_eff = (1 - (1 - 2 p_t)^K) / 2.
// We fix p_eff per wave (the number the player and the Qiskit data talk about) and derive p_t from it exactly.
//
// Campaign mechanics (src/defense/campaign.ts): readout errors change only what the player SEES (the displayed syndrome = true syndrome XOR a
// fresh readout mask each round); the checkpoint itself is an idealised, perfect final readout of the data qubits (real experiments measure
// one basis per shot, with readout noise of their own). Hot and
// leaked qubits change the per-qubit error rate; a cosmic burst flips a 3×3 patch with probability ½ per qubit. Every error lands identically in
// the player's frame, the "waited" frame and the "computer alone" frame, so the comparisons stay fair.
import { isLogical, makeLattice, rng, syndrome, unionFind, type Lattice, type Pauli, type UfResult } from "./code";
import {
  COSMIC_WARNING, INVENTORY_SLOTS, ITEM_PRICE, MAX_SENTINELS, MISSIONS, REMEASURE_ROUNDS, SHIELD_FACTOR, SHIELD_ROUNDS, TARGETED,
  type ItemId, type MissionId, type MissionRules,
} from "./campaign";

export const TICKS_PER_CHECKPOINT = 6;
export const CHECKPOINTS_PER_WAVE = 3;
/** effective physical error rate per checkpoint interval, per error type, for the arcade waves 1..8 */
export const WAVE_P = [0.035, 0.05, 0.065, 0.08, 0.095, 0.11, 0.13, 0.16] as const;
/** arcade: from this wave (0-based) on, phase flips (Z errors) arrive as well */
export const PHASE_FLIP_WAVE = 3;
export const START_SHIELDS = 3;
export const DISTANCES = [3, 5, 7] as const;

export type Level = "easy" | "normal" | "expert";
export interface LevelRules { label: string; /** multiplies the noise of every wave */ noise: number; /** multiplies the time between rounds */ clock: number; /** first wave (0-based) with phase flips; Infinity = never */ phaseWave: number }
export const LEVELS: Record<Level, LevelRules> = {
  easy: { label: "Easy", noise: 0.7, clock: 1.4, phaseWave: Infinity },
  normal: { label: "Normal", noise: 1, clock: 1, phaseWave: PHASE_FLIP_WAVE },
  expert: { label: "Expert", noise: 1.15, clock: 0.8, phaseWave: 1 },
};
export const LEVEL_NAMES: Level[] = ["easy", "normal", "expert"];
export const MAX_P = 0.2;
/** arcade: the effective noise per checkpoint interval on this level (clamped) */
export const waveP = (wave: number, level: Level = "normal") => Math.min(MAX_P, WAVE_P[wave] * LEVELS[level].noise);
/** milliseconds between rounds on this level, before the speed setting */
export const tickMs = (wave: number, level: Level = "normal") => 1500 * LEVELS[level].clock * Math.pow(0.96, wave);
/** a clean checkpoint adds +25 % points per streak step after the first, up to double */
export const streakMultiplier = (streak: number) => Math.min(2, 1 + 0.25 * Math.max(0, streak - 1));

/** the per-interval error rate of a channel that is m times as strong (m independent copies composed; m may be fractional) */
export const scaleP = (p: number, m: number) => (1 - Math.pow(1 - 2 * Math.min(0.4999, p), m)) / 2;
export const perTickP = (pEff: number, k = TICKS_PER_CHECKPOINT) => (1 - Math.pow(1 - 2 * Math.min(0.4999, pEff), 1 / k)) / 2;
/** arcade schedule of error types */
export const activeTypes = (wave: number, level: Level = "normal"): Pauli[] => (wave >= LEVELS[level].phaseWave ? ["X", "Z"] : ["X"]);

export type Phase = "setup" | "running" | "checkpoint" | "over" | "won";
type Frames = Record<Pauli, Uint8Array>;

export interface Verdict {
  wave: number; checkpoint: number; d: number; pEff: number;
  /** per error type: what was left for the decoder, what it did, and the result */
  perType: Partial<Record<Pauli, { leftDefects: number; uf: UfResult; logical: boolean; decoderAloneLogical: boolean; waitedLogical: boolean; playerCleared: boolean }>>;
  failed: boolean;
  /** the computer playing every round on the same errors, seeing the same (possibly wrong) lights as the player */
  decoderAloneFailed: boolean;
  /** nobody touches anything until the check, then the computer decodes once (what the Qiskit numbers describe, but only for i.i.d.
   *  code-capacity waves without campaign events: hot / leaked qubits and cosmic bursts are not in that data) */
  waitedFailed: boolean;
  /** the player had cleared every light before the checkpoint (the decoder had nothing to do) */
  playerCleared: boolean;
  points: number;
  /** credits earned at this checkpoint (campaign shop currency) */
  credits: number;
  /** clean streak after this checkpoint (0 if it was broken) and the points multiplier it gave */
  streak: number; streakMult: number;
}

export interface Stats {
  checkpoints: number; failures: number; decoderAloneFailures: number; waitedFailures: number; playerClearedCount: number; playerClearedCorrect: number; clicks: number; assistedCheckpoints: number;
  /** checkpoint rounds thrown away with "Discard round" (post-selection) */
  discarded: number;
  itemsUsed: number;
}

/** counters for one wave (only real checkpoints, never practice ones) */
export interface WaveStats { wave: number; p: number; d: number; level: Level; twoTypes: boolean; checkpoints: number; failures: number; aloneFailures: number; waitedFailures: number }

/** State of the campaign mechanics. All of it is plain data, re-derived each tick. */
export interface Mech {
  /** readout noise on the displayed syndrome this round (1 = this tile shows the wrong value) */
  mask: Frames;
  /** rounds of clean (re-measured) view left, the current one included */
  clear: number;
  sentinels: number[];
  /** sentinel qubits hit by an error in the last round */
  pings: { q: number; t: Pauli }[];
  /** rounds of decoupling left */
  shield: number;
  /** the hidden hot qubit of this wave (-1 = none) */
  hot: number;
  /** qubit found by a calibration scan (-2 = scan found nothing, -1 = no scan yet) */
  scanned: number;
  leaked: number[];
  /** a cosmic burst is coming in `in` rounds, centred on qubit `center` */
  cosmic: { in: number; center: number } | null;
  /** qubits inside the last burst (for the effect) */
  burst: number[];
  /** the computer's suggestion for the current lights (Decoder hint item) */
  hint: Frames | null;
  /** readout noise only: the lights the "computer alone" saw last round and did not act on yet (its persistence filter) */
  alonePrev: Frames;
}

export interface DefenseState {
  mission: MissionRules;
  level: Level;
  streak: number;
  byWave: WaveStats[];
  phase: Phase;
  seed: number;
  draws: number; // ticks played so far (each tick derives its own RNG from seed + draws, so the state stays plain data)
  assisted: boolean; // the computer helped at some tick of this checkpoint interval
  alone: Frames; // same noise, but the computer fixes the lights every round (the fair "computer alone")
  wave: number;
  checkpoint: number;
  tick: number;
  d: number;
  lat: Lattice;
  frame: Frames; // actual Pauli frame: noise + player's corrections (hidden from the player)
  raw: Frames; // noise only since the last checkpoint (nobody fixes anything until the check)
  tool: Pauli;
  assist: boolean; // decoder cleans the syndrome every tick (score halved)
  reveal: boolean; // practice: show the hidden errors (no score)
  shields: number;
  score: number;
  credits: number;
  items: ItemId[];
  mech: Mech;
  stats: Stats;
  verdicts: Verdict[];
}

const zeros = (n: number): Frames => ({ X: new Uint8Array(n), Z: new Uint8Array(n) });
const checkZeros = (lat: Lattice): Frames => ({ X: new Uint8Array(lat.checks.X.length), Z: new Uint8Array(lat.checks.Z.length) });
const freshMech = (lat: Lattice, keep?: Pick<Mech, "sentinels" | "leaked" | "hot" | "scanned">): Mech => ({
  mask: checkZeros(lat), alonePrev: checkZeros(lat), clear: 0, pings: [], shield: 0, cosmic: null, burst: [], hint: null,
  sentinels: keep?.sentinels ?? [], leaked: keep?.leaked ?? [], hot: keep?.hot ?? -1, scanned: keep?.scanned ?? -1,
});

/** number of waves of this game */
export const waveCount = (s: Pick<DefenseState, "mission">) => (s.mission.levels ? WAVE_P.length : s.mission.waves.length);
/** effective error rate per checkpoint round of the current wave */
export const pOf = (s: Pick<DefenseState, "mission" | "wave" | "level">) => (s.mission.levels ? waveP(s.wave, s.level) : s.mission.waves[Math.min(s.wave, s.mission.waves.length - 1)].p);
/** the error types of the current wave */
export const typesOf = (s: Pick<DefenseState, "mission" | "wave" | "level">): Pauli[] => (s.mission.levels ? activeTypes(s.wave, s.level) : s.mission.waves[Math.min(s.wave, s.mission.waves.length - 1)].types);
/** the first wave (0-based) with phase flips, or -1 */
export const phaseWaveOf = (s: Pick<DefenseState, "mission" | "level">): number => (s.mission.levels ? (Number.isFinite(LEVELS[s.level].phaseWave) ? LEVELS[s.level].phaseWave : -1) : s.mission.waves.findIndex((w) => w.types.includes("Z")));
/** milliseconds between rounds */
export const tickMsOf = (s: Pick<DefenseState, "mission" | "wave" | "level">) => tickMs(s.wave, s.level) * s.mission.clock;
export const checkpointsOf = (s: Pick<DefenseState, "mission">) => s.mission.checkpointsPerWave;

export function newGame(seed = Date.now() % 2147483647, level: Level = "normal", mission: MissionId = "arcade"): DefenseState {
  const rules = MISSIONS[mission];
  const d = rules.sizes.includes(3) ? 3 : rules.sizes[0];
  const lat = makeLattice(d);
  return {
    mission: rules, level, streak: 0, byWave: [], phase: "setup", seed, draws: 0, assisted: false, alone: zeros(lat.n), wave: 0, checkpoint: 0, tick: 0, d, lat, frame: zeros(lat.n), raw: zeros(lat.n), tool: "X", assist: false, reveal: false,
    shields: rules.shields, score: 0, credits: rules.credits, items: rules.gift.slice(0, INVENTORY_SLOTS), mech: freshMech(lat), verdicts: [],
    stats: { checkpoints: 0, failures: 0, decoderAloneFailures: 0, waitedFailures: 0, playerClearedCount: 0, playerClearedCorrect: 0, clicks: 0, assistedCheckpoints: 0, discarded: 0, itemsUsed: 0 },
  };
}

/** Start (or continue with) the current wave on a code of distance d. A hot qubit (if the mission has them) is drawn for the wave. */
export function startWave(s: DefenseState, d: number): DefenseState {
  if (s.phase !== "setup") return s;
  const lat = d === s.lat.d ? s.lat : makeLattice(d);
  const sameCode = d === s.lat.d;
  let hot = sameCode ? s.mech.hot : -1;
  if (s.mission.hot > 0 && hot < 0 && !(sameCode && s.mech.scanned >= 0)) hot = Math.floor(rng(s.seed * 31 + s.wave * 977 + d)() * lat.n);
  const keep = sameCode ? { sentinels: s.mech.sentinels, leaked: s.mech.leaked, hot, scanned: s.mech.scanned } : { sentinels: [], leaked: [], hot, scanned: -1 };
  return { ...s, phase: "running", d, lat, frame: zeros(lat.n), raw: zeros(lat.n), alone: zeros(lat.n), assisted: false, tick: 0, tool: "X", mech: freshMech(lat, keep) };
}

/** the TRUE syndrome (what the checkpoint and the decoder at the checkpoint use) */
export function syndromes(s: DefenseState): Record<Pauli, Uint8Array> {
  return { X: syndrome(s.lat, "X", s.frame.X), Z: syndrome(s.lat, "Z", s.frame.Z) };
}

/** what the player SEES: the true syndrome with this round's readout errors (identical to the true one when readout errors are off) */
export function shownSyndromes(s: DefenseState): Record<Pauli, Uint8Array> {
  const y = syndromes(s);
  if (!s.mission.readout || s.mech.clear > 0) return y;
  return { X: y.X.map((v, k) => v ^ (s.mech.mask.X[k] ?? 0)), Z: y.Z.map((v, k) => v ^ (s.mech.mask.Z[k] ?? 0)) };
}

/** chebyshev-radius-1 patch around qubit c (the cosmic-ray footprint) */
export function patch(d: number, c: number): number[] {
  const ci = c % d, cj = Math.floor(c / d), out: number[] = [];
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) if (i >= 0 && i < d && j >= 0 && j < d) out.push(j * d + i);
  return out;
}

/** One round of noise. Returns the new state and the qubits that were hit (for effects only — never shown unless reveal is on). */
export function tick(s: DefenseState): { state: DefenseState; hits: { q: number; t: Pauli }[] } {
  if (s.phase !== "running") return { state: s, hits: [] };
  const M = s.mission;
  const r = rng(s.seed + s.draws * 7919);
  const types = typesOf(s);
  const pEff = pOf(s);
  const pt = perTickP(pEff);
  const frame: Frames = { X: s.frame.X.slice(), Z: s.frame.Z.slice() };
  const raw: Frames = { X: s.raw.X.slice(), Z: s.raw.Z.slice() };
  const alone: Frames = { X: s.alone.X.slice(), Z: s.alone.Z.slice() };
  const hitOne = (q: number, t: Pauli) => { frame[t][q] ^= 1; raw[t][q] ^= 1; alone[t][q] ^= 1; };
  const draws = s.draws + 1;
  const t1 = s.tick + 1;
  // the decoder hint stays valid until new errors arrive (or the computer helper changes the frame)
  const mech: Mech = { ...s.mech, pings: [], burst: [] };
  // leakage first (at most one leaked qubit at a time), so a qubit that leaks acts leaked in this same round
  if (M.leak > 0 && mech.leaked.length === 0 && r() < M.leak) mech.leaked = [Math.floor(r() * s.lat.n)];
  // per-qubit rate: the hot qubit is worse, a leaked qubit is completely random, decoupling halves phase flips (rates scale per interval)
  const special = M.hot > 0 || M.leak > 0 || mech.shield > 0;
  const ptHot = perTickP(scaleP(pEff, M.hot));
  const ptHotZ = mech.shield > 0 ? perTickP(scaleP(pEff, M.hot * SHIELD_FACTOR)) : ptHot;
  const ptZ = mech.shield > 0 ? perTickP(scaleP(pEff, SHIELD_FACTOR)) : pt;
  for (const t of types) for (let q = 0; q < s.lat.n; q++) {
    let p = pt;
    if (special) {
      if (mech.leaked.includes(q)) p = 0.5;
      else if (q === mech.hot) p = t === "Z" ? ptHotZ : ptHot;
      else if (t === "Z") p = ptZ;
    }
    if (r() < p) hitOne(q, t);
  }
  if (mech.shield > 0) mech.shield--;
  // cosmic ray: scheduled at the first round of a checkpoint interval (the warning round), lands COSMIC_WARNING rounds later
  if (M.cosmic > 0) {
    if (mech.cosmic) {
      if (mech.cosmic.in <= 1) {
        const area = patch(s.d, mech.cosmic.center);
        for (const t of types) for (const q of area) if (r() < 0.5) hitOne(q, t);
        mech.burst = area; mech.cosmic = null;
      } else mech.cosmic = { ...mech.cosmic, in: mech.cosmic.in - 1 };
    } else if (s.tick === 0 && r() < M.cosmic) mech.cosmic = { in: COSMIC_WARNING, center: Math.floor(r() * s.lat.n) };
  }
  // the qubits hit this round = the net change of the frame (a background flip and a burst flip on the same qubit cancel)
  const hits: { q: number; t: Pauli }[] = [];
  for (const t of types) for (let q = 0; q < s.lat.n; q++) if (frame[t][q] !== s.frame[t][q]) hits.push({ q, t });
  // readout errors on the displayed lights (fresh every round); a re-measure gives the player a clean view for a few rounds
  if (M.readout > 0) {
    if (mech.clear > 0) mech.clear--;
    const fresh = (n: number) => Uint8Array.from({ length: n }, () => (r() < M.readout ? 1 : 0));
    mech.mask = { X: fresh(s.lat.checks.X.length), Z: fresh(s.lat.checks.Z.length) };
  }
  mech.pings = hits.filter((h) => mech.sentinels.includes(h.q));
  if (hits.length || s.assist) mech.hint = null;
  // the computer helper decodes what the player sees (fake lights included, unless the view is clear)
  const playerNoisy = M.readout > 0 && mech.clear === 0;
  if (s.assist) for (const t of types) {
    let y = syndrome(s.lat, t, frame[t]);
    if (playerNoisy) y = y.map((v, k) => v ^ mech.mask[t][k]);
    const { correction } = unionFind(s.lat.graph[t], y);
    for (let q = 0; q < s.lat.n; q++) frame[t][q] ^= correction[q];
  }
  // the computer alone: without readout errors it decodes every round. With readout errors it sees its own lights through the same mask
  // (it has no Re-measure) and only acts on lights that were on in two rounds in a row (a simple persistence filter against fake lights);
  // the last round of an interval is skipped, since nobody gets to act on that round's view before the check.
  if (M.readout === 0) for (const t of types) {
    const { correction } = unionFind(s.lat.graph[t], syndrome(s.lat, t, alone[t]));
    for (let q = 0; q < s.lat.n; q++) alone[t][q] ^= correction[q];
  } else if (t1 < TICKS_PER_CHECKPOINT) {
    const prev: Frames = { X: mech.alonePrev.X.slice(), Z: mech.alonePrev.Z.slice() };
    for (const t of types) {
      const view = syndrome(s.lat, t, alone[t]).map((v, k) => v ^ mech.mask[t][k]);
      const act = view.map((v, k) => v & (mech.alonePrev[t][k] ?? 0));
      const { correction } = unionFind(s.lat.graph[t], act);
      for (let q = 0; q < s.lat.n; q++) alone[t][q] ^= correction[q];
      prev[t] = view.map((v, k) => v & (act[k] ^ 1)); // remember what it saw and has not acted on yet
    }
    mech.alonePrev = prev;
  }
  return { state: { ...s, frame, raw, alone, draws, mech, assisted: s.assisted || s.assist, tick: t1, phase: t1 >= TICKS_PER_CHECKPOINT ? "checkpoint" : "running" }, hits };
}

/** The player applies the current tool (X or Z) to data qubit q. */
export function flip(s: DefenseState, q: number, t: Pauli = s.tool): DefenseState {
  if (s.phase !== "running" || q < 0 || q >= s.lat.n || !typesOf(s).includes(t)) return s;
  const frame: Frames = { ...s.frame, [t]: s.frame[t].slice() };
  frame[t][q] ^= 1;
  // clicking a suggested qubit removes just that ring; any other click makes the suggestion stale
  const h = s.mech.hint;
  let hint: Frames | null = null;
  if (h && h[t][q] === 1) { hint = { ...h, [t]: h[t].slice() }; hint[t][q] = 0; if (!hint.X.some((v) => v) && !hint.Z.some((v) => v)) hint = null; }
  return { ...s, frame, mech: { ...s.mech, hint }, stats: { ...s.stats, clicks: s.stats.clicks + 1 } };
}

// ---------------------------------------------------------------- items and the shop

/** Can this item be used right now? (sentinel also needs room for another sentinel) */
export function canUse(s: DefenseState, item: ItemId): boolean {
  if (s.phase !== "running") return false;
  switch (item) {
    case "sentinel": return s.mech.sentinels.length < MAX_SENTINELS;
    case "remeasure": return s.tick > 0 && s.mission.readout > 0 && s.mech.clear === 0;
    case "shield": return typesOf(s).includes("Z") && s.mech.shield === 0;
    case "calibrate": return s.mission.hot > 0 && s.mech.scanned === -1;
    case "reset": return s.mech.leaked.length > 0;
    // nothing to see or to throw away before the first round of noise
    case "hint": case "discard": return s.tick > 0;
  }
}

/** Use the item in inventory slot `slot` (target = qubit for targeted items). Returns the same state if it cannot be used. */
export function useItem(s: DefenseState, slot: number, target?: number): DefenseState {
  const item = s.items[slot];
  if (!item || !canUse(s, item)) return s;
  if (TARGETED.includes(item) && (target === undefined || target < 0 || target >= s.lat.n || s.mech.sentinels.includes(target))) return s;
  const items = s.items.filter((_, k) => k !== slot);
  const stats = { ...s.stats, itemsUsed: s.stats.itemsUsed + 1 };
  const mech: Mech = { ...s.mech };
  const n = s.lat.n;
  switch (item) {
    case "hint": {
      const y = shownSyndromes(s);
      mech.hint = { X: unionFind(s.lat.graph.X, y.X).correction, Z: typesOf(s).includes("Z") ? unionFind(s.lat.graph.Z, y.Z).correction : new Uint8Array(n) };
      break;
    }
    case "sentinel": mech.sentinels = [...mech.sentinels, target!]; break;
    case "remeasure": mech.clear = REMEASURE_ROUNDS; break;
    case "shield": mech.shield = SHIELD_ROUNDS; break;
    case "calibrate": mech.scanned = mech.hot >= 0 ? mech.hot : -2; mech.hot = -1; break;
    case "reset": mech.leaked = []; break;
    case "discard":
      // post-selection: this checkpoint round is thrown away and started again from a freshly encoded qubit; nothing is judged
      // the round restarts like a new checkpoint interval: view, warnings and the computer's memory are reset; a running shield keeps going
      return {
        ...s, items, frame: zeros(n), raw: zeros(n), alone: zeros(n), tick: 0, assisted: false,
        mech: { ...freshMech(s.lat, { sentinels: mech.sentinels, leaked: mech.leaked, hot: mech.hot, scanned: mech.scanned }), shield: mech.shield },
        stats: { ...stats, discarded: s.stats.discarded + 1 },
      };
  }
  return { ...s, items, mech, stats };
}

export const canBuy = (s: DefenseState, item: ItemId) => s.phase === "setup" && s.mission.shop.includes(item) && s.credits >= ITEM_PRICE[item] && s.items.length < INVENTORY_SLOTS;
export function buy(s: DefenseState, item: ItemId): DefenseState {
  if (!canBuy(s, item)) return s;
  return { ...s, credits: s.credits - ITEM_PRICE[item], items: [...s.items, item] };
}
/** sell back for half the price (to free a slot) */
export function sell(s: DefenseState, slot: number): DefenseState {
  const item = s.items[slot];
  if (s.phase !== "setup" || !item) return s;
  return { ...s, credits: s.credits + Math.floor(ITEM_PRICE[item] / 2), items: s.items.filter((_, k) => k !== slot) };
}

/** Points it costs to change the code size in the middle of a checkpoint round (free at the start of a round). */
export const changeSizeCost = (s: DefenseState): number => (s.phase === "running" && s.tick > 0 ? 50 * (s.wave + 1) : 0);

/** Go back to the code-size choice for the current wave. The current checkpoint round restarts with a fresh code, so changing size in the
 *  middle of a round costs points (otherwise it would be a free way to wipe the errors before a checkpoint). */
export function changeSize(s: DefenseState): DefenseState {
  if (s.phase !== "running") return s;
  const n = s.lat.n;
  return { ...s, phase: "setup", tick: 0, frame: zeros(n), raw: zeros(n), alone: zeros(n), assisted: false, mech: { ...s.mech, cosmic: null, hint: null, clear: 0 }, score: Math.max(0, s.score - changeSizeCost(s)) };
}

export const setTool = (s: DefenseState, tool: Pauli): DefenseState => (typesOf(s).includes(tool) ? { ...s, tool } : s);
/** choose the difficulty; only before the first real checkpoint, and only where the mission offers it */
export const setLevel = (s: DefenseState, level: Level): DefenseState => (s.mission.levels && s.phase === "setup" && s.stats.checkpoints === 0 ? { ...s, level } : s);
export const setAssist = (s: DefenseState, assist: boolean): DefenseState => ({ ...s, assist });
export const setReveal = (s: DefenseState, reveal: boolean): DefenseState => ({ ...s, reveal });

export function pointsFor(wave: number, d: number, playerCleared: boolean, assist: boolean, reveal: boolean, streak = 0): number {
  if (reveal) return 0;
  const base = 100 * (wave + 1) + 20 * (d - 3);
  const bonus = playerCleared ? 50 * (wave + 1) : 0;
  return Math.round((base + bonus) * (assist ? 0.5 : 1) * (playerCleared && !assist ? streakMultiplier(streak) : 1));
}
/** shop credits for a checkpoint: something for surviving, more for a clean board */
export const creditsFor = (wave: number, failed: boolean, playerCleared: boolean, reveal: boolean) => (reveal || failed ? 0 : 10 + 5 * wave + (playerCleared ? 10 : 0));

/** Read the logical qubit out: decoder on what is left, logical check, scoring, then reset for the next interval. */
export function resolveCheckpoint(s: DefenseState, recordSteps = true): { state: DefenseState; verdict: Verdict } {
  const perType: Verdict["perType"] = {};
  let failed = false, decoderAloneFailed = false, waitedFailed = false, playerCleared = true;
  const assisted = s.assisted || s.assist;
  const types = typesOf(s);
  for (const t of types) {
    const synd = syndrome(s.lat, t, s.frame[t]);
    const leftDefects = synd.reduce((a, b) => a + b, 0);
    const uf = unionFind(s.lat.graph[t], synd, recordSteps);
    const residual = s.frame[t].map((v, q) => v ^ uf.correction[q]);
    const logical = isLogical(s.lat, t, residual);
    const waited = unionFind(s.lat.graph[t], syndrome(s.lat, t, s.raw[t]));
    const waitedLogical = isLogical(s.lat, t, s.raw[t].map((v, q) => v ^ waited.correction[q]));
    const aloneUf = unionFind(s.lat.graph[t], syndrome(s.lat, t, s.alone[t]));
    const decoderAloneLogical = isLogical(s.lat, t, s.alone[t].map((v, q) => v ^ aloneUf.correction[q]));
    const cleared = leftDefects === 0 && !assisted;
    perType[t] = { leftDefects, uf, logical, decoderAloneLogical, waitedLogical, playerCleared: cleared };
    failed ||= logical; decoderAloneFailed ||= decoderAloneLogical; waitedFailed ||= waitedLogical; playerCleared &&= cleared;
  }
  const counted = !s.reveal;
  const clean = playerCleared && !failed && counted;
  const streak = clean ? s.streak + 1 : counted ? 0 : s.streak;
  const points = failed ? 0 : pointsFor(s.wave, s.d, playerCleared, assisted, s.reveal, streak);
  const credits = s.mission.shop.length ? creditsFor(s.wave, failed, playerCleared, s.reveal) : 0;
  const pEff = pOf(s);
  const verdict: Verdict = { wave: s.wave, checkpoint: s.checkpoint, d: s.d, pEff, perType, failed, decoderAloneFailed, waitedFailed, playerCleared, points, credits, streak, streakMult: clean ? streakMultiplier(streak) : 1 };
  const byWave = counted ? addWaveStats(s.byWave, { wave: s.wave, p: pEff, d: s.d, level: s.level, twoTypes: types.length === 2 }, failed, decoderAloneFailed, waitedFailed) : s.byWave;
  const stats: Stats = counted ? {
    ...s.stats,
    checkpoints: s.stats.checkpoints + 1,
    failures: s.stats.failures + (failed ? 1 : 0),
    decoderAloneFailures: s.stats.decoderAloneFailures + (decoderAloneFailed ? 1 : 0),
    waitedFailures: s.stats.waitedFailures + (waitedFailed ? 1 : 0),
    playerClearedCount: s.stats.playerClearedCount + (playerCleared ? 1 : 0),
    playerClearedCorrect: s.stats.playerClearedCorrect + (playerCleared && !failed ? 1 : 0),
    assistedCheckpoints: s.stats.assistedCheckpoints + (assisted ? 1 : 0),
  } : s.stats;
  let shields = s.shields - (failed && counted ? 1 : 0);
  let { wave, checkpoint } = s;
  checkpoint++;
  let phase: Phase = "running";
  // within a wave the tools keep running: a shield or a re-measure bought near the end of a round is not cut short by the checkpoint
  let mech: Mech = { ...freshMech(s.lat, { sentinels: s.mech.sentinels, leaked: s.mech.leaked, hot: s.mech.hot, scanned: s.mech.scanned }), shield: s.mech.shield, clear: s.mech.clear };
  if (shields <= 0) phase = "over";
  else if (checkpoint >= s.mission.checkpointsPerWave) {
    checkpoint = 0; wave++; phase = "setup";
    mech = freshMech(s.lat); // a new wave: sentinels are collected, leaks cleared, shield and clear view end, a new hot qubit will be drawn
    if (wave >= waveCount(s)) { phase = "won"; wave = waveCount(s) - 1; }
    else if (counted) shields = Math.min(s.mission.shields, shields + 1); // surviving a (real) wave repairs one shield
  }
  const n = s.lat.n;
  return {
    verdict,
    state: { ...s, phase, wave, checkpoint, tick: 0, shields, score: s.score + points, credits: s.credits + credits, stats, streak, byWave, frame: zeros(n), raw: zeros(n), alone: zeros(n), assisted: false, tool: "X", mech, verdicts: [...s.verdicts, verdict] },
  };
}

function addWaveStats(list: WaveStats[], base: Omit<WaveStats, "checkpoints" | "failures" | "aloneFailures" | "waitedFailures">, failed: boolean, alone: boolean, waited: boolean): WaveStats[] {
  const i = list.findIndex((w) => w.wave === base.wave);
  const cur = i >= 0 ? list[i] : { ...base, checkpoints: 0, failures: 0, aloneFailures: 0, waitedFailures: 0 };
  const next = { ...cur, d: base.d, checkpoints: cur.checkpoints + 1, failures: cur.failures + (failed ? 1 : 0), aloneFailures: cur.aloneFailures + (alone ? 1 : 0), waitedFailures: cur.waitedFailures + (waited ? 1 : 0) };
  return i >= 0 ? list.map((w, k) => (k === i ? next : w)) : [...list, next];
}

/** 95 % Wilson score interval for k successes in n trials */
export function wilson(k: number, n: number, z = 1.96): { lo: number; hi: number } {
  if (n <= 0) return { lo: 0, hi: 1 };
  const ph = k / n, den = 1 + (z * z) / n, c = ph + (z * z) / (2 * n), m = z * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n));
  return { lo: Math.max(0, (c - m) / den), hi: Math.min(1, (c + m) / den) };
}
