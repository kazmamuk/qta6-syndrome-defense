// Board layers for the campaign mechanics (sentinels, clear view, hot / leaked qubits, cosmic rays, decoder hint, shield) and the matching
// status chips. Every marker uses a shape as well as a colour (colour-blind safe). The "!" marks of lit tiles are drawn above all of this by
// Board, and the text labels pick the side of the qubit (above / below) whose two neighbouring tiles are not lit.
import { MAX_SENTINELS } from "../../defense/campaign";
import { patch, type DefenseState } from "../../defense/game";
import { BOARD, pos, type Geo } from "./geometry";

export const MECH_TEXT = {
  hit: "hit!",
  leak: "leak",
  repaired: "repaired",
  impactIn: (n: number) => `impact in ${n}`,
  rounds: (n: number) => `${n} round${n === 1 ? "" : "s"}`,
  strip: "Active effects",
} as const;

export interface MechChip { id: string; icon: string; text: string; tone: "good" | "warn" | "bad" | "info" }

/** the active effects only (empty when nothing is going on) */
export function mechStatus(s: DefenseState): MechChip[] {
  const m = s.mech, out: MechChip[] = [];
  if (s.phase !== "running" && s.phase !== "checkpoint") return out;
  if (s.mission.readout > 0 && m.clear > 0) out.push({ id: "clear", icon: "✓", text: `Clear view · ${MECH_TEXT.rounds(m.clear)}`, tone: "good" });
  if (m.shield > 0) out.push({ id: "shield", icon: "◇", text: `Shield · ${MECH_TEXT.rounds(m.shield)}`, tone: "info" });
  if (m.cosmic) out.push({ id: "cosmic", icon: "☄", text: `Cosmic ray in ${m.cosmic.in}`, tone: "warn" });
  if (m.burst.length) out.push({ id: "burst", icon: "☄", text: "Cosmic ray hit!", tone: "bad" });
  if (m.leaked.length) out.push({ id: "leak", icon: "⚠", text: "Leaked qubit", tone: "warn" });
  if (m.scanned >= 0) out.push({ id: "hot", icon: "⚙", text: "Hot qubit repaired", tone: "good" });
  else if (m.scanned === -2) out.push({ id: "hot", icon: "⚙", text: "Scan: no hot qubit", tone: "info" });
  if (m.sentinels.length) out.push({ id: "sentinels", icon: "◉", text: `Sentinels ${m.sentinels.length}/${MAX_SENTINELS}`, tone: "info" });
  return out;
}

export function MechChips({ s, className = "", hidden = false }: { s: DefenseState; className?: string; /** a visual duplicate of the HUD row */ hidden?: boolean }) {
  const chips = mechStatus(s);
  if (!chips.length) return null;
  return (
    <ul className={`def-mech-chips ${className}`} aria-label={hidden ? undefined : MECH_TEXT.strip} aria-hidden={hidden || undefined}>
      {chips.map((c) => <li key={c.id} className={`def-mech-chip ${c.tone}`}><span className="def-mech-chip-ico" aria-hidden="true">{c.icon}</span><span>{c.text}</span></li>)}
    </ul>
  );
}

interface LayerProps {
  s: DefenseState;
  g: Geo;
  /** the checkpoint animation is running: hide the round-by-round effects */
  anim: boolean;
  /** "a,b" keys of the lit tiles (labels avoid them) */
  litAt: Set<string>;
  /** no pulsing / flashing */
  still?: boolean;
}

/** label font size on phones (CSS); used to reserve room for labels */
const LABEL_FS = 20;
const textW = (t: string) => t.length * LABEL_FS * 0.6;
const qpos = (g: Geo, d: number, q: number) => pos(g, q % d, Math.floor(q / d));

/** bounding box of the qubits of a cosmic patch, with a margin */
function patchBox(g: Geo, d: number, qs: number[]) {
  const is = qs.map((q) => q % d), js = qs.map((q) => Math.floor(q / d)), m = Math.min(0.26 * g.U, 24);
  const a = pos(g, Math.min(...is), Math.min(...js)), b = pos(g, Math.max(...is), Math.max(...js));
  return { x: a.x - m, y: a.y - m, w: b.x - a.x + 2 * m, h: b.y - a.y + 2 * m };
}

