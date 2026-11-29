// Original illustrated posters for the opening sequence: four historical physicists. Everything below is hand-written SVG (paths, gradients, text);
// no photograph, no traced outline and no game artwork is embedded. The faces were drawn by looking at public-domain / Creative-Commons reference
// photographs for their distinguishing features only (hair, brows, glasses, beard, collar); provenance and licences: docs/portrait_provenance.md.
// The scientific elements of each backdrop are meant to be correct: Bohr radii grow as n^2 and E_n = -13.6 eV / n^2 (Balmer lines at their real
// wavelengths); Feynman diagrams follow the usual QED conventions (fermion arrows, wavy photons, reversed arrows for antiparticles) next to a
// real circuit (H, CNOT, measurement); the CHSH picture uses the optimal angles and the bounds 2 and 2*sqrt(2); the Shor [[9,1,3]] code shows
// its three blocks, the Z-Z parity checks inside a block and the X^6 checks between blocks.
import { useId } from "react";
import { InlineMath } from "../math";

export type PhysicistId = "bohr" | "feynman" | "bell" | "shor";
export interface Physicist { id: PhysicistId; name: string; subtitle: string; years: string; accent: string; alt: string }
export const PHYSICISTS: readonly Physicist[] = [
  { id: "bohr", name: "NIELS BOHR", subtitle: "The Quantum Revolution", years: "1885 – 1962", accent: "#01CDFE", alt: "Stylized portrait of Niels Bohr in front of a Bohr atom and its energy levels" },
  { id: "feynman", name: "RICHARD FEYNMAN", subtitle: "Simulating the Impossible", years: "1918 – 1988", accent: "#FF71CE", alt: "Stylized portrait of Richard Feynman in front of Feynman diagrams and a quantum circuit" },
  { id: "bell", name: "JOHN STEWART BELL", subtitle: "Beyond Classical Reality", years: "1928 – 1990", accent: "#01CDFE", alt: "Stylized portrait of John Stewart Bell in front of an entangled pair and the CHSH bound" },
  { id: "shor", name: "PETER SHOR", subtitle: "Protecting Quantum Information", years: "born 1959", accent: "#FF71CE", alt: "Stylized portrait of Peter Shor in front of the nine-qubit error-correcting code" },
] as const;

// Vice City Classic: cyan #01CDFE, purple #B967FF, pink #FF71CE (plus a warm gold for the nucleus and the muons); NAVY is the deep violet used for chips on the vivid backdrops
const INK = "#1B1446", PINK = "#FF71CE", CYAN = "#01CDFE", PURPLE = "#B967FF", ORANGE = "#FFC857", NAVY = "#2A1070";
const SKIN = "#EFA97F", SKIN_DK = "#D98A6C", SKIN_SH = "#8E4A7E";
const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const mono = { fontFamily: "JetBrains Mono, monospace" } as const;
const display = { fontFamily: "Rajdhani, Orbitron, sans-serif", fontWeight: 700 } as const;

/* --------------------------------------------------------------------------------------------- face helpers (viewBox 0 0 700 800) */
function Eye({ cx, cy, w = 26, h = 13, iris = "#3B2A20", look = 0, tilt = 0 }: { cx: number; cy: number; w?: number; h?: number; iris?: string; look?: number; tilt?: number }) {
  const up = `M ${cx - w} ${cy} C ${cx - w * 0.55} ${cy - h * 1.2} ${cx + w * 0.55} ${cy - h * 1.2} ${cx + w} ${cy}`;
  return (
    <g transform={`rotate(${tilt} ${cx} ${cy})`}>
      <path d={`${up} C ${cx + w * 0.55} ${cy + h * 0.9} ${cx - w * 0.55} ${cy + h * 0.9} ${cx - w} ${cy} Z`} fill="#FFF8F0" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      <circle cx={cx + look} cy={cy - 1} r={h * 0.82} fill={iris} /><circle cx={cx + look} cy={cy - 1} r={h * 0.4} fill={INK} /><circle cx={cx + look - 4} cy={cy - 5} r={3.2} fill="#fff" />
      <path d={up} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
    </g>
  );
}
function Brow({ x1, y1, x2, y2, t = 13, arch = 8, color = "#1D1426" }: { x1: number; y1: number; x2: number; y2: number; t?: number; arch?: number; color?: string }) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - arch;
  return <path d={`M ${x1} ${y1} Q ${mx} ${my - t * 0.4} ${x2} ${y2 - t * 0.2} L ${x2} ${y2 + t * 0.5} Q ${mx} ${my + t * 0.7} ${x1} ${y1 + t} Z`} fill={color} stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
}
function Ears({ y = 300, x1 = 224, x2 = 476, rx = 22, ry = 40 }: { y?: number; x1?: number; x2?: number; rx?: number; ry?: number }) {
  return <g fill={SKIN_DK} {...line} strokeWidth={5}><ellipse cx={x1} cy={y} rx={rx} ry={ry} /><ellipse cx={x2} cy={y} rx={rx} ry={ry} /><path d={`M ${x1 + 4} ${y - 14} C ${x1 - 8} ${y - 4} ${x1 - 8} ${y + 14} ${x1 + 4} ${y + 22}`} fill="none" strokeWidth={3} /></g>;
}
/** Cinematic shading shared by every head: a purple shadow on the right, a halftone hatch, a warm cheek light and a cyan rim light. */
function Shade({ id, head, rim = CYAN }: { id: string; head: string; rim?: string }) {
  return (
    <>
      <clipPath id={`${id}-clip`}><path d={head} /></clipPath>
      <g clipPath={`url(#${id}-clip)`}>
        <path d="M 372 100 C 452 130 492 200 488 260 C 492 330 470 400 430 440 C 410 470 380 490 340 500 C 376 450 392 380 388 290 C 386 220 384 150 372 100 Z" fill={SKIN_SH} opacity={0.42} />
        <path d="M 372 100 C 452 130 492 200 488 260 C 492 330 470 400 430 440 C 410 470 380 490 340 500 C 376 450 392 380 388 290 C 386 220 384 150 372 100 Z" fill={`url(#${id}-hatch)`} opacity={0.55} />
        <ellipse cx="282" cy="330" rx="46" ry="36" fill="#FFD9B4" opacity={0.28} />
      </g>
      <path d={head} fill="none" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      <path d="M 452 150 C 484 190 488 250 478 310 C 470 360 454 396 432 430" fill="none" stroke={rim} strokeWidth={6} strokeLinecap="round" opacity={0.85} />
    </>
  );
}
function Defs({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={`${id}-hatch`} width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><line x1="0" y1="0" x2="0" y2="11" stroke="#2B1055" strokeWidth="3.4" /></pattern>
      <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stopColor="#FFC49A" /><stop offset="0.55" stopColor={SKIN} /><stop offset="1" stopColor={SKIN_DK} /></linearGradient>
      <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={NAVY} stopOpacity="0" /><stop offset="1" stopColor={NAVY} stopOpacity="0.9" /></linearGradient>
    </defs>
  );
}
const Nose = ({ w = 22 }: { w?: number }) => (
  <g fill="none" stroke={INK} strokeLinecap="round">
    <path d={`M 350 254 C 346 292 340 316 ${338 - w / 4} 334`} strokeWidth={4} opacity={0.7} />
    <path d={`M ${350 - w} 338 C ${350 - w / 2} 350 ${350 + w / 2} 350 ${350 + w} 338`} strokeWidth={6} />
    <path d={`M 358 264 C 366 298 374 322 ${372 + w / 5} 334`} stroke={SKIN_SH} strokeWidth={9} opacity={0.55} />
  </g>
);

