// "Quantum Crisis": the story frame of the campaign. Everything here is ORIGINAL fiction written for this project; mission data (numbers, outcomes, goals)
// never comes from this file. The mission tree, the districts and the scientific content are unchanged: this layer only gives every mission a code name,
// an operational objective (what the player is being asked to achieve in the story) and a short story beat, and names the kind of mini-game it is.
import type { Json } from "../engine";

export const CRISIS = {
  title: "Quantum Crisis",
  premise: "You are a quantum systems engineer at the QTA6 Quantum Research Centre. Overnight, the centre's quantum computers began to fail: bit flips, phase errors, drifting calibrations, readouts that lie. Everything leads to NEXUS-1, the centre's critical processor. You start in the training wing, learn to measure a qubit honestly, and work your way inwards to take control of NEXUS-1 before it melts down.",
  stakes: "Every experiment you run is a real quantum simulation (computed ahead of time by the project's Python engine and replayed; never a live quantum computer). Fiction: the centre, the people and the emergency.",
  finale: "NEXUS-1 can be saved only by combining everything you learned: diagnose, detect, mitigate, correct, and verify.",
} as const;

export interface Wing { name: string; role: string; chapter: string; beat: string }
/** The six districts, seen as the wings of the research centre. */
export const WINGS: Record<string, Wing> = {
  academy: { name: "Training Wing", role: "learn to measure", chapter: "Chapter 1 · First Contact", beat: "The first failures are small: a flickering qubit, a hidden phase, a broken link. Learn what noise does and how many shots it takes to see it." },
  neon_labs: { name: "Detection Lab", role: "catch faults early", chapter: "Chapter 2 · Sentinels", beat: "Faulty circuits keep producing believable garbage. Place sentinel checks so that bad runs announce themselves, and find out what protection costs." },
  sunset_bay: { name: "Measurement Lab", role: "tame the noise", chapter: "Chapter 3 · Signal in the Noise", beat: "Detectors misread and gates bias every result. Calibrate, extrapolate and spend shots wisely to get the true value back." },
  quantum_core: { name: "Containment Core", role: "protect a logical qubit", chapter: "Chapter 4 · Hold the Line", beat: "Detecting and mitigating is not enough for a memory that must last. Read the syndromes, connect the defects and keep the logical qubit alive." },
  circuit_harbor: { name: "Resource Control", role: "decide under limits", chapter: "Chapter 5 · Spend Wisely", beat: "Qubits, shots and credits are finite and the device drifts. Choose the plan that survives today's noise, not last week's." },
  nexus_central: { name: "NEXUS-1 Control", role: "save the processor", chapter: "Chapter 6 · Meltdown", beat: "Three systems fail together. One shared budget, one run, and nothing you learned is optional." },
};

