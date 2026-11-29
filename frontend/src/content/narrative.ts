// Narrative layer of QTA6. Everything here is ORIGINAL fiction written for this project. Quantum City is a work of science fiction:
// contemporary quantum computers do not run cities. The physics behind each mission is real (see the scientific documentation);
// the characters and events are not. Mission data (numbers, outcomes) never comes from this file.

export type CharacterId = "valcourt" | "vale" | "castellanos" | "ndiaye" | "brandt" | "tessaly";

export interface Character {
  id: CharacterId; name: string; title: string; district: string; color: string; accent: string; style: string; specialty: string;
  intro: string[]; campaign: string[]; hair: "short" | "bun" | "curls" | "cap" | "bald" | "long"; glasses: boolean;
}

export const CAST: Record<CharacterId, Character> = {
  valcourt: { id: "valcourt", name: "Prof. Inés Valcourt", title: "Quantum Academy instructor", district: "academy", color: "#FFC857", accent: "#FF9F5A",
    style: "Patient and Socratic; answers questions with better questions.", specialty: "Measurement, statistics and the three-qubit repetition code.",
    intro: ["Welcome to the Academy, engineer. The network is failing district by district, and nobody trusts a repair that nobody understands.",
            "We start small: one qubit, one measurement. Ask the data what it knows — and how sure it is."],
    campaign: ["Good. You are asking about uncertainty before asking for answers. Keep that habit.", "The Academy lights are back. The other districts need you more than I do."],
    hair: "bun", glasses: true },
  vale: { id: "vale", name: "Dr. Soren Vale", title: "Neon Labs research director", district: "neon_labs", color: "#01CDFE", accent: "#8F3FE0",
    style: "Dry, precise, allergic to hand-waving. Quotes numbers, not adjectives.", specialty: "Spacetime Pauli checks, post-selection and Clifford+T circuits.",
    intro: ["Neon Labs runs circuits that cannot afford a silent fault. We add sentinel qubits that watch the computation and veto it when they disagree.",
            "A veto costs shots. Always read the acceptance next to the fidelity."],
    campaign: ["Fidelity without acceptance is a magic trick. You reported both. Acceptable.", "Detection holds. Whatever slips past my sentinels, the next district has to measure honestly."],
    hair: "short", glasses: true },
  castellanos: { id: "castellanos", name: "Mira “Dial” Castellanos", title: "Sunset Bay calibration specialist", district: "sunset_bay", color: "#FF71CE", accent: "#FFC857",
    style: "Warm, quick, a little irreverent. Talks about shots like groceries.", specialty: "Readout calibration, zero-noise extrapolation and shot budgets.",
    intro: ["Sunset Bay is where the readings come in — and where they get corrupted. We do not repair the state here; we get a better estimate out of what we have.",
            "Every calibration shot is a signal shot you do not get. Spend wisely."],
    campaign: ["Nice. You noticed that a clever method can lose to doing nothing. That is not a failure, that is calibration.", "The bay is reading clean. Take the estimates north to Quantum Core."],
    hair: "curls", glasses: false },
  ndiaye: { id: "ndiaye", name: "Axel Ndiaye", title: "Quantum Core decoder engineer", district: "quantum_core", color: "#B967FF", accent: "#01CDFE",
    style: "Terse; loves puzzles; will not say the answer first.", specialty: "Surface-code syndromes, matching decoders and logical errors.",
    intro: ["The Core keeps the city's logical memory. Physical qubits fail all the time; the code only needs us to find the pattern.",
            "Defects come in pairs, or they escape through a boundary. Connect them. Then check the logical qubit — a quiet alarm is not the same as a saved qubit."],
    campaign: ["You connected defects and still checked the logical outcome. Good instincts.", "The Core is stable. Distance, time and decoder speed — all costs. The Harbor will tell you how to pay."],
    hair: "cap", glasses: false },
  brandt: { id: "brandt", name: "Capt. Odalys Brandt", title: "Circuit Harbor resource coordinator", district: "circuit_harbor", color: "#FF9F5A", accent: "#01CDFE",
    style: "Gruff, logistical, fair. Everything is a manifest.", specialty: "Resource budgets, Pareto fronts and calibration drift.",
    intro: ["Harbor rules: nothing is free, nothing is stored forever, and last week's calibration is last week's.",
            "You will get a budget of qubits, gates and shots. Spend it on the plan that dominates — or explain why you did not."],
    campaign: ["You priced the plan before running it. That is what keeps ships afloat.", "Manifest signed. Nexus Central is calling — they want all three pillars on one budget."],
    hair: "long", glasses: false },
  tessaly: { id: "tessaly", name: "Commander Ravi Tessaly", title: "Nexus Central operations commander", district: "nexus_central", color: "#FF6F91", accent: "#FFC857",
    style: "Calm under pressure; speaks in short, ordered sentences.", specialty: "Integrated operations across detection, mitigation and correction.",
    intro: ["Network status: unstable. Six districts, one shared budget, no second attempt on the same budget.",
            "Detection for the first subsystem. Mitigation for the second. A code for the logical memory. Then we execute — once."],
    campaign: ["Whatever happens next, the numbers you produced are real simulation results. Read them before you celebrate or despair."],
    hair: "short", glasses: false },
};

export interface DistrictArt { id: string; tagline: string; color: string; accent: string; character: CharacterId; arc: string; }
export const DISTRICT_ART: Record<string, DistrictArt> = {
  academy: { id: "academy", tagline: "Warm evening light over the campus where every engineer starts.", color: "#FFC857", accent: "#FF9F5A", character: "valcourt", arc: "Learn to read noisy measurements." },
  neon_labs: { id: "neon_labs", tagline: "Laboratory towers humming in cyan and violet.", color: "#01CDFE", accent: "#8F3FE0", character: "vale", arc: "Detect faults you cannot see." },
  sunset_bay: { id: "sunset_bay", tagline: "A pink-and-orange waterfront of measurement stations.", color: "#FF71CE", accent: "#FF9F5A", character: "castellanos", arc: "Recover clean estimates from corrupted readings." },
  quantum_core: { id: "quantum_core", tagline: "Server towers behind a lattice of stabilizers.", color: "#B967FF", accent: "#01CDFE", character: "ndiaye", arc: "Protect a logical qubit by decoding syndromes." },
  circuit_harbor: { id: "circuit_harbor", tagline: "Neon cargo cranes and a very strict ledger.", color: "#FF9F5A", accent: "#01CDFE", character: "brandt", arc: "Spend limited qubits, gates and shots wisely." },
  nexus_central: { id: "nexus_central", tagline: "The downtown tower that ties the network together.", color: "#FF6F91", accent: "#FFC857", character: "tessaly", arc: "Restore the whole network on one budget." },
};

export const WORLD = {
  city: "Quantum City",
  prologue: "Quantum City runs on a distributed network of experimental quantum processors. Tonight the network shows nonsense: corrupted readings, faults nobody can locate, memories that decay. Six districts. One failing quantum network. You are the engineer who has to understand why — and fix it with the budget you are given.",
  disclaimer: "QTA6 is a work of science fiction. No contemporary quantum computer operates a city's infrastructure. The characters, places and events are fictional; the noise models are synthetic game scenarios and are not measurements of any real device; every number you see comes from a simulation run by the project's scientific engine.",
  broadcast: ["QUANTUM NETWORK OFFLINE", "Six districts. One failing quantum network."],
};
