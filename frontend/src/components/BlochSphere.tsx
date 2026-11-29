import { useEffect, useId, useRef, useState } from "react";
import { useOptionalSettings } from "../settings";
import { project, type Vec3 } from "../stats";

export interface BlochVector { x: number | null; y: number | null; z: number | null }
const R = 86, C = 110; // sphere radius and centre in the 220 x 220 drawing
const ARROW = "#E0489E", IDEAL = "#0092BB", AXIS = "#8F3FE0";

const ring = (f: (t: number) => Vec3, az: number, el: number, front: boolean): string => {
  let d = "", pen = false;
  for (let i = 0; i <= 72; i++) {
    const q = project(f((i / 72) * Math.PI * 2), az, el), ok = front ? q.depth <= 0.02 : q.depth > 0.02;
    if (ok) { d += `${pen ? "L" : "M"}${(C + R * q.x).toFixed(1)} ${(C - R * q.y).toFixed(1)} `; pen = true; } else pen = false;
  }
  return d;
};

/** An interactive, animated Bloch sphere. The arrow is the (estimated) Bloch vector (<X>, <Y>, <Z>): components that have not been measured yet are drawn as
 *  dashed axes with a question mark instead of being guessed; `ideal` is the noiseless state; `radius` the 95 % uncertainty of the tip in Bloch units.
 *  Drag (or use the arrow keys) to rotate; it turns slowly by itself unless motion is reduced. */