export interface Operation { code: string; goal: string; beat: string }
const O = (code: string, goal: string, beat: string): Operation => ({ code, goal, beat });
/** One entry per mission: code name, operational objective and story beat. */
export const OPERATIONS: Record<string, Operation> = {
  A1: O("STREET-LIGHT", "Measure the flickering test qubit often enough to know how often it lies, within the precision the maintenance log requires.", "Bench qubit Q-1 reads wrong now and then. Nobody knows how often. Your first job is to find out honestly."),
  A2: O("INVISIBLE PHASE", "Show that a qubit is losing its phase, even though the usual readout cannot see it, by choosing the measurement basis that can.", "The standard test says Q-2 is perfectly healthy. It is not: its phase is leaking away where that test does not look."),
  A3: O("BROKEN LINK", "Verify that the two linked qubits still agree in every basis the link is supposed to protect.", "Two qubits that should stay perfectly correlated have started to disagree. Find out in which bases the link is broken."),
  A4: O("MESSAGE IN THREE", "Read the parity checks of the three-qubit memory and flip back the one qubit that was hit, if any.", "A message is stored across three qubits. One of them may have flipped. The checks will tell you which, not what the message is."),
  D1: O("FIRST SENTINELS", "Place sentinel qubits on the unit's core circuit so that faulty runs are discarded and the kept runs are cleaner.", "Unit NX-4 keeps returning corrupted states. Sentinels cannot stop the faults, but they can tell you which runs to distrust."),
  D2: O("ANCILLA LEDGER", "Decide how many sentinels are worth their extra qubits and gates, and stay inside the unit's budget.", "Every sentinel costs a qubit and extra noisy gates. The ledger does not allow waste."),
  D3: O("HIDDEN FAULT", "Read the alarm pattern and mark every place in the circuit where a single fault could have caused it.", "One alarm fired. One fault caused it. Narrow down where, using only what the sentinels reported."),
  D4: O("T-GATE CRISIS", "Protect a circuit whose T gates break the sentinels that watch them, without spending more than the budget allows.", "The new core uses T gates, and a T gate on a watched wire breaks its watcher. Place the sentinels around the trouble."),
  D5: O("PROTECTION PARADOX", "Find out whether more protection is better on a shallow circuit, and stop where it stops paying off.", "Management wants maximum protection everywhere. On a shallow circuit, the numbers may disagree."),
  D6: O("UNDER PRESSURE", "Deliver the required fidelity and acceptance with at most three ancillas, and see how your plan compares with the best the lab found.", "The lab wants high fidelity, high acceptance and almost no spare qubits. All at once."),
  M1: O("CORRUPTED READOUT", "Spend some shots calibrating the detectors, then use the calibration to correct the readout of the real measurement.", "The detectors misread zeros and ones differently. A few calibration shots can undo most of it."),
  M2: O("SHOT BUDGET", "Split the shot budget between calibration and signal so that the final estimate is as accurate as possible.", "Every calibration shot is a signal shot you do not get. Find the split that hurts least."),
  M3: O("ZERO NOISE", "Run deliberately noisier copies of the circuit and extrapolate back to the noiseless value.", "Gate noise biases the result in a smooth way. Make it worse on purpose, watch the trend, and read it backwards."),
  M4: O("VARIANCE TRAP", "Reach a trustworthy estimate with only a small shot budget, resisting the fancy method that amplifies noise.", "A high-order extrapolation looks brilliant on paper. With so few shots it may just amplify the noise."),
  M5: O("ADAPTIVE PILOT", "Use a few pilot shots to learn where the noise is worst, then send the remaining shots where they matter most.", "Do not spread shots evenly. Probe first, then spend where the uncertainty is."),
  M6: O("PRECISION UNDER PRESSURE", "Combine readout calibration and extrapolation within one budget and be judged by repeated trials, not by one lucky run.", "Both readout and gate errors hit the same measurement. One budget, several tools, judged over many trials."),
  C1: O("SYNDROME INITIATION", "Read the parity checks of the logical qubit's guard and decide which data qubit to correct.", "Three data qubits guard one logical qubit. The parity checks say where a flip happened, not what the qubit holds."),
  C2: O("GRID LOCKDOWN", "Reproduce the matching decoder's correction on the distance-3 surface code and learn how defects pair up.", "The containment grid is live. Each flip lights up the stabilizers next to it. Pair the lights."),
  C3: O("CONNECT THE DEFECTS", "Clear every alarm on the lattice with a chain of corrections, and keep the logical qubit alive while you do it.", "Stabilizers have fired. Connect the defects. Clearing the alarms is not yet saving the qubit."),
  C4: O("BOUNDARY ESCAPE", "Handle a lone defect by sending it to the lattice boundary.", "Only one alarm is lit. A defect does not always need a partner: it can leave through the edge."),
  C5: O("LOGICAL TRAP", "Choose between two corrections that both silence every alarm, only one of which saves the logical qubit.", "Two fixes silence the alarms. They differ by a logical operator no check can see. One saves the qubit. One destroys it."),
  C6: O("DISTANCE DECISION", "Pick the smallest code distance that meets the logical failure target within the qubit budget.", "A memory must stay below a failure target, and the centre can only lend so many physical qubits."),
  C7: O("TIME IS A RESOURCE", "Decode on a lattice where the measurements themselves can lie, using detection events in space and time.", "Measurements can be wrong. A flipped measurement creates two events, one before and one after."),
  C8: O("HUMAN VS MWPM", "Decode a distance-5 code and compare your correction with the minimum-weight matching decoder.", "A larger code, the same question. Out-think the decoder or at least keep up with it."),
  O1: O("LIMITED QUBITS", "Choose the protection that gives the best fidelity-acceptance trade-off with only two ancilla qubits.", "Resource Control can lend two ancillas. Make them count."),
  O2: O("CALIBRATION DRIFT", "Decide whether to trust last week's numbers or pay for fresh calibration, now that the device is noisier.", "The strategy was tuned on old calibration data. Today's device is noisier."),
  O3: O("PARETO CHALLENGE", "Find a plan that no other plan beats on every objective at once.", "Four objectives pull in different directions. There is no single best plan, only plans that nothing else dominates."),
  O4: O("RESOURCE CRISIS", "Share ancillas and shots between a detection circuit and a measurement lab so both systems stay inside their targets.", "Two systems need help at once and they draw on the same pool."),
  N1: O("QUANTUM MELTDOWN", "Detect, mitigate and correct across three failing systems, spending one shared budget in a single run, and verify each target.", "NEXUS-1 is failing in three ways at once. Diagnose, protect, mitigate, correct and check the processor before it is too late."),
};

/** The kind of mini-game a mission is, by what the player actually does in it. */
export function miniGame(m: Json): { name: string; verb: string } {
  switch (m.kind) {
    case "experiment": return m.id === "A2" ? { name: "Decoherence Control Room", verb: "find the dephasing" } : { name: "Qubit Measurement Challenge", verb: "measure and narrow the interval" };
    case "repetition": return { name: "Error Hunter", verb: "read the syndrome, fix the qubit" };
    case "diagnosis": return { name: "Error Hunter", verb: "locate the fault from the alarm" };
    case "detection": return { name: "Quantum Circuit Puzzle", verb: "place the sentinel checks" };
    case "mitigation": return { name: "Error Mitigation Challenge", verb: "choose and budget the technique" };
    case "decoding": case "distance": return { name: "Surface Code Defense", verb: "decode the lattice, protect the logical qubit" };
    case "drift": return { name: "Decoherence Control Room", verb: "re-tune for the drifted noise" };
    case "optimization": case "joint": return { name: "Resource Command", verb: "plan under qubit, shot and credit limits" };
    case "integrated": return { name: "Final Boss: Quantum Meltdown", verb: "diagnose, detect, mitigate, correct, verify" };
    default: return { name: "Mission", verb: "complete the objective" };
  }
}
