// QTA6 soundtrack: six short original pieces written as code (chord tables, bass/arpeggio/drum patterns and one recurring five-note
// motif, "A C E D C" in the home key). They are an algorithmic composition rendered by Web Audio synthesis, not recordings, and not the
// work of a human composer or mastering engineer. Style: retro-futuristic synthwave at 96-108 BPM; the opening/menu piece is a 90 BPM
// West-Coast-inspired funk groove. No phrase of any existing piece
// is used. Quality is NOT claimed beyond what the objective measurements in docs/phase5_audio_audit.md show; human listening review is
// still required (docs/audio_listening_checklist.md).
import { bass, clap, hat, kick, lead, pad, pluck, riser, snare, stab, sub, whistle, type Rig } from "./voices";

export type TrackId = "menu" | "campaign" | "lab" | "tension" | "success" | "sting";
export interface Track {
  id: TrackId; title: string; bpm: number; bars: number; kind: "loop" | "cue"; bus: "music" | "ambience" | "sfx";
  /** seconds of decay after the last step (reverb / echo tails) */
  tail: number;
  /** bar at which the loop restarts (default 0): a track can have an intro that plays once, then a loop that repeats */
  loopFrom?: number;
  description: string;
  /** schedules everything that starts on 16th-note step `i` at audio time `t` (`s16` = duration of one 16th note) */
  step: (rig: Rig, i: number, t: number, s16: number) => void;
}

const at = (pattern: string, s: number) => pattern[s % pattern.length] === "x";
const MOTIF_A = [69, 72, 76, 74, 72]; // A C E D C
const MOTIF_E = [76, 79, 83, 81, 79]; // E G B A G (same shape in E minor)
const MOTIF_C = [72, 76, 79, 77, 76]; // C E G F E (major resolution)
const MOTIF_STEPS = [0, 3, 6, 10, 13];
const MOTIF_BEATS = [0.7, 0.7, 1.1, 0.7, 2.0];

function motif(rig: Rig, notes: number[], t: number, s16: number, vel: number) {
  notes.forEach((n, k) => lead(rig, t + MOTIF_STEPS[k] * s16, MOTIF_BEATS[k] * 4 * s16, n, vel));
}