export function BlochSphere({ vec, ideal = null, radius = 0, label }: { vec: BlochVector; ideal?: Vec3 | null; radius?: number; label?: string }) {
  const gid = "blochBg" + useId().replace(/:/g, "");
  const reduced = useOptionalSettings()?.reducedMotion ?? false;
  const [az, setAz] = useState(0.7);
  const [shown, setShown] = useState<Vec3>({ x: vec.x ?? 0, y: vec.y ?? 0, z: vec.z ?? 0 });
  const target = useRef<Vec3>({ x: vec.x ?? 0, y: vec.y ?? 0, z: vec.z ?? 0 });
  const drag = useRef<{ x: number; az: number } | null>(null);
  target.current = { x: vec.x ?? 0, y: vec.y ?? 0, z: vec.z ?? 0 };
  useEffect(() => {
    if (reduced) { setShown(target.current); return; }
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!drag.current) setAz((a) => a + 0.25 * dt);
      setShown((s) => { const t = target.current, k = 1 - Math.exp(-6 * dt); return Math.hypot(t.x - s.x, t.y - s.y, t.z - s.z) < 1e-4 ? t : { x: s.x + (t.x - s.x) * k, y: s.y + (t.y - s.y) * k, z: s.z + (t.z - s.z) * k }; });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);
  useEffect(() => { if (reduced) setShown(target.current); }, [reduced, vec.x, vec.y, vec.z]);
  const el = 0.42;
  const P = (v: Vec3) => { const q = project(v, az, el); return { x: C + R * q.x, y: C - R * q.y, depth: q.depth }; };
  const tip = P(shown), o = P({ x: 0, y: 0, z: 0 });
  const axes: { k: "x" | "y" | "z"; plus: string; minus: string }[] = [{ k: "x", plus: "|+⟩", minus: "|−⟩" }, { k: "y", plus: "|+i⟩", minus: "|−i⟩" }, { k: "z", plus: "|0⟩", minus: "|1⟩" }];
  const unit = (k: "x" | "y" | "z", s: number): Vec3 => ({ x: k === "x" ? s : 0, y: k === "y" ? s : 0, z: k === "z" ? s : 0 });
  const fmt = (v: number | null) => (v === null ? "unknown" : v.toFixed(2));
  const desc = `Bloch sphere. Vector: x ${fmt(vec.x)}, y ${fmt(vec.y)}, z ${fmt(vec.z)}${ideal ? `. Noiseless state: x ${ideal.x}, y ${ideal.y}, z ${ideal.z}` : ""}. Drag or use the arrow keys to rotate.`;
  const onKey = (e: React.KeyboardEvent) => { if (e.key === "ArrowLeft") { setAz((a) => a - 0.2); e.preventDefault(); } else if (e.key === "ArrowRight") { setAz((a) => a + 0.2); e.preventDefault(); } };
  return (
    <figure className="bloch">
      <svg viewBox="0 0 220 220" role="img" aria-label={desc} tabIndex={0} onKeyDown={onKey} style={{ touchAction: "none", cursor: "grab" }}
        onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, az }; }}
        onPointerMove={(e) => { if (drag.current) setAz(drag.current.az + (e.clientX - drag.current.x) * 0.012); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <defs><radialGradient id={gid} cx=".38" cy=".32" r=".9"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#E8F7FF" /><stop offset="1" stopColor="#E3D6FF" /></radialGradient></defs>
        <circle cx={C} cy={C} r={R} fill={`url(#${gid})`} stroke="#9F86E8" strokeWidth="1.5" />
        <path d={ring((t) => ({ x: Math.cos(t), y: Math.sin(t), z: 0 }), az, el, true)} fill="none" stroke="#9F86E8" strokeWidth="1" strokeDasharray="3 4" opacity=".7" />
        <path d={ring((t) => ({ x: Math.cos(t), y: 0, z: Math.sin(t) }), az, el, true)} fill="none" stroke="#C9BCF2" strokeWidth="1" strokeDasharray="3 4" />
        <path d={ring((t) => ({ x: 0, y: Math.cos(t), z: Math.sin(t) }), az, el, true)} fill="none" stroke="#C9BCF2" strokeWidth="1" strokeDasharray="3 4" />
        <path d={ring((t) => ({ x: Math.cos(t), y: Math.sin(t), z: 0 }), az, el, false)} fill="none" stroke="#8F3FE0" strokeWidth="1.4" />
        <path d={ring((t) => ({ x: Math.cos(t), y: 0, z: Math.sin(t) }), az, el, false)} fill="none" stroke="#C9BCF2" strokeWidth="1" />
        <path d={ring((t) => ({ x: 0, y: Math.cos(t), z: Math.sin(t) }), az, el, false)} fill="none" stroke="#C9BCF2" strokeWidth="1" />
        {axes.map(({ k, plus, minus }) => {
          const a = P(unit(k, 1)), b = P(unit(k, -1)), known = vec[k] !== null;
          return (
            <g key={k}>
              <line x1={b.x} y1={b.y} x2={a.x} y2={a.y} stroke={AXIS} strokeWidth="1.2" strokeDasharray={known ? undefined : "4 4"} opacity={known ? 0.85 : 0.5} />
              <text x={a.x + (a.x >= C ? 5 : -5)} y={a.y + (k === "z" ? -4 : 4)} textAnchor={a.x >= C ? "start" : "end"} fontSize="10" fill="#1B1446" fontFamily="JetBrains Mono, monospace">{plus}{known ? "" : " ?"}</text>
              <text x={b.x + (b.x >= C ? 5 : -5)} y={b.y + (k === "z" ? 11 : 4)} textAnchor={b.x >= C ? "start" : "end"} fontSize="10" fill="#54498F" fontFamily="JetBrains Mono, monospace">{minus}</text>
            </g>
          );
        })}
        {ideal && (() => { const t = P(ideal); return <g><line x1={o.x} y1={o.y} x2={t.x} y2={t.y} stroke={IDEAL} strokeWidth="2.5" strokeDasharray="5 4" /><circle cx={t.x} cy={t.y} r="4" fill="#fff" stroke={IDEAL} strokeWidth="2" /></g>; })()}
        {radius > 0 && <circle cx={tip.x} cy={tip.y} r={Math.max(3, radius * R)} fill="#FF71CE" fillOpacity=".25" stroke={ARROW} strokeOpacity=".6" strokeDasharray="3 3" />}
        <line x1={o.x} y1={o.y} x2={tip.x} y2={tip.y} stroke={ARROW} strokeWidth="4" strokeLinecap="round" />
        <circle cx={tip.x} cy={tip.y} r="6" fill={ARROW} stroke="#fff" strokeWidth="2" />
        <circle cx={o.x} cy={o.y} r="2.5" fill="#1B1446" />
      </svg>
      <figcaption>{label ?? "Bloch vector"}: <span className="mono">x {fmt(vec.x)} · y {fmt(vec.y)} · z {fmt(vec.z)}</span><br /><span className="muted small">length {vec.x !== null && vec.y !== null && vec.z !== null ? Math.hypot(vec.x, vec.y, vec.z).toFixed(2) : "needs all three"} (1 = pure state, shorter = noisier)</span></figcaption>
    </figure>
  );
}