/* --------------------------------------------------------------------------------------------------------------------- portraits */
export function BohrPortrait() {
  const id = `bp${useId().replace(/:/g, "")}`;
  const head = "M 350 118 C 262 118 226 172 226 240 C 222 305 232 362 254 412 C 280 456 322 480 350 482 C 378 480 420 456 446 412 C 468 362 478 305 474 240 C 474 172 438 118 350 118 Z";
  return (
    <svg viewBox="0 0 700 800" role="img" aria-label="Illustrated portrait of Niels Bohr"><Defs id={id} />
      {/* shoulders: dark suit, stiff white collar, patterned tie */}
      <path d="M 24 800 C 44 650 150 596 262 562 L 438 562 C 550 596 656 650 676 800 Z" fill="#241F4D" {...line} />
      <path d="M 262 562 L 336 664 L 296 800 L 120 800 C 130 700 190 610 262 562 Z" fill="#2D2766" {...line} strokeWidth={5} />
      <path d="M 438 562 L 364 664 L 404 800 L 580 800 C 570 700 510 610 438 562 Z" fill="#1A163B" {...line} strokeWidth={5} />
      <path d="M 300 560 L 350 666 L 400 560 L 400 520 L 300 520 Z" fill="#F4F1FA" {...line} strokeWidth={5} />
      <path d="M 336 640 L 364 640 L 386 790 L 350 800 L 314 790 Z" fill="#3A1F6B" {...line} strokeWidth={5} />
      {[670, 706, 742, 778].map((y) => <path key={y} d={`M 330 ${y} L 372 ${y - 20}`} stroke={PINK} strokeWidth={6} strokeLinecap="round" />)}
      <path d="M 336 640 L 364 640 L 372 664 L 350 676 L 328 664 Z" fill="#4B2A8A" {...line} strokeWidth={5} />
      <path d="M 290 430 C 290 486 286 528 266 566 L 434 566 C 414 528 410 486 410 430 Z" fill={`url(#${id}-skin)`} {...line} />
      <path d="M 292 470 C 330 506 372 506 408 470 L 410 430 L 290 430 Z" fill={SKIN_SH} opacity={0.4} />
      <path d="M 274 500 C 312 546 388 546 426 500 L 432 548 C 390 590 310 590 268 548 Z" fill="#FFFFFF" {...line} strokeWidth={5} />
      <Ears y={304} />
      <path d={head} fill={`url(#${id}-skin)`} />
      <Shade id={id} head={head} />
      {/* hair: slicked back, receding at the temples, a side parting */}
      <path d="M 226 242 C 208 160 260 88 350 84 C 442 88 492 160 474 242 C 470 216 462 196 450 186 C 440 160 410 142 372 140 C 336 138 300 146 274 164 C 256 178 246 196 242 210 C 236 220 230 230 226 242 Z" fill="#2A1A3E" {...line} />
      <path d="M 262 170 C 292 128 350 112 436 142 M 248 198 C 290 146 374 128 458 164 M 330 118 C 296 126 272 146 262 168 M 300 104 C 340 96 400 100 440 122" fill="none" stroke="#9A78E8" strokeWidth={4.5} strokeLinecap="round" opacity={0.9} />
      <path d="M 460 160 C 472 190 474 214 468 236" fill="none" stroke={CYAN} strokeWidth={5} strokeLinecap="round" opacity={0.8} />
      <Brow x1={260} y1={230} x2={330} y2={224} t={15} arch={4} /><Brow x1={370} y1={224} x2={440} y2={230} t={15} arch={4} />
      <Eye cx={296} cy={262} w={28} h={12} tilt={3} iris="#4B3A30" /><Eye cx={404} cy={262} w={28} h={12} tilt={-3} iris="#4B3A30" />
      <path d="M 262 280 C 280 294 312 294 330 282 M 370 282 C 388 294 420 294 438 280" fill="none" stroke={SKIN_SH} strokeWidth={5} strokeLinecap="round" opacity={0.6} />
      <Nose w={24} />
      <path d="M 304 388 C 328 380 342 384 350 388 C 358 384 372 380 396 388" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <path d="M 310 392 C 330 412 370 412 390 392 C 370 399 330 399 310 392 Z" fill="#D2707A" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <path d="M 322 436 C 340 446 360 446 378 436" fill="none" stroke={SKIN_SH} strokeWidth={6} strokeLinecap="round" opacity={0.55} />
      <path d="M 296 352 C 300 372 304 382 304 388 M 404 352 C 400 372 396 382 396 388" fill="none" stroke={SKIN_SH} strokeWidth={4} strokeLinecap="round" opacity={0.6} />
    </svg>
  );
}

