// "You vs the algorithm": the player's failure rate per wave, drawn over the Qiskit Aer Union-Find curves. Hand-drawn SVG, log y-axis.
import { wilson, type DefenseState, type WaveStats } from "../../defense/game";
import type { QiskitData } from "./Panels";

export const TC = {
  title: "You vs the algorithm",
  axisX: "Chance of an error (per qubit, per check)",
  axisY: "Chance to lose a heart (log scale)",
  curve: (d: number) => `Size ${d}, if nobody fixes anything until the check (Qiskit Aer)`,
  you: "You (each dot = one wave)",
  alone: "Computer fixing every round, same errors",
  note: "Each wave has only a few checks, so these numbers are rough. Bars show the 95 % range where a heart was lost. A dot on the bottom line means no heart was lost in that wave.",
  pinkNote: "Waves with pink errors are harder than the curves, which show blue errors only.",
  table: "Show the numbers",
  empty: "Play a few checks to see your dots here.",
  fewer: (a: number, b: number) => `You lost fewer hearts than the computer would have (${a} against ${b}).`,
  more: (a: number, b: number) => `You lost more hearts than the computer would have (${a} against ${b}). Next time, trust small fixes.`,
  same: (a: number) => `You and the computer lost the same number of hearts (${a}).`,
  wave: "Wave", size: "Size", noise: "Noise", checks: "Checks", lost: "You lost", aloneLost: "Computer lost", range: "95 % range",
};

export const takeaway = (w: WaveStats[]) => {
  const a = w.reduce((x, y) => x + y.failures, 0), b = w.reduce((x, y) => x + y.aloneFailures, 0);
  return a < b ? TC.fewer(a, b) : a > b ? TC.more(a, b) : TC.same(a);
};

const W = 640, H = 380, L = 64, R = 16, TOP = 14, B = 52;
const DCOL: Record<number, string> = { 3: "var(--cyan-deep)", 5: "var(--violet-deep)", 7: "var(--orange-ink)" };

export function ThresholdChart({ s, qk }: { s: DefenseState; qk: QiskitData | null }) {
  const waves = s.byWave;
  const pts = qk?.points ?? [];
  const yMin = 1e-4, yMax = 1;
  const lyMin = Math.log10(yMin), lyMax = Math.log10(yMax);
  const xMax = 0.22;
  const X = (p: number) => L + (p / xMax) * (W - L - R);
  const Y = (r: number) => TOP + ((lyMax - Math.log10(Math.max(r, yMin))) / (lyMax - lyMin)) * (H - TOP - B);
  const decades: number[] = [];
  for (let e = Math.ceil(lyMin); e <= lyMax; e++) decades.push(e);
  const xt = [0, 0.05, 0.1, 0.15, 0.2];
  const rows = waves.map((w) => {
    const you = wilson(w.failures, w.checkpoints), al = wilson(w.aloneFailures, w.checkpoints);
    return { w, you, al, yr: w.failures / w.checkpoints, ar: w.aloneFailures / w.checkpoints };
  });
  const label = `${TC.title}. ${takeaway(waves)} ${rows.map((r) => `Wave ${r.w.wave + 1}: ${r.w.failures} of ${r.w.checkpoints} lost.`).join(" ")}`;
  if (!waves.length) return <p className="muted small">{TC.empty}</p>;
  return (
    <section className="def-tc" aria-label={TC.title}>
      <h4>{TC.title}</h4>
      <p className="def-tc-take">{takeaway(waves)}</p>
      <div className="def-tc-scroll"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="def-tc-svg">
        {decades.map((e) => (
          <g key={e}>
            <line x1={L} x2={W - R} y1={Y(10 ** e)} y2={Y(10 ** e)} className="def-tc-grid" />
            <text x={L - 8} y={Y(10 ** e) + 4} textAnchor="end" className="def-tc-tick">{e === 0 ? "100 %" : e === -1 ? "10 %" : e === -2 ? "1 %" : e === -3 ? "0.1 %" : "0.01 %"}</text>
          </g>
        ))}
        {xt.map((p) => (
          <g key={p}>
            <line x1={X(p)} x2={X(p)} y1={TOP} y2={H - B} className="def-tc-grid v" />
            <text x={X(p)} y={H - B + 18} textAnchor="middle" className="def-tc-tick">{Math.round(p * 100)} %</text>
          </g>
        ))}
        <text x={(L + W - R) / 2} y={H - 8} textAnchor="middle" className="def-tc-axis">{TC.axisX}</text>
        <text transform={`translate(14 ${(TOP + H - B) / 2}) rotate(-90)`} textAnchor="middle" className="def-tc-axis">{TC.axisY}</text>
        {[3, 5, 7].map((d) => {
          const line = pts.filter((q) => q.d === d).sort((a, b) => a.p - b.p);
          if (!line.length) return null;
          return <polyline key={d} points={line.map((q) => `${X(q.p)},${Y(q.rate)}`).join(" ")} fill="none" stroke={DCOL[d]} strokeWidth={2} opacity={0.85} />;
        })}
        {rows.map(({ w, you, al, yr, ar }) => (
          <g key={w.wave}>
            {/* 95 % bars only where something was lost: with 0 losses in ~3 checks the bar would span most of the chart and hide the curves */}
            {w.aloneFailures > 0 && <line x1={X(w.p) + 5} x2={X(w.p) + 5} y1={Y(al.lo)} y2={Y(al.hi)} className="def-tc-bar alone" />}
            <rect x={X(w.p) + 1} y={Y(ar) - 4} width={8} height={8} className="def-tc-alone" />
            {w.failures > 0 && <line x1={X(w.p) - 5} x2={X(w.p) - 5} y1={Y(you.lo)} y2={Y(you.hi)} className="def-tc-bar" />}
            <circle cx={X(w.p) - 5} cy={Y(yr)} r={5.5} className={`def-tc-you ${yr === 0 ? "zero" : ""}`} />
            <text x={X(w.p) - 5} y={(w.failures > 0 ? Y(you.hi) : Y(yr)) - 10} textAnchor="middle" className="def-tc-n">{w.wave + 1}</text>
          </g>
        ))}
      </svg></div>
      <ul className="def-tc-legend">
        {[3, 5, 7].map((d) => <li key={d}><i className="line" style={{ background: DCOL[d] }} />{TC.curve(d)}</li>)}
        <li><i className="dot you" />{TC.you}</li>
        <li><i className="dot alone" />{TC.alone}</li>
      </ul>
      <p className="muted small">{TC.note}{rows.some((r) => r.w.twoTypes) ? ` ${TC.pinkNote}` : ""}</p>
      <details>
        <summary>{TC.table}</summary>
        <div className="def-tc-scroll">
          <table className="def-tc-table">
            <thead><tr>{[TC.wave, TC.size, TC.noise, TC.checks, TC.lost, TC.aloneLost, TC.range].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{rows.map(({ w, you }) => (
              <tr key={w.wave}><td>{w.wave + 1}</td><td>{w.d}</td><td>{(100 * w.p).toFixed(1)} %</td><td>{w.checkpoints}</td><td>{w.failures}</td><td>{w.aloneFailures}</td><td>{(100 * you.lo).toFixed(0)}–{(100 * you.hi).toFixed(0)} %</td></tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
