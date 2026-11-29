// Syndrome Defense tutorial: hand-made board states on a size-3 code. No clock, no random noise. The rules use the real code (flip, syndrome),
// so what the player sees is physically correct. Pure data + functions here; the screen is Tutorial.tsx.
import { isLogical, syndrome } from "../../defense/code";
import { newGame, startWave, type DefenseState } from "../../defense/game";

export type TutKind = "fix" | "watch" | "play";

export interface TutStep {
  kind: TutKind;
  title: string;
  /** what the player reads first (one idea per line) */
  lines: string[];
  /** hidden X (blue) errors, as data qubit numbers q = row*3 + column */
  errors: number[];
  /** the qubits that carry the errors: highlighted as a hint after a wrong click or a few seconds */
  hint: number[];
  /** shown when the step is solved */
  done: string;
}

// q numbering on the 3x3 board:  0 1 2 / 3 4 5 / 6 7 8
export const TUT_STEPS: TutStep[] = [
  {
    kind: "fix", title: "Step 1 of 5: one error",
    lines: ["An error is hiding on one qubit (a circle).", "Two tiles are lit. The error is on the qubit they share. Click it."],
    errors: [4], hint: [4],
    done: "Well done! The lights went out, so the error is gone.",
  },
  {
    kind: "fix", title: "Step 2 of 5: a line of errors",
    lines: ["Now two errors sit next to each other. This is a line (a chain).", "A line of errors only lights its two ends.", "The tile in the middle sees two errors. Two cancel out, so it stays dark.", "Fix both qubits."],
    errors: [3, 4], hint: [3, 4],
    done: "Well done! You fixed the whole line.",
  },
  {
    kind: "fix", title: "Step 3 of 5: the edge",
    lines: ["Only ONE tile is lit.", "That happens when the error sits on the edge of the board.", "There is no blue tile on the other side to light up.", "Click a qubit of the lit tile that sits on the top edge."],
    errors: [1], hint: [1],
    done: "Well done! Edge errors light just one tile.",
  },
  {
    kind: "watch", title: "Step 4 of 5: how you lose",
    lines: ["No tiles are lit. It looks safe.", "But errors are still hiding. Press the button to see them."],
    errors: [1, 4, 7], hint: [],
    done: "This line goes from top to bottom. No tile can see it. This is why you must fix errors before they join up.",
  },
  {
    kind: "play", title: "Step 5 of 5: now play!",
    lines: ["In the game, new errors appear every round.", "Watch the lights. Click the qubit between two lit tiles.", "Every few rounds the computer checks. A line from edge to edge costs a heart."],
    errors: [], hint: [],
    done: "",
  },
];

export const TUT_TEXT = {
  offer: "New here? Try the 1-minute tutorial.",
  open: "Tutorial",
  skip: "Skip tutorial",
  next: "Next",
  play: "Now play!",
  reveal: "Show the hidden errors",
  wrong: "That added a new error. Click it again to undo.",
  progress: "Good, that one is fixed. Keep going.",
  hintTip: "Hint: try the glowing qubit.",
  legend: "Red line = the chain that broke the data.",
} as const;

/** A frozen size-3 board (wave 1, blue errors only) with the given X errors. */
export function tutorialState(errors: number[]): DefenseState {
  const s = startWave(newGame(1), 3);
  const X = new Uint8Array(s.lat.n);
  for (const q of errors) X[q] ^= 1;
  return { ...s, frame: { X, Z: new Uint8Array(s.lat.n) }, raw: { X: X.slice(), Z: new Uint8Array(s.lat.n) } };
}

export const litCount = (s: DefenseState) => syndrome(s.lat, "X", s.frame.X).reduce((a, b) => a + b, 0);

/** Solved = no lit tiles and the leftover errors (if any) are harmless (not an edge-to-edge line). */
export const isSolved = (s: DefenseState) => litCount(s) === 0 && !isLogical(s.lat, "X", s.frame.X);

export type ClickResult = "solved" | "progress" | "wrong";

/** How to react to a click on qubit q that turned state `before` into `after`. */
export function judgeClick(before: DefenseState, after: DefenseState, q: number): ClickResult {
  if (isSolved(after)) return "solved";
  return before.frame.X[q] === 1 ? "progress" : "wrong";
}
