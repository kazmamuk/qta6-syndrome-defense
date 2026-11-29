import { useEffect, useState } from "react";
import { CityBackdrop, Icon, Logo } from "../art";
import { ConfirmDialog } from "../components/common";
import { nextRegion, totalStars, useNav } from "../nav";
import { useSettings } from "../settings";
import { useUi } from "../ui";
import { warmOverlays } from "./lazy";

/** Title screen. One dominant action (the campaign); Endless mode, the Quick Demo and the Circuit Lab below it. */
export function MainMenu() {
  const { go, progress, resetCampaign } = useNav();
  const { open } = useUi();
  const { sfx } = useSettings();
  const [confirmNew, setConfirmNew] = useState(false);
  useEffect(() => { warmOverlays(); }, []);
  const stars = totalStars(progress);
  const hasSave = stars > 0;
  const done = nextRegion(progress) === null && hasSave;
  const toMap = () => { sfx("confirm"); go({ kind: "map" }); };
  return (
    <div className="menu-wrap">
      <CityBackdrop />
      <div className="menu-panel">
        <Logo className="logo" />
        <div className="sub" aria-hidden="true">SYNDROME DEFENSE</div>
        <nav className="menu-list" aria-label="Main menu">
          <button className="primary" onClick={toMap}><Icon name="play" /> {hasSave ? "Continue campaign" : "Play campaign"}</button>
          <button className="demo" onClick={() => { sfx("confirm"); go({ kind: "demo" }); }}><Icon name="star" /> Quick Demo <small>3-minute guided tour</small></button>
          <button className="demo def-menu" onClick={() => { sfx("confirm"); go({ kind: "play", mission: "arcade" }); }}><Icon name="chip" /> Endless mode <small>8 waves, Easy / Normal / Expert</small></button>
          {hasSave && <button onClick={() => setConfirmNew(true)}><Icon name="reset" /> New campaign</button>}
          <button onClick={() => open("lab")}><Icon name="chip" /> Circuit Lab <small>drag gates, see the qubits</small></button>
          <button onClick={() => open("settings")}><Icon name="settings" /> Settings</button>
        </nav>
        <p className="menu-foot muted" role="status">{done ? "Campaign complete" : `${stars} / 18 stars`}</p>
        <nav className="menu-secondary" aria-label="More">
          <button className="link" onClick={() => open("codex")}>Quantum Codex</button>
          <button className="link" onClick={() => open("credits")}>Credits</button>
        </nav>
      </div>
      {confirmNew && (
        <ConfirmDialog title="Start a new campaign?" danger confirm="Erase progress and start" onCancel={() => setConfirmNew(false)} onConfirm={() => { setConfirmNew(false); resetCampaign(); go({ kind: "map" }); }}
          body={<p>This erases your stars and best scores ({stars} stars). Your settings are kept.</p>} />
      )}
    </div>
  );
}
