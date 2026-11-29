// Campaign text: one Syndrome Defense mission per district. Plain language first: short sentences, one new idea per district.
import type { RegionId } from "../defense/campaign";
import type { CharacterId } from "./narrative";

export interface RegionText {
  name: string;
  chapter: string;
  /** what this district teaches, as a pillar of the challenge */
  pillar: "basics" | "detection" | "mitigation" | "correction" | "resources" | "final";
  speaker: CharacterId;
  /** story before the mission: one or two short sentences */
  story: string;
  /** the one new thing in this district, in one plain sentence */
  newIdea: string;
  /** how to deal with it, in one plain sentence */
  how: string;
  /** one line that ties it to real quantum hardware */
  real: string;
  win: string;
}

export const REGION_TEXT: Record<RegionId, RegionText> = {
  academy: {
    name: "Quantum Academy", chapter: "Chapter 1 · First Contact", pillar: "basics", speaker: "valcourt",
    story: "Every engineer starts here. A small code, slow noise, and you.",
    newIdea: "Errors are hidden, but a tile lights up when an odd number of its corner qubits are broken.",
    how: "Click the qubit the lit tiles point to, and the lights go out.",
    real: "This is a distance-3 rotated surface code (the smallest useful size), the layout used in today's quantum-memory experiments (here with bit flips only).",
    win: "You can read the lights. The labs are waiting.",
  },
  neon_labs: {
    name: "Neon Labs", chapter: "Chapter 2 · Sentinels", pillar: "detection", speaker: "vale",
    story: "The lab towers keep losing data, and nobody sees it happen. Watch the weak spots.",
    newIdea: "You can get an alarm when one qubit is hit, and you can throw a suspect stretch of play away and retry.",
    how: "Put a Sentinel on a qubit you do not trust. Use Discard & retry when things look lost before the check.",
    real: "The Sentinel is inspired by heralded (erasure) error detection, where hardware signals that an error happened; it is simplified because it also tells you the error type. Post-selection throws away suspect runs and retries, paying with extra time and shots.",
    win: "You caught faults you could not see. Next, the readings start to lie.",
  },
  sunset_bay: {
    name: "Sunset Bay", chapter: "Chapter 3 · Signal in the Noise", pillar: "mitigation", speaker: "castellanos",
    story: "The measurement stations by the bay are unreliable. Some lights are fake.",
    newIdea: "A glitch can show a fake light, or hide a real one, for one round. A real error stays on.",
    how: "Wait one more round before you act, or use Re-measure to see the true lights.",
    real: "Readout errors are real: each measurement can return the wrong value. Real codes repeat their checks many times and decode across space and time.",
    win: "You trust a light only when it stays. The core needs you.",
  },
  quantum_core: {
    name: "Quantum Core", chapter: "Chapter 4 · Hold the Line", pillar: "correction", speaker: "ndiaye",
    story: "The core protects the city's most important qubit. Pick the right size of code for each wave.",
    newIdea: "A bigger code is safer only while the noise is low, and pink phase flips now arrive too.",
    how: "Check the risk numbers before each wave. The Shield halves pink errors for 6 rounds.",
    real: "Below the threshold (a critical noise level) a bigger code fails less; above it, a bigger code fails more. Dynamical decoupling uses echo pulses to suppress slow phase (dephasing) errors.",
    win: "The core held. Now do it on a budget.",
  },
  circuit_harbor: {
    name: "Circuit Harbor", chapter: "Chapter 5 · Spend Wisely", pillar: "resources", speaker: "brandt",
    story: "One qubit at the harbor has gone bad, and cosmic rays hit the docks. Every tool costs credits.",
    newIdea: "A hidden hot qubit breaks far more often, and a cosmic ray can break up to a 3×3 patch at once.",
    how: "Use Calibrate to find and retune the hot qubit. When the warning appears, get ready to fix a cluster.",
    real: "Real chips have drifting or defective (TLS) qubits that recalibration must find, and suffer correlated bursts of errors from cosmic rays. Real bursts come with no warning: the warning here is a game aid.",
    win: "Budget balanced, harbor safe. One tower left.",
  },
  nexus_central: {
    name: "Nexus Central", chapter: "Chapter 6 · Meltdown", pillar: "final", speaker: "tessaly",
    story: "The city's main processor is failing. Everything you have met comes back at once.",
    newIdea: "A qubit can leak out of the code: it turns grey and acts completely at random.",
    how: "Use Reset on a grey qubit to bring it back.",
    real: "Leakage (the qubit escapes to a state outside 0 and 1) is a major error source in superconducting chips. Real leakage is hidden (the grey colour is a game aid) and can spread until reset or leakage-reduction operations remove it.",
    win: "The processor is stable. Quantum City is back online.",
  },
};
