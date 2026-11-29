import { useEffect, useRef, useState } from "react";
import type { Counts } from "../stats";
import { total } from "../stats";

/** A histogram that GROWS as results arrive: the bars are the accumulated counts of every executed run so far, they animate to their new height (transform only), the
 *  bars that just changed flash, and the statistics below narrow with the data. `ideal` marks where the noiseless probability would put the bar. */
export function LiveHistogram({ counts, order, ideal, caption, note }: { counts: Counts; order?: string[]; ideal?: Record<string, number>; caption: string; note?: string }) {
  const keys = order ?? [...new Set([...Object.keys(counts)])].sort();
  const n = total(counts), max = Math.max(1, ...keys.map((k) => counts[k] ?? 0));
  const prev = useRef<Counts>({});
  const [flash, setFlash] = useState<string[]>([]);
  useEffect(() => {
    const changed = keys.filter((k) => (counts[k] ?? 0) !== (prev.current[k] ?? 0));
    prev.current = { ...counts };
    if (!changed.length) return;
    setFlash(changed);
    const id = setTimeout(() => setFlash([]), 700);
    return () => clearTimeout(id);
  }, [counts]); // eslint-disable-line react-hooks/exhaustive-deps
  const W = 360, H = 160, bw = Math.min(64, (W - 40) / Math.max(1, keys.length) - 10);
  return (
    <svg className="livehist" viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: 520 }} role="img"
      aria-label={`${caption}: ${keys.map((k) => `${k}: ${counts[k] ?? 0}`).join(", ")} (${n} shots in total)`}>
      <line x1="24" x2={W - 8} y1={H - 30} y2={H - 30} stroke="#C9BCF2" />
      {keys.map((k, i) => {
        const x = 30 + i * ((W - 50) / Math.max(1, keys.length)), v = counts[k] ?? 0, h = (v / max) * (H - 70);
        const idealH = ideal && n > 0 ? ((ideal[k] ?? 0) * n / max) * (H - 70) : null;
        return (
          <g key={k}>
            <g style={{ transform: `translateY(${H - 30 - h}px)` }}><rect className={`lhbar ${flash.includes(k) ? "hit" : ""}`} x={x} y="0" width={bw} height={Math.max(0, h)} rx="4" fill="url(#lhgrad)" /></g>
            {idealH !== null && <line x1={x - 3} x2={x + bw + 3} y1={H - 30 - Math.min(H - 70, idealH)} y2={H - 30 - Math.min(H - 70, idealH)} stroke="#0092BB" strokeWidth="2" strokeDasharray="4 3" />}
            <text x={x + bw / 2} y={H - 14} textAnchor="middle" fontSize="12" fill="#1B1446" fontFamily="JetBrains Mono, monospace">{k}</text>
            <text x={x + bw / 2} y={H - 34 - h} textAnchor="middle" fontSize="11" fill="#1B1446" fontFamily="JetBrains Mono, monospace">{v}</text>
          </g>
        );
      })}
      <defs><linearGradient id="lhgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FF71CE" /><stop offset="1" stopColor="#B967FF" /></linearGradient></defs>
      <text x={4} y={12} fontSize="10" fill="#54498F">{note ?? `${n} shots · dashed line = noiseless expectation`}</text>
    </svg>
  );
}