export function FeynmanPortrait() {
  const id = `fp${useId().replace(/:/g, "")}`;
  const head = "M 350 128 C 280 128 240 176 238 240 C 236 300 244 352 266 398 C 288 440 322 470 350 474 C 378 470 412 440 434 398 C 456 352 464 300 462 240 C 460 176 420 128 350 128 Z";
  return (
    <svg viewBox="0 0 700 800" role="img" aria-label="Illustrated portrait of Richard Feynman"><Defs id={id} />
      <path d="M 30 800 C 50 654 156 600 262 566 L 438 566 C 544 600 650 654 670 800 Z" fill="#EFE4D2" {...line} />
      <path d="M 438 566 C 544 600 650 654 670 800 L 520 800 C 520 700 480 620 420 584 Z" fill={SKIN_SH} opacity={0.35} />
      <path d="M 262 566 L 350 650 L 340 800 M 438 566 L 350 650" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d="M 262 566 L 316 536 L 350 652 L 296 672 Z" fill="#FFF8EC" {...line} strokeWidth={5} /><path d="M 438 566 L 384 536 L 350 652 L 404 672 Z" fill="#F4E8D6" {...line} strokeWidth={5} />
      {[700, 750].map((y) => <circle key={y} cx={346} cy={y} r={8} fill="#FFF8EC" stroke={INK} strokeWidth={4} />)}
      <path d="M 296 434 C 296 486 292 520 278 548 L 422 548 C 408 520 404 486 404 434 Z" fill={`url(#${id}-skin)`} {...line} />
      <path d="M 298 470 C 332 504 370 504 402 470 L 404 434 L 296 434 Z" fill={SKIN_SH} opacity={0.4} />
      <Ears y={306} x1={236} x2={464} rx={22} ry={38} />
      <path d={head} fill={`url(#${id}-skin)`} />
      <Shade id={id} head={head} rim={PINK} />
      {/* thick dark wavy hair, a forelock falling over the forehead */}
      <path d="M 234 240 C 208 196 216 132 258 100 C 270 66 316 46 354 58 C 392 44 436 64 450 98 C 490 120 496 192 466 240 C 458 210 448 190 430 176 C 410 196 382 180 352 176 C 320 180 292 196 272 178 C 254 190 242 214 234 240 Z" fill="#1E1631" {...line} />
      <path d="M 330 176 C 362 150 412 160 424 200 C 402 182 372 180 340 190 Z" fill="#1E1631" {...line} strokeWidth={5} />
      <path d="M 264 130 C 290 92 330 84 372 96 M 330 110 C 356 86 408 90 436 116 M 252 170 C 262 136 290 118 316 118 M 400 150 C 430 140 454 154 462 182" fill="none" stroke="#6D4CC4" strokeWidth={4.5} strokeLinecap="round" opacity={0.85} />
      <Brow x1={262} y1={232} x2={332} y2={216} t={16} arch={10} color="#190F28" /><Brow x1={368} y1={216} x2={440} y2={230} t={16} arch={10} color="#190F28" />
      <Eye cx={298} cy={256} w={27} h={14} tilt={-4} iris="#3A2C28" look={4} /><Eye cx={402} cy={256} w={27} h={14} tilt={4} iris="#3A2C28" look={4} />
      <path d="M 266 280 C 284 296 314 294 330 282 M 372 282 C 388 294 418 296 436 280" fill="none" stroke={SKIN_SH} strokeWidth={5} strokeLinecap="round" opacity={0.6} />
      <Nose w={21} />
      {/* the smirk: wide, higher on the right, a dimple */}
      <path d="M 296 380 C 326 402 382 404 412 372" fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
      <path d="M 304 384 C 332 410 380 410 408 378 C 386 394 326 394 304 384 Z" fill="#D2707A" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <path d="M 418 366 C 432 374 434 392 422 402" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d="M 288 350 C 292 366 296 376 298 384" fill="none" stroke={SKIN_SH} strokeWidth={4} strokeLinecap="round" opacity={0.6} />
      <path d="M 326 440 C 346 450 366 448 382 436" fill="none" stroke={SKIN_SH} strokeWidth={6} strokeLinecap="round" opacity={0.5} />
    </svg>
  );
}