// ---------------------------------------------------------------- opening + main menu: 90 BPM, G minor, a 4-bar intro and an 8-bar loop
// One bar per physicist in the opening: the pad and sub enter on bar 1, the funk stabs and hats on bar 2, the drums and the bass line on bar 3, a rising
// fill into the drop on bar 4; the loop (bars 5-12) is what the main menu keeps playing, so nothing restarts when the opening ends. Original material:
// a G-minor-9 / E-flat-major-9 / D-7(b9) vamp, a syncopated bass line, boom-bap drums with swing and a small four-note whistle motif of its own.
interface Chord { root: number; third: number; tones: number[] }
const GM9: Chord = { root: 43, third: 3, tones: [58, 62, 65, 69] }, EBM9: Chord = { root: 39, third: 4, tones: [55, 58, 62, 65] };
const D7B9: Chord = { root: 38, third: 4, tones: [54, 57, 60, 63] }, CM9: Chord = { root: 36, third: 3, tones: [55, 58, 62, 63] };
const OPEN_BARS: Chord[] = [GM9, GM9, EBM9, D7B9, GM9, GM9, EBM9, D7B9, GM9, GM9, CM9, D7B9];
const BASS_PAT: [number, number, number][] = [[0, 0, 2.6], [3, 12, 1], [6, 0, 1.4], [8, 7, 1.6], [11, 5, 1], [14, -1, 1.6]]; // [step, semitones above the root (-1 = the chord's third), length in 16ths]
const KICK_PAT = "x.....x...x.....", STAB_STEPS = [3, 6, 11];
const WHISTLE_A: [number, number, number][] = [[0, 74, 3.4], [4, 70, 1.6], [6, 72, 1.6], [8, 67, 6]]; // [step, MIDI note, length in 16ths]
const WHISTLE_B: [number, number, number][] = [[0, 74, 2.6], [3, 72, 1.4], [6, 70, 1.6], [8, 65, 6]];
const menu: Track = {
  id: "menu", title: "Quantum City Nights (opening and main menu)", bpm: 90, bars: 12, loopFrom: 4, kind: "loop", bus: "music", tail: 2.8,
  description: "90 BPM West-Coast-inspired funk groove in G minor: swung boom-bap drums, a deep syncopated bass with an 808 sub, funk synth stabs, warm pads and a small whistle motif. Bars 1-4 build one layer per physicist; bars 5-12 loop under the menu.",
  step(rig, i, t0, s16) {
    const bar = Math.floor(i / 16), s = i % 16, ch = OPEN_BARS[bar], full = bar >= 4, lvl = full ? 4 : bar; // lvl 0: pad+sub, 1: +stabs+hats, 2: +drums+bass, 3: +fill, 4: full
    const t = t0 + (s % 2 === 1 ? s16 * 0.17 : 0); // swing on the off-sixteenths
    if (s === 0) pad(rig, t0, 16 * s16, ch.tones, lvl === 0 ? 1 : 0.8, 0.7);
    if (s === 0 && lvl <= 1) sub(rig, t0, 14 * s16, ch.root, lvl === 0 ? 0.9 : 0.7); // the low end stays through the second poster, so the intro builds instead of dipping
    if (lvl >= 1 && STAB_STEPS.includes(s) && !(lvl === 3 && s >= 10)) stab(rig, t, s16 * 1.1, ch.tones, lvl === 1 ? 0.7 : 0.85);
    if (lvl >= 1 && lvl < 4) hat(rig, t, s % 4 === 0 ? 0.75 : 0.4);
    if (lvl === 1 && (s === 0 || s === 8)) kick(rig, t0, 0.75);
    if (lvl >= 2) {
      for (const [st, semis, len] of BASS_PAT) if (s === st && !(lvl === 3 && st >= 14)) {
        const note = semis === -1 ? ch.root + ch.third : ch.root + semis;
        bass(rig, t0 + (st % 2 === 1 ? s16 * 0.17 : 0), s16 * len, note, 0.95);
        if (st === 0 && lvl >= 2) sub(rig, t0, s16 * 2.8, ch.root, 0.75);
      }
      if (at(KICK_PAT, s) || (bar % 2 === 1 && s === 13 && lvl >= 4)) kick(rig, t0, 1);
      if (s === 4 || s === 12) { snare(rig, t0, 0.9); if (s === 12) clap(rig, t0, 0.5); }
    }
    if (lvl === 4) {
      hat(rig, t, s % 4 === 0 ? 0.9 : s % 2 === 0 ? 0.5 : 0.32);
      if (bar % 2 === 1 && s === 14) hat(rig, t, 0.7, true);
      if (bar === 6 && s % 4 === 2) pluck(rig, t, s16 * 1.4, ch.tones[(s >> 2) % 4] + 12, 0.5, 0.4, "triangle"); // a little electric-piano figure over the E-flat bar
    }
    // transitions, one per bar line: a rising sweep over the last beat, and a big drop (kick, open hat, low pad swell) on the first beat of bar 5
    if (bar < 4 && s === 12) riser(rig, t0, 4 * s16, bar === 3 ? 0.9 : 0.4);
    if (bar === 3 && s >= 12) snare(rig, t0, 0.45 + (s - 12) * 0.18);
    if (bar === 4 && s === 0) { kick(rig, t0, 1.2); hat(rig, t0, 0.9, true); }
    // the whistle motif: a foreshadowing note at the end of the intro, the phrase on bar 5 and its answer on bar 9
    if (bar === 3 && s === 8) whistle(rig, t0, 6 * s16, 74, 0.7, 72);
    if (bar === 4 && s === 0) for (const [st, n, len] of WHISTLE_A) whistle(rig, t0 + st * s16, len * s16, n, 0.85);
    if (bar === 8 && s === 0) for (const [st, n, len] of WHISTLE_B) whistle(rig, t0 + st * s16, len * s16, n, 0.85);
  },
};

