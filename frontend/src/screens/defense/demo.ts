// Dev/demo only: `?demoSummary=1` plays a whole game with the REAL engine and a fixed seed, using a simple bot "player" that cleans the lights
// every second round with the Union-Find decoder. Nothing is hardcoded: every number in the end chart comes from this simulation.
// `?level=easy|normal|expert` and `?seed=N` are optional.
import { unionFind } from "../../defense/code";
import { activeTypes, flip, newGame, resolveCheckpoint, startWave, tick, TICKS_PER_CHECKPOINT, type DefenseState, type Level } from "../../defense/game";

export function demoGame(): DefenseState {
  const q = new URLSearchParams(window.location.search);
  const lv = q.get("level");
  const level: Level = lv === "easy" || lv === "expert" ? lv : "normal";
  let s = newGame(Number(q.get("seed")) || 20261129, level);
  for (let guard = 0; guard < 400 && s.phase !== "over" && s.phase !== "won"; guard++) {
    if (s.phase === "setup") s = startWave(s, s.wave < 3 ? 3 : s.wave < 6 ? 5 : 7);
    for (let k = 0; k < TICKS_PER_CHECKPOINT; k++) {
      s = tick(s).state;
      if (s.phase === "running" && k % 2 === 1) {
        for (const t of activeTypes(s.wave, s.level)) {
          const { correction } = unionFind(s.lat.graph[t], syndromeOf(s, t));
          correction.forEach((v, qb) => { if (v) s = flip(s, qb, t); });
        }
      }
    }
    if (s.phase === "checkpoint") s = resolveCheckpoint(s, false).state;
  }
  return s;
}
import { syndrome, type Pauli } from "../../defense/code";
const syndromeOf = (s: DefenseState, t: Pauli) => syndrome(s.lat, t, s.frame[t]);