export function BellPortrait() {
  const id = `lp${useId().replace(/:/g, "")}`;
  const head = "M 350 120 C 266 120 232 176 232 244 C 230 312 238 372 262 420 C 286 462 322 488 350 490 C 378 488 414 462 438 420 C 462 372 470 312 468 244 C 468 176 434 120 350 120 Z";
  return (
    <svg viewBox="0 0 700 800" role="img" aria-label="Illustrated portrait of John Stewart Bell"><Defs id={id} />
      <path d="M 24 800 C 44 656 152 600 262 568 L 438 568 C 548 600 656 656 676 800 Z" fill="#5E7552" {...line} />
      <path d="M 438 568 C 548 600 656 656 676 800 L 540 800 C 540 704 490 626 424 588 Z" fill="#2B1055" opacity={0.35} />
      <path d="M 262 568 L 316 534 L 350 650 L 292 676 Z" fill="#7A9466" {...line} strokeWidth={5} /><path d="M 438 568 L 384 534 L 350 650 L 408 676 Z" fill="#6A8559" {...line} strokeWidth={5} />
      <path d="M 120 664 L 220 600 L 240 626 L 150 690 Z M 580 664 L 480 600 L 460 626 L 550 690 Z" fill="#4A6044" {...line} strokeWidth={5} />
      <path d="M 232 718 L 330 700 L 336 774 L 238 790 Z" fill="#6A8559" {...line} strokeWidth={5} /><circle cx={284} cy={716} r={7} fill="#E8E0C8" stroke={INK} strokeWidth={3} />
      <path d="M 296 440 C 296 492 290 530 270 562 L 430 562 C 410 530 404 492 404 440 Z" fill={`url(#${id}-skin)`} {...line} />
      <Ears y={316} x1={230} x2={470} rx={20} ry={38} />
      <path d={head} fill={`url(#${id}-skin)`} />
      <Shade id={id} head={head} />
      {/* shaggy hair with a fringe, grey at the sides */}
      <path d="M 234 250 C 218 172 262 104 350 98 C 438 104 482 172 466 250 L 474 342 C 462 310 452 280 446 254 C 440 226 430 204 420 196 L 282 196 C 268 208 260 228 254 254 C 248 280 238 310 226 342 Z" fill="#6B4A3A" {...line} />
      <path d="M 256 222 L 442 206 M 270 204 C 300 180 380 170 436 198 M 240 300 C 244 280 250 262 256 246 M 460 300 C 456 280 450 262 444 246" fill="none" stroke="#B9AEC0" strokeWidth={5} strokeLinecap="round" opacity={0.85} />
      <path d="M 466 240 C 472 280 474 318 470 346" fill="none" stroke={CYAN} strokeWidth={5} strokeLinecap="round" opacity={0.7} />
      {/* beard and moustache */}
      <path d="M 238 332 C 236 410 264 474 350 504 C 436 474 464 410 462 332 C 442 372 412 394 350 394 C 288 394 258 372 238 332 Z" fill="#8A6A58" {...line} />
      <path d="M 262 400 C 280 440 316 470 350 480 M 438 400 C 420 440 384 470 350 480 M 300 430 L 304 460 M 400 430 L 396 460" fill="none" stroke="#C6B8AE" strokeWidth={5} strokeLinecap="round" opacity={0.75} />
      <path d="M 296 388 C 322 370 350 380 350 380 C 350 380 378 370 404 388 C 388 408 362 398 350 398 C 338 398 312 408 296 388 Z" fill="#7A5A48" {...line} strokeWidth={5} />
      <path d="M 322 412 C 340 422 360 422 378 412" fill="none" stroke="#C97B80" strokeWidth={7} strokeLinecap="round" />
      <Brow x1={256} y1={226} x2={332} y2={220} t={14} arch={6} color="#5A3E30" /><Brow x1={368} y1={220} x2={444} y2={226} t={14} arch={6} color="#5A3E30" />
      <Eye cx={296} cy={266} w={22} h={11} iris="#5B6B73" /><Eye cx={404} cy={266} w={22} h={11} iris="#5B6B73" />
      <Nose w={20} />
      {/* round metal-framed glasses */}
      <g fill={CYAN} fillOpacity={0.12} stroke="#262A48" strokeWidth={6}><circle cx={296} cy={266} r={37} /><circle cx={404} cy={266} r={37} /></g>
      <path d="M 331 262 Q 350 248 369 262 M 259 258 L 230 246 M 441 258 L 470 246" fill="none" stroke="#262A48" strokeWidth={6} strokeLinecap="round" />
      <path d="M 276 246 C 286 240 300 240 310 246 M 384 246 C 394 240 408 240 418 246" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.6} />
    </svg>
  );
}

export function ShorPortrait() {
  const id = `sp${useId().replace(/:/g, "")}`;
  const head = "M 350 122 C 270 122 234 176 234 244 C 232 306 242 360 266 408 C 290 450 322 474 350 476 C 378 474 410 450 434 408 C 458 360 468 306 466 244 C 466 176 430 122 350 122 Z";
  return (
    <svg viewBox="0 0 700 800" role="img" aria-label="Illustrated portrait of Peter Shor"><Defs id={id} />
      <path d="M 24 800 C 44 656 152 600 262 568 L 438 568 C 548 600 656 656 676 800 Z" fill="#181B36" {...line} />
      <path d="M 262 568 L 340 668 L 300 800 L 110 800 C 124 704 190 620 262 568 Z" fill="#23284A" {...line} strokeWidth={5} /><path d="M 438 568 L 360 668 L 400 800 L 590 800 C 576 704 510 620 438 568 Z" fill="#101328" {...line} strokeWidth={5} />
      <path d="M 304 560 L 350 668 L 396 560 L 396 520 L 304 520 Z" fill="#F6F4FB" {...line} strokeWidth={5} />
      <path d="M 336 644 L 364 644 L 382 790 L 350 800 L 318 790 Z" fill="#14B8A6" {...line} strokeWidth={5} /><path d="M 336 644 L 364 644 L 370 668 L 350 680 L 330 668 Z" fill="#0F9A8B" {...line} strokeWidth={5} />
      {[(704), 736, 768].map((y) => <circle key={y} cx={350} cy={y} r={5} fill="#B8FFF4" />)}
      <path d="M 296 432 C 296 486 290 526 270 562 L 430 562 C 410 526 404 486 404 432 Z" fill={`url(#${id}-skin)`} {...line} />
      <Ears y={304} x1={232} x2={468} rx={20} ry={36} />
      <path d={head} fill={`url(#${id}-skin)`} />
      <Shade id={id} head={head} rim={PINK} />
      {/* swept-back white hair and a full white beard */}
      <path d="M 230 246 C 202 196 214 128 262 100 C 276 66 332 50 372 66 C 420 52 478 86 484 140 C 504 176 492 220 468 248 C 462 214 444 188 412 174 C 382 160 328 160 292 176 C 260 192 238 218 230 246 Z" fill="#E9E6F5" {...line} />
      <path d="M 262 178 C 290 134 350 112 430 136 M 250 206 C 296 160 378 142 458 176 M 300 120 C 330 96 380 96 410 112 M 336 96 C 330 120 322 140 306 160" fill="none" stroke="#9A8FD0" strokeWidth={4.5} strokeLinecap="round" opacity={0.9} />
      <path d="M 238 322 C 236 414 268 482 350 508 C 432 482 464 414 462 322 C 446 366 418 390 350 390 C 282 390 254 366 238 322 Z" fill="#EFECF8" {...line} />
      <path d="M 258 392 C 276 438 314 474 350 488 M 442 392 C 424 438 386 474 350 488 M 304 430 C 316 448 326 458 340 464 M 396 430 C 384 448 374 458 360 464" fill="none" stroke="#A59BD6" strokeWidth={5} strokeLinecap="round" opacity={0.85} />
      <path d="M 292 386 C 322 364 350 376 350 376 C 350 376 378 364 408 386 C 390 410 362 398 350 398 C 338 398 310 410 292 386 Z" fill="#E4E0F2" {...line} strokeWidth={5} />
      <path d="M 324 410 C 340 422 360 422 376 410" fill="none" stroke="#C97B80" strokeWidth={7} strokeLinecap="round" />
      <Brow x1={254} y1={226} x2={330} y2={218} t={17} arch={8} color="#E9E6F5" /><Brow x1={370} y1={218} x2={446} y2={226} t={17} arch={8} color="#E9E6F5" />
      <Eye cx={296} cy={262} w={22} h={11} iris="#4B3A30" /><Eye cx={404} cy={262} w={22} h={11} iris="#4B3A30" />
      <Nose w={21} />
      <g fill={CYAN} fillOpacity={0.1} stroke="#C9C2E8" strokeWidth={5}><circle cx={296} cy={262} r={36} /><circle cx={404} cy={262} r={36} /></g>
      <path d="M 331 258 Q 350 246 369 258 M 260 254 L 234 244 M 440 254 L 466 244" fill="none" stroke="#C9C2E8" strokeWidth={5} strokeLinecap="round" />
      <path d="M 276 244 C 286 238 300 238 310 244 M 384 244 C 394 238 408 238 418 244" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.65} />
    </svg>
  );
}