const rays = (cx: number, cy: number, r0: number, r1: number, n: number, off = 0) =>
  Array.from({ length: n }, (_, k) => { const a = off + (2 * Math.PI * k) / n; return `M${(cx + r0 * Math.cos(a)).toFixed(1)},${(cy + r0 * Math.sin(a)).toFixed(1)} L${(cx + r1 * Math.cos(a)).toFixed(1)},${(cy + r1 * Math.sin(a)).toFixed(1)}`; }).join(" ");

/** Drawn above the tiles, below the "!" marks and the qubits: areas and rings. */
export function MechUnder({ s, g, anim, still }: LayerProps) {
  const m = s.mech, d = s.d, r = g.rDot;
  const cosmic = m.cosmic ? patchBox(g, d, patch(d, m.cosmic.center)) : null;
  const burst = !anim && m.burst.length ? patchBox(g, d, m.burst) : null;
  const clear = s.mission.readout > 0 && m.clear > 0;
  const hint = !anim ? m.hint : null;
  const pinged = new Set(anim ? [] : m.pings.map((p) => p.q));
  return (
    <g className={`def-mech-under ${still ? "def-mech-still" : ""}`} aria-hidden="true">
      <defs>
        <pattern id="def-mech-hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="12" height="12" className="def-mech-hatch-bg" /><line x1="0" y1="0" x2="0" y2="12" className="def-mech-hatch-line" />
        </pattern>
      </defs>
      {clear && <rect className="def-mech-clear" x={3} y={3} width={BOARD - 6} height={BOARD - 6} rx={16} />}
      {cosmic && <rect key={`c${m.cosmic!.center}`} className="def-mech-cosmic" x={cosmic.x} y={cosmic.y} width={cosmic.w} height={cosmic.h} rx={10} />}
      {burst && <rect key={`b${s.draws}`} className="def-mech-burst-area" x={burst.x} y={burst.y} width={burst.w} height={burst.h} rx={10} />}
      {!anim && m.burst.map((q) => { const c = qpos(g, d, q); return <path key={`br${q}-${s.draws}`} className="def-mech-burst" d={rays(c.x, c.y, r + 3, r + 12, 8, Math.PI / 8)} />; })}
      {m.scanned >= 0 && (() => { const c = qpos(g, d, m.scanned); return <circle className="def-mech-fixed" cx={c.x} cy={c.y} r={r + 3} />; })()}
      {m.sentinels.map((q) => {
        const c = qpos(g, d, q), ping = pinged.has(q), R = r + 6;
        return (
          <g key={`s${q}`} className={`def-mech-sentinel ${ping ? "ping" : ""}`}>
            <circle cx={c.x} cy={c.y} r={R} />
            <path d={rays(c.x, c.y, R, R + 5, 4)} />
            {ping && <path key={`p${s.draws}`} className="def-mech-ping" d={rays(c.x, c.y, R + 4, R + 11, 8, Math.PI / 4 / 2)} />}
          </g>
        );
      })}
      {hint && Array.from({ length: s.lat.n }, (_, q) => {
        if (!hint.X[q] && !hint.Z[q]) return null;
        const c = qpos(g, d, q);
        return (
          <g key={`h${q}`}>
            {hint.X[q] === 1 && <circle className="def-mech-hint hx" cx={c.x} cy={c.y} r={r + 9} />}
            {hint.Z[q] === 1 && <circle className="def-mech-hint hz" cx={c.x} cy={c.y} r={r + 14} />}
          </g>
        );
      })}
    </g>
  );
}

