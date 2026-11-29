// Syndrome Defense — mission rules. The campaign is six districts of Quantum City; each one is a Syndrome Defense mission that adds ONE new idea
// (a noise event or a tool) on top of the previous ones. The arcade ("Endless") mode is the original 8-wave game with Easy/Normal/Expert.
//
// Every mechanic stands for a real effect or technique (see docs/defense_campaign.md):
//   readout  — measurement (readout) errors: a check reports the wrong value for one round ("fake light")
//   cosmic   — correlated burst of errors from a high-energy impact (McEwen et al., Nat. Phys. 18, 107 (2022))
//   hot      — one qubit with a much higher error rate than the rest (calibration drift / a TLS defect)
//   leak     — leakage out of the qubit subspace: the qubit acts as fully random until it is reset
import type { Pauli } from "./code";

export type ItemId = "hint" | "sentinel" | "discard" | "remeasure" | "shield" | "calibrate" | "reset";
export type RegionId = "academy" | "neon_labs" | "sunset_bay" | "quantum_core" | "circuit_harbor" | "nexus_central";
export type MissionId = RegionId | "arcade";

export interface WaveSpec { p: number; types: Pauli[] }

export interface MissionRules {
  id: MissionId;
  /** effective error rate per checkpoint round and the error types, per wave (ignored when `levels` is on: the arcade schedule is used) */
  waves: WaveSpec[];
  checkpointsPerWave: number;
  /** code distances the player may pick */
  sizes: number[];
  /** multiplies the time between rounds */
  clock: number;
  shields: number;
  /** probability that a check reports the wrong value in one round (0 = off) */
  readout: number;
  /** probability that a cosmic-ray burst is scheduled in a checkpoint round (0 = off) */
  cosmic: number;
  /** error-rate multiplier of one hidden "hot" qubit per wave (0 = off) */
  hot: number;
  /** probability per round that a qubit leaks, at most one leaked qubit at a time (0 = off) */
  leak: number;
  /** items for sale between waves, and the starting inventory */
  shop: ItemId[];
  gift: ItemId[];
  credits: number;
  /** arcade only: Easy / Normal / Expert choice and the original 8-wave schedule */
  levels: boolean;
  /** show the practice switches (show hidden errors, computer helps) */
  practice: boolean;
}

export const INVENTORY_SLOTS = 3;
export const MAX_SENTINELS = 3;
/** rounds of decoupling bought by one shield, and the factor it applies to the phase-flip rate */
export const SHIELD_ROUNDS = 6;
export const SHIELD_FACTOR = 0.5;
/** rounds of clean view bought by one re-measure (the current round included) */
export const REMEASURE_ROUNDS = 2;
/** rounds between the cosmic-ray warning and the burst */
export const COSMIC_WARNING = 2;

export const ITEM_PRICE: Record<ItemId, number> = { hint: 20, remeasure: 25, sentinel: 30, shield: 35, calibrate: 35, discard: 40, reset: 40 };
/** items that need a qubit to be chosen after the item */
export const TARGETED: ItemId[] = ["sentinel"];

const X: Pauli[] = ["X"], XZ: Pauli[] = ["X", "Z"];
const base: Omit<MissionRules, "id" | "waves"> = {
  checkpointsPerWave: 3, sizes: [3, 5, 7], clock: 1, shields: 3, readout: 0, cosmic: 0, hot: 0, leak: 0, shop: [], gift: [], credits: 0, levels: false, practice: false,
};

export const MISSIONS: Record<MissionId, MissionRules> = {
  academy: {
    ...base, id: "academy", sizes: [3], clock: 1.4, practice: true,
    waves: [{ p: 0.03, types: X }, { p: 0.045, types: X }],
    shop: ["hint"], gift: ["hint", "hint"], credits: 0,
  },
  neon_labs: {
    ...base, id: "neon_labs", sizes: [3, 5], clock: 1.2,
    waves: [{ p: 0.045, types: X }, { p: 0.06, types: X }, { p: 0.075, types: X }],
    shop: ["hint", "sentinel", "discard"], gift: ["sentinel", "discard"], credits: 30,
  },
  sunset_bay: {
    ...base, id: "sunset_bay", sizes: [3, 5], clock: 1.2, readout: 0.06,
    waves: [{ p: 0.045, types: X }, { p: 0.06, types: X }, { p: 0.075, types: X }],
    shop: ["hint", "sentinel", "discard", "remeasure"], gift: ["remeasure", "remeasure"], credits: 40,
  },
  quantum_core: {
    ...base, id: "quantum_core", clock: 1.1, readout: 0.03,
    waves: [{ p: 0.05, types: X }, { p: 0.065, types: XZ }, { p: 0.08, types: XZ }, { p: 0.11, types: XZ }],
    shop: ["hint", "sentinel", "discard", "remeasure", "shield"], gift: ["shield"], credits: 50,
  },
  circuit_harbor: {
    ...base, id: "circuit_harbor", readout: 0.03, cosmic: 0.35, hot: 6,
    waves: [{ p: 0.055, types: X }, { p: 0.07, types: XZ }, { p: 0.085, types: XZ }],
    shop: ["hint", "sentinel", "discard", "remeasure", "shield", "calibrate"], gift: ["calibrate"], credits: 60,
  },
  nexus_central: {
    ...base, id: "nexus_central", clock: 0.9, readout: 0.04, cosmic: 0.3, hot: 6, leak: 0.04,
    waves: [{ p: 0.06, types: XZ }, { p: 0.075, types: XZ }, { p: 0.09, types: XZ }, { p: 0.105, types: XZ }],
    shop: ["hint", "sentinel", "discard", "remeasure", "shield", "calibrate", "reset"], gift: ["reset"], credits: 80,
  },
  arcade: { ...base, id: "arcade", waves: [], levels: true, practice: true },
};

export const REGION_ORDER: RegionId[] = ["academy", "neon_labs", "sunset_bay", "quantum_core", "circuit_harbor", "nexus_central"];

/** stars for a finished mission: 3 = no heart lost, 2 = one heart lost, 1 = survived */
export const starsFor = (won: boolean, heartsLost: number): number => (!won ? 0 : heartsLost === 0 ? 3 : heartsLost === 1 ? 2 : 1);
