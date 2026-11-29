// Campaign text: one Syndrome Defense mission per district. Plain language first; every new idea is one short sentence.
import type { RegionId } from "../defense/campaign";
import type { CharacterId } from "./narrative";

export interface RegionText {
  name: string;
  chapter: string;
  /** what this district teaches, as a pillar of the challenge */
  pillar: "basics" | "detection" | "mitigation" | "correction" | "resources" | "final";
  speaker: CharacterId;
  /** story line before the mission */
  story: string;
  /** the one new thing in this district */
  newIdea: string;
  /** one line that ties it to real quantum hardware */
  real: string;
  win: string;
}

export const REGION_TEXT: Record<RegionId, RegionText> = {
  academy: {
    name: "Quantum Academy", chapter: "Chapter 1 · First Contact", pillar: "basics", speaker: "valcourt",
    story: "Every engineer starts here. A small protected qubit, slow noise, and you. Learn to read the lights before the city needs you.",
    newIdea: "Errors are hidden. A tile lights up when an odd number of its corner qubits are broken. Click a qubit to fix it.",
    real: "This is a distance-3 surface code, the same layout used in today's quantum-computing experiments.",
    win: "You can read a syndrome. The labs are waiting.",
  },
  neon_labs: {
    name: "Neon Labs", chapter: "Chapter 2 · Sentinels", pillar: "detection", speaker: "vale",
    story: "The lab towers keep losing data and nobody knows when. Put watchers on the qubits you trust least, and throw away a round you know has gone bad.",
    newIdea: "New tools: Sentinel (tells you the moment its qubit is hit) and Discard round (throw a bad round away instead of risking a heart).",
    real: "Detection without correction: flag qubits and post-selection keep only the runs where no alarm fired.",
    win: "You caught faults you could not see. Next: the readings themselves start lying.",
  },
  sunset_bay: {
    name: "Sunset Bay", chapter: "Chapter 3 · Signal in the Noise", pillar: "mitigation", speaker: "castellanos",
    story: "The measurement stations by the bay are unreliable. Some lights are fake: they blink for one round and vanish. A real alarm stays on.",
    newIdea: "Fake lights. Watch a light for two rounds before you act, or use Re-measure to see the true lights.",
    real: "Readout errors are real: every measurement has a small chance of returning the wrong value, so checks are repeated.",
    win: "You learned to trust a light only when it stays. The core needs you.",
  },
  quantum_core: {
    name: "Quantum Core", chapter: "Chapter 4 · Hold the Line", pillar: "correction", speaker: "ndiaye",
    story: "The core protects the city's logical qubit. Bigger codes hold more, but only while the noise is low enough. Choose the size of your code every wave.",
    newIdea: "Choose the code size (3, 5 or 7) and face phase flips (pink). The Decoupling shield halves phase flips for one round.",
    real: "Below the threshold a bigger code fails less; above it, a bigger code fails MORE. Dynamical decoupling suppresses phase errors.",
    win: "The logical qubit held. Now do it on a budget.",
  },
  circuit_harbor: {
    name: "Circuit Harbor", chapter: "Chapter 5 · Spend Wisely", pillar: "resources", speaker: "brandt",
    story: "The harbor cranes run on a strict ledger. One qubit has gone bad, and cosmic rays hit the docks. Every tool costs credits.",
    newIdea: "A hidden hot qubit breaks far more often, and cosmic rays hit a 3×3 patch. Calibrate finds and repairs the hot qubit.",
    real: "Real chips have defective qubits and suffer correlated bursts of errors from high-energy particles.",
    win: "Budget balanced, harbor safe. One tower left.",
  },
  nexus_central: {
    name: "Nexus Central", chapter: "Chapter 6 · Meltdown", pillar: "final", speaker: "tessaly",
    story: "NEXUS-1 is failing. Everything you have met comes back at once, and a qubit can leak out of the code entirely. Hold the processor together.",
    newIdea: "Leakage: a grey qubit acts completely randomly until you Reset it.",
    real: "Leakage to states outside the qubit is a major error source in superconducting chips; reset operations remove it.",
    win: "NEXUS-1 is stable. Quantum City is back online.",
  },
};