/** Drawn above the qubits: badges and short labels. */
export function MechOver({ s, g, anim, litAt }: LayerProps) {
  const m = s.mech, d = s.d, r = g.rDot;
  // labels per qubit, in order of preference for the "above" slot
  const labels = new Map<number, { text: string; cls: string; prefer: "above" | "below" }[]>();
  const add = (q: number, text: string, cls: string, prefer: "above" | "below") => labels.set(q, [...(labels.get(q) ?? []), { text, cls, prefer }]);
  if (!anim) for (const q of new Set(m.pings.map((p) => p.q))) add(q, MECH_TEXT.hit, "hit", "above");
  for (const q of m.leaked) add(q, MECH_TEXT.leak, "leak", "below");
  if (m.scanned >= 0 && !m.leaked.includes(m.scanned)) add(m.scanned, MECH_TEXT.repaired, "fixed", "below");
  const free = (i: number, j: number, side: "above" | "below") => {
    const b = side === "above" ? j - 1 : j;
    return !litAt.has(`${i - 1},${b}`) && !litAt.has(`${i},${b}`);
  };
  // place the qubit labels, remembering their boxes (sized for the larger, phone font) so the cosmic label can avoid them
  type Box = { x0: number; x1: number; y0: number; y1: number };
  const boxes: Box[] = [];
  const placed: { key: string; text: string; cls: string; x: number; y: number; side: "above" | "below" }[] = [];
  for (const [q, list] of labels) {
    const i = q % d, j = Math.floor(q / d), c = pos(g, i, j);
    const used = new Set<string>();
    list.slice(0, 2).forEach((l, k) => {
      const other = l.prefer === "above" ? "below" : "above";
      const side: "above" | "below" = !used.has(l.prefer) && free(i, j, l.prefer) ? l.prefer : !used.has(other) && free(i, j, other) ? other : !used.has(l.prefer) ? l.prefer : other;
      used.add(side);
      const y = side === "above" ? c.y - r - 7 : c.y + r + 7, w = textW(l.text) / 2;
      placed.push({ key: `${q}-${k}`, text: l.text, cls: l.cls, x: c.x, y, side });
      boxes.push(side === "above" ? { x0: c.x - w, x1: c.x + w, y0: y - LABEL_FS, y1: y } : { x0: c.x - w, x1: c.x + w, y0: y, y1: y + LABEL_FS });
    });
  }
  const cosmic = m.cosmic ? patchBox(g, d, patch(d, m.cosmic.center)) : null;
  // "impact in N" sits just above the warning area, right of the badge (or left of it); dropped if it would hit another label or leave the board
  let impact: { x: number; anchor: "start" | "end" } | null = null;
  if (cosmic && m.cosmic) {
    const w = textW(MECH_TEXT.impactIn(m.cosmic.in)), y1 = cosmic.y - 5, y0 = y1 - LABEL_FS;
    const hits = (b: Box) => boxes.some((o) => b.x0 < o.x1 && o.x0 < b.x1 && b.y0 < o.y1 && o.y0 < b.y1);
    const right = { x0: cosmic.x + 18, x1: cosmic.x + 18 + w, y0, y1 }, left = { x0: cosmic.x - 18 - w, x1: cosmic.x - 18, y0, y1 };
    if (right.x1 < BOARD - 8 && !hits(right)) impact = { x: right.x0, anchor: "start" };
    else if (left.x0 > 8 && !hits(left)) impact = { x: left.x1, anchor: "end" };
  }
  const clear = s.mission.readout > 0 && m.clear > 0;
  return (
    <g className="def-mech-over" aria-hidden="true">
      {m.scanned >= 0 && (() => {
        const c = qpos(g, d, m.scanned), o = (r + 2) * Math.SQRT1_2, bx = c.x + o, by = c.y - o;
        return <g className="def-mech-fixed-badge"><circle cx={bx} cy={by} r={7.5} /><path d={`M${bx - 3.6},${by + 0.2} l2.6,2.8 l4.8,-5.6`} /></g>;
      })()}
      {placed.map((l) => <text key={l.key} className={`def-mech-label ${l.cls}`} x={l.x} y={l.y} textAnchor="middle" dominantBaseline={l.side === "above" ? "auto" : "hanging"}>{l.text}</text>)}
      {cosmic && m.cosmic && (
        <g className="def-mech-countdown">
          <circle cx={cosmic.x} cy={cosmic.y} r={15} />
          <text x={cosmic.x} y={cosmic.y} textAnchor="middle" dominantBaseline="central">{m.cosmic.in}</text>
          {impact && <text className="def-mech-label cosmic" x={impact.x} y={cosmic.y - 5} textAnchor={impact.anchor}>{MECH_TEXT.impactIn(m.cosmic.in)}</text>}
        </g>
      )}
      {clear && <g className="def-mech-clear-badge"><circle cx={BOARD - 24} cy={24} r={14} /><path d={`M${BOARD - 31},${24} l5,5.5 l9,-10`} /></g>}
      {m.shield > 0 && (
        <g className="def-mech-shield-badge">
          <path d={`M26,${BOARD - 44} l17,17 l-17,17 l-17,-17 Z`} />
          <text x={26} y={BOARD - 27} textAnchor="middle" dominantBaseline="central">{m.shield}</text>
        </g>
      )}
    </g>
  );
}