export function PhysicistPortrait({ id }: { id: PhysicistId }) {
  return id === "bohr" ? <BohrPortrait /> : id === "feynman" ? <FeynmanPortrait /> : id === "bell" ? <BellPortrait /> : <ShorPortrait />;
}

/* ------------------------------------------------------------------------------------------------------ backdrops (viewBox 0 0 1600 900) */
const wave = (x1: number, y1: number, x2: number, y2: number, amp = 9, n = 9) => {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, px = -uy, py = ux;
  let d = `M ${x1} ${y1}`;
  for (let i = 1; i <= n * 8; i++) { const s = (i / (n * 8)) * len, w = Math.sin((i / 8) * Math.PI * 2) * amp; d += ` L ${(x1 + ux * s + px * w).toFixed(1)} ${(y1 + uy * s + py * w).toFixed(1)}`; }
  return d;
};
const Arrow = ({ x, y, angle, color, size = 16 }: { x: number; y: number; angle: number; color: string; size?: number }) => <path d={`M 0 0 L ${-size} ${-size * 0.5} L ${-size} ${size * 0.5} Z`} fill={color} transform={`translate(${x} ${y}) rotate(${angle})`} />;
const glow = (c: string) => ({ filter: `drop-shadow(0 0 6px ${c})` });

function Stars({ id, n = 70, seed = 3 }: { id: string; n?: number; seed?: number }) {
  let a = seed; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  return <g fill="#fff" opacity={0.7} id={id}>{Array.from({ length: n }, (_, i) => <circle key={i} cx={r() * 1600} cy={r() * 900} r={r() * 1.8 + 0.4} opacity={r() * 0.7 + 0.2} />)}</g>;
}

/** A straight line with a particle arrow at its middle (`reverse` flips the arrow: an antiparticle drawn against the direction of time). */
function Seg({ x1, y1, x2, y2, c, reverse = false }: { x1: number; y1: number; x2: number; y2: number; c: string; reverse?: boolean }) {
  const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + (reverse ? 180 : 0);
  return <g><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth="5" strokeLinecap="round" style={glow(c)} /><Arrow x={(x1 + x2) / 2 + Math.cos((ang * Math.PI) / 180) * 9} y={(y1 + y2) / 2 + Math.sin((ang * Math.PI) / 180) * 9} angle={ang} color={c} size={15} /></g>;
}

// Composition rule for all four backdrops: the science lives in the left-centre region (x 60-880, y 40-490 of 1600 x 900), clear of the portrait
// (right half), the controls (top right) and the title (lower left). The rest is atmosphere.
export function BohrBackdrop() {
  const u = useId().replace(/:/g, "");
  const cx = 650, cy = 262, r1 = 26; // Bohr radii: r_n = n^2 r_1  (26, 104, 234)
  const orbit = (n: number) => r1 * n * n;
  const ladder = (E: number) => 130 + (-E / 13.6) * 340; // energy axis: 0 eV at the top, -13.6 eV at the bottom
  const levels = [{ n: 1, E: -13.6 }, { n: 2, E: -3.4 }, { n: 3, E: -1.51 }, { n: 4, E: -0.85 }];
  const bal = [{ nm: 656, c: "#FF3B5C" }, { nm: 486, c: CYAN }, { nm: 434, c: "#6E7BFF" }, { nm: 410, c: "#A06BFF" }]; // Balmer series of hydrogen
  const lx = (nm: number) => 96 + ((nm - 400) / 300) * 250;
  const ang = 5.2; // the electron that jumps from n = 3 to n = 2
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`bs${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4A22B8" /><stop offset="0.55" stopColor="#9A4FF0" /><stop offset="1" stopColor="#FF71CE" /></linearGradient>
        <radialGradient id={`bn${u}`}><stop offset="0" stopColor="#FFE0B0" /><stop offset="0.35" stopColor={ORANGE} /><stop offset="1" stopColor="#FFC85700" /></radialGradient>
      </defs>
      <rect width="1600" height="900" fill={`url(#bs${u})`} /><Stars id={`bst${u}`} seed={11} />
      <g transform="translate(78 30)">
      <circle cx={cx} cy={cy} r="470" fill="none" stroke={ORANGE} strokeOpacity="0.06" strokeWidth="110" />
      <g fill="none" strokeWidth="3.5">
        {[1, 2, 3].map((n) => <circle key={n} cx={cx} cy={cy} r={orbit(n)} stroke={n === 1 ? ORANGE : n === 2 ? PINK : CYAN} strokeOpacity={0.95 - n * 0.12} strokeDasharray={n === 3 ? "10 9" : undefined} />)}
      </g>
      <circle cx={cx} cy={cy} r="64" fill={`url(#bn${u})`} />
      {[[-6, -4, PINK], [6, -6, "#7EC8FF"], [-3, 6, "#7EC8FF"], [7, 5, PINK], [0, 0, PINK]].map(([dx, dy, c], i) => <circle key={i} cx={cx + (dx as number)} cy={cy + (dy as number)} r="7" fill={c as string} stroke={INK} strokeWidth="2" />)}
      {[[1, -35], [2, 155], [3, 300]].map(([n, deg]) => { const a = ((deg as number) * Math.PI) / 180, R = orbit(n as number); return <g key={n} style={glow(CYAN)}><circle cx={cx + Math.cos(a) * R} cy={cy + Math.sin(a) * R} r="11" fill={CYAN} stroke="#fff" strokeWidth="3" /></g>; })}
      {/* the jump n = 3 -> 2 emits a red Balmer photon */}
      <path d={`M ${cx + Math.cos(ang) * orbit(3)} ${cy + Math.sin(ang) * orbit(3)} L ${cx + Math.cos(ang) * orbit(2)} ${cy + Math.sin(ang) * orbit(2)}`} stroke="#fff" strokeWidth="3" strokeDasharray="3 7" opacity="0.85" />
      <path d={wave(cx + Math.cos(ang) * orbit(3) + 8, cy + Math.sin(ang) * orbit(3) + 6, cx + 330, cy + 290, 9, 6)} fill="none" stroke="#FF3B5C" strokeWidth="5" style={glow("#FF3B5C")} />
      {/* energy ladder: E_n = -13.6 eV / n^2 */}
      <g {...mono} fontSize="17" fill="#fff">
        {levels.map(({ n, E }) => <g key={n}><line x1="96" x2="330" y1={ladder(E)} y2={ladder(E)} stroke={n === 1 ? ORANGE : "#fff"} strokeWidth="4" strokeLinecap="round" /></g>)}
        <line x1="96" x2="330" y1={ladder(0)} y2={ladder(0)} stroke="#fff" strokeOpacity="0.45" strokeDasharray="6 8" strokeWidth="3" />
      </g>
      {[[3, 2, "#FF3B5C", 150], [4, 2, CYAN, 220]].map(([a, b, c, x]) => { const ya = ladder(-13.6 / (a as number) ** 2), yb = ladder(-13.6 / (b as number) ** 2); return <g key={`${a}${b}`}><path d={`M ${x} ${ya} L ${x} ${yb - 14}`} stroke={c as string} strokeWidth="5" style={glow(c as string)} /><Arrow x={x as number} y={yb - 2} angle={90} color={c as string} size={14} /></g>; })}
      <path d={`M 290 ${ladder(-3.4)} L 290 ${ladder(-13.6) - 14}`} stroke="#A06BFF" strokeWidth="5" opacity="0.9" /><Arrow x={290} y={ladder(-13.6) - 2} angle={90} color="#A06BFF" size={14} />
      {/* hydrogen emission spectrum (Balmer lines at their real wavelengths) */}
      <rect x="96" y="48" width="250" height="34" rx="5" fill={NAVY} stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
      {bal.map((l) => <line key={l.nm} x1={lx(l.nm)} x2={lx(l.nm)} y1="52" y2="78" stroke={l.c} strokeWidth="5" style={glow(l.c)} />)}
      </g>
    </svg>
  );
}

