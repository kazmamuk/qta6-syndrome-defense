// Small, exact statistics used by the live views. They only ever see counts that came from an executed simulation; nothing here invents data.
export interface Counts { [bitstring: string]: number }

/** 95 % Wilson score interval for k successes in n trials. */
export function wilson(k: number, n: number, z = 1.96): { p: number; lo: number; hi: number; half: number } {
  if (n <= 0) return { p: 0, lo: 0, hi: 1, half: 0.5 };
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), w = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  const lo = Math.max(0, (c - w) / d), hi = Math.min(1, (c + w) / d);
  return { p, lo, hi, half: (hi - lo) / 2 };
}

export const total = (c: Counts): number => Object.values(c).reduce((a, b) => a + b, 0);
export const addCounts = (a: Counts, b: Counts): Counts => { const o: Counts = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = (o[k] ?? 0) + v; return o; };

/** Expectation value of a Pauli-product observable from counts: the average of (-1)^(parity of the bitstring). */
export function parityExpectation(c: Counts): { value: number; stderr: number; half95: number; n: number } {
  const n = total(c);
  if (n === 0) return { value: 0, stderr: 1, half95: 1, n: 0 };
  let s = 0;
  for (const [bits, v] of Object.entries(c)) s += (bits.split("1").length % 2 === 0 ? -1 : 1) * v; // an even number of ones => +1
  const value = s / n, stderr = Math.sqrt(Math.max(0, 1 - value * value) / n);
  return { value, stderr, half95: 1.96 * stderr, n };
}

/** Sum the counts of every executed run of one measurement setting (the same basis), over all shot sizes. */
export function accumulate(runs: { counts?: Counts }[]): Counts { return runs.reduce<Counts>((a, r) => addCounts(a, r.counts ?? {}), {}); }

// ------------------------------------------------------------------------------------------------------------- Bloch sphere geometry
export interface Vec3 { x: number; y: number; z: number }
/** Orthographic projection of a Bloch-sphere point: rotate by `az` about Z, tilt the camera by `el`. Returns screen coordinates in sphere radii
 *  (x right, y up) and a depth (larger = farther from the viewer). */
export function project(p: Vec3, az: number, el: number): { x: number; y: number; depth: number } {
  const xr = p.x * Math.cos(az) - p.y * Math.sin(az), yr = p.x * Math.sin(az) + p.y * Math.cos(az);
  return { x: xr, y: p.z * Math.cos(el) + yr * Math.sin(el), depth: yr * Math.cos(el) - p.z * Math.sin(el) };
}
export const norm = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);