// ---------------------------------------------------------------- campaign: 100 BPM, E minor, 16 bars
const CAMP_PROG: [number, number[]][] = [[40, [55, 59, 64]], [48, [55, 60, 64]], [43, [55, 59, 62]], [50, [54, 57, 62]]];
const campaign: Track = {
  id: "campaign", title: "Quantum City Drive (campaign)", bpm: 100, bars: 16, kind: "loop", bus: "music", tail: 2.5,
  description: "Steadier and brighter: eighth-note bass, syncopated arpeggio, straight kick; the motif returns in E minor at bar 5 and as a counter-line from bar 9.",
  step(rig, i, t, s16) {
    const bar = Math.floor(i / 16), s = i % 16, [root, ch] = CAMP_PROG[bar % 4];
    if (s === 0) pad(rig, t, 16 * s16, ch, 0.8);
    if (s % 2 === 0) bass(rig, t, s16 * 1.7, s % 8 === 6 ? root + 7 : root, 0.9);
    if (bar >= 1 && at("x.xx.x.xx.x.xx.x", s)) pluck(rig, t, s16 * 0.9, ch[(s >> 1) % 3] + 12, s % 4 === 0 ? 1 : 0.7, 0.35, "triangle");
    if (bar >= 2) {
      if (s % 4 === 0) kick(rig, t, 0.95);
      if (s === 4 || s === 12) clap(rig, t, 0.8);
      if (s % 2 === 0) hat(rig, t, s % 4 === 2 ? 0.8 : 0.5);
    }
    if (bar === 4 && s === 0) motif(rig, MOTIF_E, t, s16, 0.95);
    if (bar === 6 && s === 0) motif(rig, [74, 78, 81, 79, 78], t, s16, 0.95);
    if (bar >= 9 && bar < 15 && s % 4 === 2) pluck(rig, t, s16 * 1.5, ch[(bar + (s >> 2)) % 3] + 24, 0.55, 0.45);
    if (bar === 15 && s === 0) lead(rig, t, 14 * s16, 83, 0.9);
  },
};

// ---------------------------------------------------------------- laboratory ambience: 72 BPM, beatless, 12 bars
const LAB_PROG: [number, number[]][] = [[45, [57, 60, 64, 71]], [41, [53, 57, 60, 64]], [50, [53, 57, 60, 64]], [43, [55, 59, 62, 69]]];
const labRand = (n: number) => { let a = (n * 2654435761) >>> 0; a ^= a >>> 13; a = Math.imul(a, 1597334677) >>> 0; return (a >>> 0) / 4294967296; };
const lab: Track = {
  id: "lab", title: "Cold Room (laboratory ambience)", bpm: 72, bars: 12, kind: "loop", bus: "ambience", tail: 3.2,
  description: "Beatless: wide slow pads, a low hum and a few sparse pentatonic plucks (fixed pseudo-random pattern) for concentration while planning.",
  step(rig, i, t, s16) {
    const bar = Math.floor(i / 16), s = i % 16, [root, ch] = LAB_PROG[Math.floor(bar / 3) % 4];
    if (s === 0 && bar % 3 === 0) { pad(rig, t, 48 * s16, ch, 1.0, 0.8); bass(rig, t, 44 * s16, root, 0.5); }
    if (s % 2 === 0 && labRand(i) < 0.13) pluck(rig, t, s16 * 3, [69, 72, 74, 76, 79, 81][Math.floor(labRand(i + 91) * 6)], 0.6, 0.6);
    if (bar % 6 === 5 && s === 0) riser(rig, t, 14 * s16, 0.35);
    if (bar === 5 && s === 8) pluck(rig, t, s16 * 3, 69, 0.7, 0.6); // a quiet hint of the motif
    if (bar === 5 && s === 12) pluck(rig, t, s16 * 3, 72, 0.7, 0.6);
    if (bar === 6 && s === 0) pluck(rig, t, s16 * 3, 76, 0.7, 0.6);
  },
};

