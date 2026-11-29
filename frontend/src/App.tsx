import { Icon } from "./art";
import { Opening } from "./screens/Opening";
import { MainMenu } from "./screens/MainMenu";
import { MapScreen } from "./screens/MapScreen";
import { SettingsProvider, useSettings } from "./settings";
import { NavProvider, useNav, type Screen as NavScreen } from "./nav";
import { UiProvider, useUi } from "./ui";
import { CircuitLab, Codex, Credits, Defense, DemoTour, SettingsScreen } from "./screens/lazy";
import { useEffect } from "react";
import { ErrorBoundary } from "./components/ErrorBoundary";

// The game is Syndrome Defense: a six-district campaign on the city map, an Endless arcade mode and a guided Quick Demo. The Codex, Settings,
// Credits and Circuit Lab are overlays; they and the game screen load on demand (src/screens/lazy.tsx). KaTeX has its own lazy chunk (src/math).

function Screen() {
  const { screen, go } = useNav();
  switch (screen.kind) {
    case "menu": return <MainMenu />;
    case "map": return <MapScreen />;
    case "play": return <Defense key={screen.mission} mission={screen.mission} onExit={() => go(screen.mission === "arcade" ? { kind: "menu" } : { kind: "map", focus: screen.mission })} />;
    case "demo": return <DemoTour onExit={() => go({ kind: "menu" })} />;
  }
}

const SCREEN_TITLE: Record<NavScreen["kind"], string> = { menu: "Main menu", map: "City map", play: "Syndrome Defense", demo: "Quick Demo" };
const OVERLAY_TITLE: Record<string, string> = { codex: "Quantum Codex", settings: "Settings", credits: "Credits", lab: "Circuit Lab" };

function Shell() {
  const { screen, go } = useNav();
  const { overlay, open, introActive, finishIntro, previewTrack, close } = useUi();
  const { settings, update, sfx, unlockAudio, setMusic } = useSettings();
  // background music follows the screen (nothing plays while sound is off). One track at a time, cross-faded. During the opening the Opening itself
  // owns the music; when it ends the menu simply keeps playing the same track.
  useEffect(() => {
    if (introActive) return;
    const track = screen.kind === "menu" ? "menu" : screen.kind === "play" && screen.mission === "nexus_central" ? "tension" : screen.kind === "play" ? "lab" : "campaign";
    setMusic(previewTrack ?? track);
  }, [introActive, screen, previewTrack, setMusic]);
  const mute = async () => { const muted = !settings.muted; update({ muted }); if (!muted) { await unlockAudio(); window.setTimeout(() => sfx("confirm"), 40); } };
  const playing = screen.kind === "play" || screen.kind === "demo";
  return (
    <div className="app" data-opening={introActive ? "" : undefined}>
      <a className="skip-link" href="#main" tabIndex={introActive ? -1 : 0}>Skip to content</a>
      {introActive && <ErrorBoundary fallback={null} onError={finishIntro}><Opening onDone={finishIntro} /></ErrorBoundary>}
      <header className="topbar" inert={introActive}>
        <button className="brand" onClick={() => { close(); go({ kind: "menu" }); }} aria-label="QTA6 — main menu">QTA6</button>
        <span className="tagline">quantum error detection · mitigation · correction</span>
        <span className="spacer" />
        <button className="small ghost" onClick={() => { close(); go(screen.kind === "map" ? { kind: "menu" } : { kind: "map" }); }} hidden={playing}><Icon name="map" /> {screen.kind === "map" ? "Menu" : "Map"}</button>
        <button className="small ghost" onClick={() => open("codex")} aria-label="Open the Quantum Codex"><Icon name="book" /></button>
        <button className="small ghost" onClick={() => open("settings")} aria-label="Open settings"><Icon name="settings" /></button>
        <button className="small ghost" role="switch" aria-checked={!settings.muted} onClick={() => void mute()} aria-label="Sound effects and music"><Icon name={settings.muted ? "mute" : "volume"} /></button>
      </header>
      <main id="main" className={screen.kind === "menu" && !overlay ? "" : "page"} tabIndex={-1} inert={introActive}>
        <h1 className="sr-only">QTA6 — Quantum City: {overlay ? OVERLAY_TITLE[overlay] : SCREEN_TITLE[screen.kind]}</h1>
        {/* the underlying screen stays mounted while an overlay is open, so a running game is not lost (it pauses itself) */}
        <div hidden={!!overlay}><Screen /></div>
        {overlay === "codex" && <Codex onClose={close} />}
        {overlay === "settings" && <SettingsScreen onClose={close} />}
        {overlay === "credits" && <Credits onClose={close} />}
        {overlay === "lab" && <CircuitLab onClose={close} />}
      </main>
      <footer className="center muted small site-foot" inert={introActive}>
        Science fiction with real simulations: the noise is synthetic, and every number in Syndrome Defense is computed live in your browser. <button className="link" onClick={() => open("credits")}>About and credits</button>
      </footer>
    </div>
  );
}

export default function App({ skipIntro, initial }: { skipIntro?: boolean; initial?: NavScreen }) {
  return (
    <SettingsProvider>
      <UiProvider skipIntro={skipIntro}>
        <ErrorBoundary><NavProvider initial={initial}><Shell /></NavProvider></ErrorBoundary>
      </UiProvider>
    </SettingsProvider>
  );
}
