import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Icon, Logo } from "../art";
import { PHYSICISTS, PhysicistBackdrop, PhysicistPortrait, PosterMath, type Physicist } from "../art/physicists";
import { StudioLogo } from "../art/StudioLogo";
import { whenMathReady } from "../math";
import { useSettings } from "../settings";
import { useGame } from "../store";
import { preloadScreens } from "./lazy";

/** The one opening sequence: a black screen, the GTU QOS GAMES studio logo (5 s including its fade-in and fade-out), then four illustrated posters of the
 *  physicists whose ideas the game is built on, one bar of the soundtrack each (90 BPM: 2.67 s), and finally the main menu, which opens by itself once the
 *  game is ready. It starts at once (no click wall), is silent until the player turns sound on, and can be skipped at any moment (any key, tap or click,
 *  or the Skip button). Reduced motion keeps the same order with still screens: the studio card for 2.2 s and 1.3 s per physicist, without camera moves.
 *
 *  The loading bar has four equal segments, one per physicist (0-25-50-75-100 %). Its percentage is the progress of this sequence; it is NOT a byte
 *  count. The real loading (data, fonts, lazy screens, mathematics renderer) runs in parallel from the first frame, and the menu is opened only when all
 *  of it has finished: if the sequence reaches 100 % first, the bar says so ("preparing the game") and shows the real number of finished tasks. */
export const OPENING_BPM = 90;
export const BAR_SECONDS = (60 / OPENING_BPM) * 4;
export const STUDIO_SECONDS = 5;
export const STUDIO_REDUCED_S = 2.2;
export const REDUCED_CARD_S = 1.3;
export const OPENING_SCENES = PHYSICISTS.map((p, i) => ({ id: p.id, from: STUDIO_SECONDS + i * BAR_SECONDS, to: STUDIO_SECONDS + (i + 1) * BAR_SECONDS }));
export const OPENING_DURATION = STUDIO_SECONDS + PHYSICISTS.length * BAR_SECONDS;
const FINAL_WAIT_S = 12; // at most this long at 100 % if the game is still loading; the indicator then keeps showing the real state
const FADE_S = 0.6;
const END_HOLD_S = 0.3; // the full bar stays visible for this long before the menu opens
const NON_SKIP_KEYS = new Set(["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock"]); // Tab must stay free to reach the buttons

/** Real loading progress: the four things the game needs before the menu is fully ready, each reported when it has actually finished.
 *  Nothing here is a timer or an estimate; the count moves only when one of them completes. */
export function useLoadProgress(): { done: number; total: number; ready: boolean } {
  const { data } = useGame();
  const [fonts, setFonts] = useState(() => typeof document === "undefined" || !(document as unknown as { fonts?: unknown }).fonts);
  const [screens, setScreens] = useState(false);
  const [math, setMath] = useState(false);
  useEffect(() => {
    let live = true;
    const f = (document as unknown as { fonts?: { ready: Promise<unknown> } }).fonts;
    if (f) void f.ready.then(() => live && setFonts(true), () => live && setFonts(true));
    const w = window as unknown as { requestIdleCallback?: (fn: () => void) => number };
    const start = () => {
      void preloadScreens().then(() => live && setScreens(true), () => live && setScreens(true)); // a failed chunk must not block the menu: it loads on demand
      void whenMathReady().then(() => live && setMath(true));
    };
    if (w.requestIdleCallback) w.requestIdleCallback(start); else window.setTimeout(start, 60); // after the first frame has painted
    return () => { live = false; };
  }, []);
  const done = [data !== null, fonts, screens, math].filter(Boolean).length;
  return { done, total: 4, ready: done === 4 };
}

