// Extra player text for levels, streaks and the step-through (kept apart from text.ts). Plain English, short sentences.
import type { Level } from "../../defense/game";

export const T2 = {
  level: {
    head: "Level",
    names: { easy: "Easy", normal: "Normal", expert: "Expert" } as Record<Level, string>,
    desc: {
      easy: "Blue errors only. Fewer errors. Slow clock.",
      normal: "Blue errors, and pink from wave 4.",
      expert: "Pink errors from wave 2. More errors. Fast clock.",
    } as Record<Level, string>,
    hudTag: (l: string) => `${l} level`,
    srcLiveLevel: "estimated live (this level is not in the Qiskit table)",
  },
  streak: {
    hud: "clean streak",
    verdict: (n: number, pct: number) => `Clean streak: ${n} in a row! +${pct} % points.`,
    first: "Clean streak started. Clear every light again for bonus points.",
    broken: (n: number) => `Streak of ${n} ended.`,
  },
  step: {
    of: (k: number, n: number) => `Step ${k} of ${n}`,
    pause: "Pause",
    play: "Play",
    keys: "Keys: ← back · → next",
  },
};
