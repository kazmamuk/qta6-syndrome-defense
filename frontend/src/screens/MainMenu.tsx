import { useEffect, useState } from "react";
import { CityBackdrop, Icon, Logo } from "../art";
import { ConfirmDialog } from "../components/common";
import { levelInfo, totalXp } from "../progression";
import { useSettings } from "../settings";
import { useGame } from "../store";
import { useUi } from "../ui";
import { warmOverlays } from "./lazy";

/** Title screen. One dominant action; the campaign state is one short line; no installation text and no disclaimers in the way of playing. */
export function MainMenu() {
  const { go, progress, resetCampaign, data, startDemo } = useGame();
  const { open } = useUi();
  const { sfx } = useSettings();
  const xp = totalXp(data, progress), lvl = levelInfo(xp);
  const [confirmNew, setConfirmNew] = useState(false);
  useEffect(() => { warmOverlays(); }, []);
  const done = Object.keys(progress.completed).length;
  const hasSave = done > 0 || Object.keys(progress.failures).length > 0;
  const total = data?.missions.length ?? 29;
  const toMap = () => { sfx("confirm"); go("district_selection"); };
  const newGame = () => { setConfirmNew(false); resetCampaign(); go("district_selection"); };
  return (
    <div className="menu-wrap">
      <CityBackdrop />
      <div className="menu-panel">
        <Logo className="logo" />
        <div className="sub" aria-hidden="true">QUANTUM CRISIS</div>
        <nav className="menu-list" aria-label="Main menu">
          {hasSave
            ? <button className="primary" onClick={toMap}><Icon name="play" /> Continue</button>
            : <button className="primary" onClick={toMap}><Icon name="play" /> Play</button>}
          <button className="demo def-menu" onClick={() => { sfx("confirm"); open("defense"); }}><Icon name="chip" /> Syndrome Defense <small>NEW · real-time decoding vs Union-Find</small></button>
          <button className="demo" onClick={() => { sfx("confirm"); startDemo(); }}><Icon name="star" /> Quick Demo <small>6 missions, guided</small></button>
          {hasSave && <button onClick={() => setConfirmNew(true)}><Icon name="reset" /> New campaign</button>}
          <button onClick={() => open("lab")}><Icon name="chip" /> Circuit Lab <small>drag gates, see the qubits</small></button>
          <button onClick={() => open("sandbox")}><Icon name="flask" /> Sandbox</button>
          <button onClick={() => open("settings")}><Icon name="settings" /> Settings</button>
        </nav>
        <p className="menu-foot muted" role="status">{done} / {total} missions completed{hasSave && data ? ` · Level ${lvl.level} ${lvl.title} · ${xp} XP` : ""}</p>
        <nav className="menu-secondary" aria-label="More">
          <button className="link" onClick={() => open("codex")}>Quantum Codex</button>
          <button className="link" onClick={() => open("codex", "research")}>Research and benchmarks</button>
          <button className="link" onClick={() => open("credits")}>Credits</button>
        </nav>
      </div>
      {confirmNew && (
        <ConfirmDialog title="Start a new campaign?" danger confirm="Erase progress and start" onCancel={() => setConfirmNew(false)} onConfirm={newGame}
          body={<p>This replaces your saved campaign ({done} completed missions). Your settings and Quick Demo progress are kept.</p>} />
      )}
    </div>
  );
}