const Poster = memo(function Poster({ p, index, state, reduced }: { p: Physicist; index: number; state: "idle" | "active" | "leaving" | "done"; reduced: boolean }) {
  return (
    <section className="poster" data-state={state} data-id={p.id} data-index={index} data-reduced={reduced ? "" : undefined} style={{ ["--accent" as string]: p.accent }} aria-label={`${p.name}: ${p.subtitle}`}>
      <div className="poster-bg"><div className="poster-stage"><PhysicistBackdrop id={p.id} /><PosterMath id={p.id} /></div></div>
      <div className="poster-shade" />
      <div className="poster-fig"><PhysicistPortrait id={p.id} /></div>
      <div className="poster-title">
        <p className="pt-name" data-long={p.name.length > 14 ? "" : undefined}>{p.name}</p>
        <p className="pt-sub">{p.subtitle}</p>
        <p className="pt-years">{p.years}</p>
      </div>
    </section>
  );
});

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function Opening({ onDone }: { onDone: () => void }) {
  const { reducedMotion, settings, update, unlockAudio, audio } = useSettings();
  const progress = useLoadProgress();
  const [t, setT] = useState(0);
  const [holding, setHolding] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const done = useRef(false);
  const elapsed = useRef(0);
  const readyRef = useRef(progress.ready);
  readyRef.current = progress.ready;
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;
  const finish = useCallback(() => { if (done.current) return; done.current = true; onDone(); }, [onDone]);

  const studioLen = reducedMotion ? STUDIO_REDUCED_S : STUDIO_SECONDS;
  const len = reducedMotion ? REDUCED_CARD_S : BAR_SECONDS;
  const studioRef = useRef(studioLen);
  studioRef.current = studioLen;

  /** Join the soundtrack at the bar line that matches the poster on screen, so that every bar change lands on a new physicist. During the studio logo the
   *  music is scheduled to begin exactly when the first poster appears. */
  const joinMusic = useCallback(() => {
    const e = elapsed.current - studioRef.current; // seconds since the first poster appeared (negative during the studio logo)
    if (reducedRef.current) { audio.setMusic("menu", { bar: 0, delay: Math.max(0.05, -e) }); return; }
    if (e < 0.25) { audio.setMusic("menu", { bar: 0, delay: Math.max(0.1, -e + 0.05) }); return; }
    const next = Math.min(OPENING_SCENES.length, Math.floor(e / BAR_SECONDS) + 1); // 4 = the first bar of the loop
    audio.setMusic("menu", { bar: next, delay: Math.max(0.02, next * BAR_SECONDS - e) });
  }, [audio]);

  // Sound is opt-in: a browser only starts audio after a user gesture, so the opening never tries to autoplay. The button unlocks the engine
  // and joins the music at the next bar line; pressing it again mutes (the engine fades the master gain and stops the scheduler).
  const toggleSound = async () => {
    if (soundOn) { update({ muted: true }); setSoundOn(false); return; }
    update({ muted: false });
    const ok = await unlockAudio();
    audio.apply({ ...settings, muted: false });
    setSoundOn(ok);
    if (ok) joinMusic();
  };
  useEffect(() => { // replaying the opening with sound already on: the music starts with the first poster
    if (!settings.muted && audio.state === "running") { setSoundOn(true); joinMusic(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // clock: requestAnimationFrame, throttled to ~15 state updates/s; cancelled on unmount
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0, lastTick = -1, endAt = -1;
    const total = studioLen + PHYSICISTS.length * len;
    const loop = () => {
      const s = Math.max(0, (performance.now() - t0) / 1000); // one clock for everything (the rAF timestamp can use another origin)
      elapsed.current = s;
      const tick = Math.floor(s * 15);
      if (tick !== lastTick) { lastTick = tick; setT(s); }
      if (s >= total) {
        if (endAt < 0) { endAt = s; setT(s); } // the bar and the percentage show the end of the sequence (100 %) for a moment, even though state updates are throttled
        if (s >= endAt + END_HOLD_S) {
          if (readyRef.current || s >= total + FINAL_WAIT_S) { finish(); return; }
          setHolding(true);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [studioLen, len, finish]);

  // skip: Escape / Enter / Space / any letter key and any pointer press, except on the opening's own controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (!NON_SKIP_KEYS.has(e.key) && !(e.target as Element | null)?.closest?.("[data-opening-ui]")) finish(); };
    const onPtr = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.("[data-opening-ui]")) finish(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPtr);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onPtr); };
  }, [finish]);

  const n = PHYSICISTS.length;
  const inStudio = t < studioLen;
  const pt = Math.max(0, t - studioLen); // seconds since the first poster appeared
  const index = Math.max(0, Math.min(n - 1, Math.floor(pt / len)));
  const sinceStart = pt - index * len;
  const showPrev = !reducedMotion && !inStudio && index > 0 && sinceStart < FADE_S;
  const cur = PHYSICISTS[index];
  const mountAt = reducedMotion ? 1 : 3.4;
  const percent = inStudio ? 0 : Math.round(100 * clamp01(pt / (n * len)));
  const segment = (i: number) => clamp01((pt - i * len) / len);
  const label = holding ? "Preparing the game…" : "Loading...";
  return (
    <div className="opening" role="dialog" aria-modal="true" aria-label="Opening sequence — press any key or tap to skip" data-scene={inStudio ? "studio" : cur.id} data-index={inStudio ? -1 : index} data-reduced={reducedMotion ? "" : undefined}>
      {inStudio && <section className="studio" aria-label="GTU QOS GAMES presents" data-reduced={reducedMotion ? "" : undefined}><StudioLogo className="studio-logo" /></section>}
      {/* All four posters are mounted once, late in the studio screen (when its fade-ins are over), and then only change state: their drawings and typeset formulas are
          rendered while nothing else is happening, so a poster change costs a style change and a paint, not a few hundred formula renders on a slow device */}
      {t >= mountAt && PHYSICISTS.map((p, i) => <Poster key={p.id} p={p} index={i} reduced={reducedMotion}
        state={inStudio ? "idle" : i === index ? "active" : showPrev && i === index - 1 ? "leaving" : i < index ? "done" : "idle"} />)}
      <p className="sr-only" role="status">{inStudio ? "GTU QOS GAMES presents" : `${cur.name}: ${cur.subtitle}`}</p>
      {!inStudio && (
        <>
          <div className="opening-ui" data-opening-ui>
            <button className="ghost small" onClick={() => void toggleSound()} aria-pressed={soundOn} aria-label={soundOn ? "Mute sound" : "Turn sound on"}><Icon name={soundOn ? "volume" : "mute"} /> {soundOn ? "Mute" : "Turn sound on"}</button>
            {soundOn && <input className="opening-volume" type="range" min={0} max={1} step={0.05} value={settings.master} aria-label="Volume" onChange={(e) => update({ master: Number(e.target.value) })} />}
            <button className="ghost small" onClick={finish} aria-label="Skip opening"><Icon name="skip" /> Skip</button>
          </div>
          <div className="opening-foot">
            <div className="loadrow">
              <Logo className="opening-logo" />
              <p className="opening-hint">Press any key or tap to skip</p>
              <span className="loadtext" data-state={holding ? "waiting" : "loading"}>{label}</span>
              <span className="loadpct" aria-hidden="true">{holding ? `${progress.done}/${progress.total}` : `${percent}%`}</span>
            </div>
            <div className="loadseg" role="progressbar" aria-label="Loading the game" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={holding ? `Preparing the game: ${progress.done} of ${progress.total} resources ready` : `${percent} percent`} data-state={progress.ready ? "ready" : holding ? "waiting" : "loading"} data-tasks={`${progress.done}/${progress.total}`}>
              {[0, 1, 2, 3].map((i) => <span key={i} className="seg" data-full={segment(i) >= 1 ? "" : undefined}><i style={{ transform: `scaleX(${segment(i)})` }} /></span>)}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