export function FeynmanBackdrop() {
  const u = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`fs${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2B3FD0" /><stop offset="0.55" stopColor="#7A4FF0" /><stop offset="1" stopColor="#E85FD0" /></linearGradient>
        <pattern id={`fg${u}`} width="60" height="60" patternUnits="userSpaceOnUse"><path d="M 60 0 L 0 0 0 60" fill="none" stroke="#fff" strokeOpacity="0.06" strokeWidth="2" /></pattern>
      </defs>
      <rect width="1600" height="900" fill={`url(#fs${u})`} /><rect width="1600" height="900" fill={`url(#fg${u})`} />
      <g transform="translate(78 30)">
      {/* diagram 1: electron-electron scattering by exchange of one photon (time runs to the right; fermion arrows follow time) */}
      <g>
        <Seg x1={90} y1={110} x2={260} y2={190} c={CYAN} /><Seg x1={260} y1={190} x2={430} y2={110} c={CYAN} />
        <Seg x1={90} y1={350} x2={260} y2={270} c={CYAN} /><Seg x1={260} y1={270} x2={430} y2={350} c={CYAN} />
        <path d={wave(260, 190, 260, 270, 9, 3)} fill="none" stroke={PINK} strokeWidth="5" style={glow(PINK)} />
      </g>
      {/* diagram 2: e+ e- -> photon -> mu+ mu-; the antiparticle arrows point against the direction of time */}
      <g>
        <Seg x1={520} y1={110} x2={640} y2={230} c={CYAN} /><Seg x1={520} y1={350} x2={640} y2={230} c={CYAN} reverse />
        <path d={wave(640, 230, 760, 230, 8, 3)} fill="none" stroke={PINK} strokeWidth="5" style={glow(PINK)} />
        <Seg x1={760} y1={230} x2={880} y2={110} c={ORANGE} /><Seg x1={760} y1={230} x2={880} y2={350} c={ORANGE} reverse />
      </g>
      {/* a quantum circuit: Hadamard, two CNOTs, measurement (time runs to the right) */}
      <g stroke="#fff" strokeWidth="3" fill="none">
        {[408, 444, 480].map((y) => <g key={y}><line x1="150" x2="880" y1={y} y2={y} stroke="#fff" strokeOpacity="0.7" /></g>)}
        <g><rect x="204" y="386" width="40" height="44" rx="5" fill={PURPLE} stroke={INK} strokeWidth="4" /></g>
        <g><line x1="360" x2="360" y1="408" y2="444" /><circle cx="360" cy="408" r="8" fill="#fff" /><circle cx="360" cy="444" r="15" fill={NAVY} /><path d="M 345 444 H 375 M 360 429 V 459" /></g>
        <g><line x1="520" x2="520" y1="444" y2="480" /><circle cx="520" cy="444" r="8" fill="#fff" /><circle cx="520" cy="480" r="15" fill={NAVY} /><path d="M 505 480 H 535 M 520 465 V 495" /></g>
        {[408, 444, 480].map((y) => <g key={y}><rect x="760" y={y - 15} width="42" height="30" rx="4" fill={NAVY} stroke="#fff" /><path d={`M 768 ${y + 9} A 13 13 0 0 1 794 ${y + 9}`} /><path d={`M 781 ${y + 9} L 790 ${y - 7}`} /></g>)}
      </g>
      </g>
    </svg>
  );
}