// ---------------------------------------------------------------- final-mission tension: 108 BPM, A minor, 16 bars
const TEN_PROG: [number, number[]][] = [[45, [57, 60, 64]], [45, [57, 60, 64]], [41, [53, 57, 60]], [40, [56, 59, 62]]];
const tension: Track = {
  id: "tension", title: "Blackout Protocol (final mission)", bpm: 108, bars: 16, kind: "loop", bus: "music", tail: 2.5,
  description: "Pulsing eighth-note bass pedal, four-on-the-floor kick, rising arpeggio and a riser every eight bars; the motif appears low and staccato at bar 9.",
  step(rig, i, t, s16) {
    const bar = Math.floor(i / 16), s = i % 16, [root, ch] = TEN_PROG[bar % 4];
    if (s === 0) pad(rig, t, 16 * s16, ch, 0.9, 0.35);
    if (s % 2 === 0) bass(rig, t, s16 * 1.5, root, 1);
    if (bar >= 2) {
      if (s % 4 === 0) kick(rig, t, 1);
      if (s === 4 || s === 12) snare(rig, t, 0.95);
      hat(rig, t, s % 4 === 0 ? 0.8 : s % 2 === 0 ? 0.55 : 0.35);
    }
    if (bar >= 4) pluck(rig, t, s16 * 0.8, ch[s % 3] + 12 + (bar >= 12 && s >= 8 ? 12 : 0), s % 4 === 0 ? 0.9 : 0.6, 0.2);
    if (bar % 8 === 7 && s === 0) riser(rig, t, 16 * s16, 0.9);
    if ((bar === 8 || bar === 10) && MOTIF_STEPS.includes(s)) pluck(rig, t, s16 * 1.2, MOTIF_A[MOTIF_STEPS.indexOf(s)] - 12, 1, 0.3, "sawtooth");
    if (bar === 15 && s === 12) kick(rig, t, 1.1);
  },
};

// ---------------------------------------------------------------- success resolution (cue): 100 BPM, C major, 2 bars
const success: Track = {
  id: "success", title: "Network Restored (success)", bpm: 100, bars: 2, kind: "cue", bus: "music", tail: 3,
  description: "The motif resolved into C major over a bright pad and a rising arpeggio, ending on a held C.",
  step(rig, i, t, s16) {
    const bar = Math.floor(i / 16), s = i % 16;
    if (i === 0) pad(rig, t, 28 * s16, [60, 64, 67, 71], 1, 0.6);
    if (i === 16) pad(rig, t, 16 * s16, [60, 64, 67, 74], 1, 0.7);
    if (bar === 0 && s % 2 === 0) pluck(rig, t, s16 * 1.6, [60, 64, 67, 72, 76, 79, 76, 72][s / 2] + 12, 0.8, 0.4, "triangle");
    if (bar === 0 && s === 0) bass(rig, t, 14 * s16, 36, 0.9);
    if (bar === 0 && s === 0) motif(rig, MOTIF_C, t + 0.0, s16, 0.95);
    if (bar === 1 && s === 0) { lead(rig, t, 14 * s16, 84, 0.9); bass(rig, t, 14 * s16, 36, 0.9); }
  },
};

// ---------------------------------------------------------------- studio sting (cue): 120 BPM, 1 bar
const sting: Track = {
  id: "sting", title: "Studio sting", bpm: 120, bars: 1, kind: "cue", bus: "sfx", tail: 2,
  description: "A rising sweep into a bright minor chord and the first three notes of the motif.",
  step(rig, i, t, s16) {
    if (i === 0) { riser(rig, t, 8 * s16, 0.8); }
    if (i === 8) { pad(rig, t, 6 * s16, [57, 60, 64, 69], 1, 0.7); kick(rig, t, 0.9); bass(rig, t, 6 * s16, 33, 0.9); }
    if (i === 10) lead(rig, t, 2 * s16, 81, 0.8, 0.5);
    if (i === 12) lead(rig, t, 2 * s16, 84, 0.8, 0.5);
    if (i === 14) lead(rig, t, 4 * s16, 88, 0.8, 0.5);
  },
};

export const TRACKS: Record<TrackId, Track> = { menu, campaign, lab, tension, success, sting };
export const trackSeconds = (tr: Track) => (tr.bars * 16 * 60) / tr.bpm / 4;
