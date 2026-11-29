// All player-facing text of Syndrome Defense in one place. Rule: short sentences, everyday words, one idea per line.
// Technical terms appear only after the plain explanation, in brackets, so curious players can look them up.

export const T = {
  title: "Syndrome Defense",
  subtitle: "Find hidden errors from the lights they leave. Everything runs live in your browser and matches Qiskit Aer simulations.",

  help: {
    title: "How to play",
    steps: [
      "The circles are qubits. Errors land on them, but you can't see the errors.",
      "The tiles are alarms. A tile lights up with ! when one of its corner qubits has an error.",
      "Find the qubit that sits between the lit tiles and click it. If you are right, the lights go out.",
      "One error usually lights two tiles. A line of errors lights only the two tiles at its ends.",
      "Every few rounds the computer checks the code. If errors form a line from one edge to the other, you lose a heart.",
    ],
    tip: "Tip: tick “Show errors” to see the hidden errors while you learn.",
    keys: "Keys: X / Z switch the fix type · P pauses · U undoes · Enter continues",
    ok: "Let's go",
  },

  board: {
    label: (d: number, n: number) => `Code with ${n} qubits (size ${d})`,
    edgeX: "Blue errors must not connect top ↔ bottom",
    edgeZ: "Pink errors must not connect left ↔ right",
  },

  hud: {
    wave: (w: number, total: number) => `Wave ${w} of ${total}`,
    round: (c: number, total: number) => `Check ${c} of ${total}`,
    hearts: "hearts",
    score: "score",
    noise: "chance of an error",
    lights: "lit tiles",
    streak: "clean streak",
    untilCheck: "Rounds until the computer checks",
    fixBit: "Fix blue (X)",
    fixPhase: "Fix pink (Z)",
    pause: "Pause",
    resume: "Resume",
    undo: "Undo",
    changeSize: "Change code size",
    changeSizeCost: (pts: number) => (pts > 0 ? ` (−${pts} points)` : ""),
    assist: "Computer helps every round (half points)",
    reveal: "Show errors (practice, no points)",
    speed: "Speed",
    speeds: { relaxed: "Slow", normal: "Normal", fast: "Fast" },
  },

  chooser: {
    noise: (p: string, two: boolean) => `This wave, each qubit gets an error with a ${p} chance${two ? " — blue AND pink errors" : ""}.`,
    phaseArrive: "New: pink errors! Pink tiles light up for them. Press Z to fix pink, X to fix blue.",
    pick: "Pick the size of your code. Bigger codes have more qubits to watch, but need longer error lines to break.",
    riskHead: "Chance to lose a heart at each check if you do nothing:",
    qubits: (n: number) => `${n} qubits`,
    srcQiskit: (shots: number) => `measured with Qiskit Aer (${shots.toLocaleString("en")} runs)`,
    srcLive: "estimated live in your browser",
    best: "safest",
    unprotected: (p: string) => `A single qubit with no code would fail ${p} of the time.`,
    noCodeHelps: "If you wait until the check, no code beats a single unprotected qubit here.",
    worse: "If nobody fixes anything until the check, a BIGGER code is now WORSE. This turning point is called the threshold. Fixing lights every round keeps you safe: that is why real quantum computers check for errors again and again.",
  },

  verdict: {
    working: (n: number) => `Checking… the computer grows search areas from the ${n} light${n === 1 ? "" : "s"} you left.`,
    nothingLeft: "Checking… no lights left, nothing to fix.",
    lost: "A line of errors crossed the code. Heart lost!",
    lostWhy: "The red line shows the errors (yours and the computer's fixes together) that connected the two edges.",
    perfect: "Perfect! You cleared every light yourself.",
    safe: "Safe! The data is intact.",
    points: (p: number) => `+${p} points.`,
    alone: (failed: boolean) => (failed ? "Without you, the computer alone would have lost this one." : "The computer alone would also have survived."),
    showErrors: "Red = the errors that were hidden. Green ring = the computer's fix.",
    continue: "Continue",
    step: "Step",
    back: "Back",
    forward: "Next",
    replay: "Replay",
  },

  vs: {
    head: "You vs the computer",
    yours: "your lost hearts",
    alone: "computer alone, same errors",
    cleared: "checks you cleaned yourself",
    correct: "correct",
    explain: "“Computer alone” replays the exact same errors without your clicks. Fewer losses than the computer means you decoded better than the algorithm.",
    assisted: (n: number) => ` ${n} check(s) were played with computer help.`,
  },

  summary: {
    won: "You protected the data through all 8 waves!",
    lost: "The data is lost",
    score: "score",
    best: "best score",
    waves: "waves reached",
    checks: "checks",
    again: "Play again",
  },
} as const;