export function BellBackdrop() {
  const u = useId().replace(/:/g, "");
  const sx = 470, y = 250;
  const det = (x: number, angs: number[], _label: string, c: string) => (
    <g>
      <circle cx={x} cy={y} r="62" fill={NAVY} stroke={c} strokeWidth="6" style={glow(c)} />
      {angs.map((a, i) => <g key={a} transform={`rotate(${-a} ${x} ${y})`} opacity={i === 0 ? 1 : 0.55}><line x1={x - 46} x2={x + 46} y1={y} y2={y} stroke="#fff" strokeWidth={i === 0 ? 7 : 4} strokeLinecap="round" strokeDasharray={i === 0 ? undefined : "8 8"} /></g>)}
    </g>
  );
  // correlation of the singlet state E(theta) = -cos(theta) against the straight-line bound of a local hidden-variable model
  const px = (t: number) => 100 + (t / Math.PI) * 250, py = (e: number) => 440 - (e + 1) * 48;
  const quantum = Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * Math.PI; return `${i ? "L" : "M"} ${px(t).toFixed(1)} ${py(-Math.cos(t)).toFixed(1)}`; }).join(" ");
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`ls${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7A2FD8" /><stop offset="0.5" stopColor="#C455E0" /><stop offset="1" stopColor="#FF71CE" /></linearGradient>
        <radialGradient id={`lo${u}`}><stop offset="0" stopColor="#fff" /><stop offset="0.3" stopColor={PINK} stopOpacity="0.85" /><stop offset="1" stopColor={PINK} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1600" height="900" fill={`url(#ls${u})`} /><Stars id={`lst${u}`} seed={29} n={60} />
      <g transform="translate(78 30)">
      {/* an entangled pair leaves the source in opposite directions; the dashed arc is the correlation, not a signal */}
      <circle cx={sx} cy={y} r="96" fill={`url(#lo${u})`} />
      <path d={wave(sx - 14, y, 150 + 62, y, 11, 6)} fill="none" stroke={CYAN} strokeWidth="5" style={glow(CYAN)} /><path d={wave(sx + 14, y, 790 - 62, y, 11, 6)} fill="none" stroke={PINK} strokeWidth="5" style={glow(PINK)} />
      <path d={`M 190 ${y - 80} C 300 ${y - 210} 640 ${y - 210} 750 ${y - 80}`} fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" strokeDasharray="4 10" />
      {[[330, CYAN, "↑"], [610, PINK, "↓"]].map(([x, c, t]) => <g key={x as number}><circle cx={x as number} cy={y - 58} r="26" fill={NAVY} stroke={c as string} strokeWidth="4" /></g>)}
      {det(150, [0, 90], "a = 0°   a′ = 90°", CYAN)}{det(790, [45, 135], "b = 45°   b′ = 135°", PINK)}
      <g>
        <rect x="80" y="352" width="290" height="132" rx="8" fill={NAVY} fillOpacity="0.72" stroke="#fff" strokeOpacity="0.3" strokeWidth="2" />
        <line x1="100" x2="350" y1={py(0)} y2={py(0)} stroke="#fff" strokeOpacity="0.4" strokeWidth="2" /><line x1="100" x2="100" y1="364" y2="472" stroke="#fff" strokeOpacity="0.4" strokeWidth="2" />
        <path d={`M ${px(0)} ${py(-1)} L ${px(Math.PI)} ${py(1)}`} stroke={CYAN} strokeWidth="4" strokeDasharray="9 7" fill="none" /><path d={quantum} stroke={PINK} strokeWidth="5" fill="none" style={glow(PINK)} />
      </g>
      {/* CHSH: S <= 2 for every local model, 2 sqrt(2) in quantum mechanics */}
      <g>
        <rect x="520" y="352" width="290" height="132" rx="8" fill={NAVY} fillOpacity="0.72" stroke="#fff" strokeOpacity="0.3" strokeWidth="2" />
        <rect x="570" y={470 - 2 * 38} width="70" height={2 * 38} fill={CYAN} /><rect x="690" y={470 - 2.828 * 38} width="70" height={2.828 * 38} fill={PINK} style={glow(PINK)} />
        <line x1="540" x2="800" y1={470 - 2 * 38} y2={470 - 2 * 38} stroke="#fff" strokeWidth="3" strokeDasharray="8 7" />
      </g>
      </g>
    </svg>
  );
}

export function ShorBackdrop() {
  const u = useId().replace(/:/g, "");
  // [[9,1,3]]: three blocks of three qubits. Z-Z checks inside a block catch bit flips; X^6 checks between blocks catch phase flips.
  const rows = [170, 290, 410], xs = [260, 480, 700];
  const err = { r: 1, c: 1 };
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`ss${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0A74C0" /><stop offset="0.5" stopColor="#7B4FEA" /><stop offset="1" stopColor="#C25FE8" /></linearGradient>
        <pattern id={`sl${u}`} width="120" height="120" patternUnits="userSpaceOnUse"><path d="M 60 0 L 120 60 L 60 120 L 0 60 Z" fill="none" stroke={CYAN} strokeOpacity="0.1" strokeWidth="2" /></pattern>
        <radialGradient id={`se${u}`}><stop offset="0" stopColor="#FF3B5C" stopOpacity="0.9" /><stop offset="1" stopColor="#FF3B5C" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1600" height="900" fill={`url(#ss${u})`} /><rect width="1600" height="900" fill={`url(#sl${u})`} />
      <g transform="translate(78 30)">
      {/* X^6 checks between blocks 1-2 and 2-3 */}
      {[[118, 350], [236, 470]].map(([a, b], i) => <rect key={i} x="170" y={a} width="610" height={(b as number) - (a as number)} rx="40" fill={PINK} fillOpacity="0.07" stroke={PINK} strokeOpacity="0.8" strokeWidth="4" strokeDasharray="14 10" style={glow(PINK)} />)}
      {rows.map((y, r) => (
        <g key={r}>
          {[0, 1].map((k) => { const x = (xs[k] + xs[k + 1]) / 2, hot = r === err.r; return <g key={k}><line x1={xs[k]} x2={xs[k + 1]} y1={y} y2={y} stroke={CYAN} strokeWidth="5" /><path d={`M ${x} ${y - 20} L ${x + 24} ${y} L ${x} ${y + 20} L ${x - 24} ${y} Z`} fill={hot ? "#FF3B5C" : NAVY} stroke={hot ? "#FF3B5C" : CYAN} strokeWidth="4" style={glow(hot ? "#FF3B5C" : CYAN)} /></g>; })}
          {xs.map((x, c) => { const bad = r === err.r && c === err.c; return <g key={c}>{bad && <circle cx={x} cy={y} r="72" fill={`url(#se${u})`} />}<circle cx={x} cy={y} r="36" fill={bad ? "#FF3B5C" : NAVY} stroke={bad ? "#fff" : PURPLE} strokeWidth="6" style={glow(bad ? "#FF3B5C" : PURPLE)} /></g>; })}
        </g>
      ))}
      </g>
    </svg>
  );
}

export function PhysicistBackdrop({ id }: { id: PhysicistId }) {
  return id === "bohr" ? <BohrBackdrop /> : id === "feynman" ? <FeynmanBackdrop /> : id === "bell" ? <BellBackdrop /> : <ShorBackdrop />;
}

/* ------------------------------------------------------------------------------------------------------ typeset formulas (KaTeX)
 * Every formula and symbol of the backdrops is real LaTeX rendered by KaTeX and laid over the SVG, in the SVG's own coordinate system (the label
 * positions below are viewBox units inside the backdrop's translate(78 30) group). The stage that holds both layers keeps the 16:9 aspect ratio of the
 * viewBox and is scaled to cover the screen, so a label stays on its part of the drawing at every window size. */
export interface MathLabel { x: number; y: number; tex: string; s: number; c?: string; a?: "s" | "m" | "e"; o?: number }
const ladderY = (E: number) => 130 + (-E / 13.6) * 340;
const WHITE = "#FFFFFF", LCYAN = "#DDF8FF", LPINK = "#FFE3F6", GOLD = "#FFE08A";
export const MATH_LABELS: Record<PhysicistId, MathLabel[]> = {
  bohr: [
    { x: 96, y: 116, tex: "E_n=-13.6\\,\\mathrm{eV}/n^2", s: 24, c: GOLD },
    ...[1, 2, 3, 4].map((n) => ({ x: 342, y: ladderY(-13.6 / n ** 2) + (n === 3 ? 22 : n === 4 ? 2 : 6), tex: `n=${n}`, s: 19, c: WHITE })),
    { x: 342, y: ladderY(0) + 6, tex: "\\infty", s: 22, c: WHITE, o: 0.85 },
    { x: 360, y: 74, tex: "\\mathrm{H}:\\ 656\\ \\ 486\\ \\ 434\\ \\ 410\\ \\mathrm{nm}", s: 18, c: WHITE, o: 0.92 },
  ],
  feynman: [
    ...[[62, 104], [442, 104], [62, 372], [442, 372]].map(([x, y]) => ({ x, y, tex: "e^-", s: 28, c: WHITE })),
    { x: 284, y: 242, tex: "\\gamma", s: 28, c: LPINK },
    { x: 488, y: 104, tex: "e^-", s: 28, c: WHITE }, { x: 488, y: 372, tex: "e^+", s: 28, c: WHITE },
    { x: 684, y: 212, tex: "\\gamma", s: 28, c: LPINK },
    { x: 888, y: 104, tex: "\\mu^-", s: 28, c: GOLD }, { x: 888, y: 372, tex: "\\mu^+", s: 28, c: GOLD },
    ...[408, 444, 480].map((y) => ({ x: 92, y: y + 7, tex: "|0\\rangle", s: 24, c: WHITE })),
    { x: 224, y: 420, tex: "H", s: 32, c: WHITE, a: "m" as const },
  ],
  bell: [
    { x: 150, y: 346, tex: "a=0^\\circ,\\ a'=90^\\circ", s: 22, c: LCYAN, a: "m" },
    { x: 790, y: 346, tex: "b=45^\\circ,\\ b'=135^\\circ", s: 22, c: LPINK, a: "m" },
    { x: 330, y: 212, tex: "\\uparrow", s: 38, c: LCYAN, a: "m" }, { x: 610, y: 212, tex: "\\downarrow", s: 38, c: LPINK, a: "m" },
    { x: 470, y: 90, tex: "|\\Psi^-\\rangle=\\tfrac{1}{\\sqrt{2}}\\left(|01\\rangle-|10\\rangle\\right)", s: 32, c: WHITE, a: "m" },
    { x: 108, y: 382, tex: "E(\\theta)", s: 19, c: WHITE }, { x: 330, y: 470, tex: "\\theta", s: 19, c: WHITE },
    { x: 534, y: 380, tex: "S", s: 21, c: WHITE },
    { x: 605, y: 446, tex: "2", s: 24, c: INK, a: "m" }, { x: 725, y: 446, tex: "2\\sqrt{2}", s: 24, c: INK, a: "m" },
  ],
  shor: [
    { x: 792, y: 242, tex: "X^{\\otimes 6}", s: 26, c: LPINK }, { x: 792, y: 360, tex: "X^{\\otimes 6}", s: 26, c: LPINK },
    ...[170, 290, 410].flatMap((y) => [370, 590].map((x) => ({ x, y: y + 6, tex: "ZZ", s: 18, c: WHITE, a: "m" as const }))),
    ...[170, 290, 410].flatMap((y, r) => [260, 480, 700].map((x, c) => ({ x, y: y + 9, tex: r === 1 && c === 1 ? "X" : String(r * 3 + c + 1), s: 28, c: WHITE, a: "m" as const }))),
    { x: 96, y: 78, tex: "[[9,1,3]]", s: 34, c: LCYAN },
    { x: 96, y: 108, tex: "n=9,\\ k=1,\\ d=3", s: 22, c: WHITE, o: 0.92 },
  ],
};

export function PosterMath({ id }: { id: PhysicistId }) {
  return (
    <div className="poster-math" aria-hidden="true">
      {MATH_LABELS[id].map((l, i) => (
        <span key={i} className="ml" data-a={l.a ?? "s"} style={{ left: `${((l.x + 78) / 16).toFixed(3)}%`, top: `${((l.y + 30) / 9).toFixed(3)}%`, color: l.c ?? WHITE, opacity: l.o, ["--s" as string]: l.s }}>
          <InlineMath tex={l.tex} />
        </span>
      ))}
    </div>
  );
}
