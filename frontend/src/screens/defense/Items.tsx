// Inventory bar (in play) and shop (between waves) of the Syndrome Defense campaign.
import { INVENTORY_SLOTS, ITEM_PRICE, type ItemId } from "../../defense/campaign";
import { canBuy, canUse, type DefenseState } from "../../defense/game";

export const ITEM_TEXT: Record<ItemId, { name: string; icon: string; what: string; real: string }> = {
  hint: { name: "Decoder hint", icon: "?", what: "Rings the qubits the computer would fix for the lights you see now.", real: "A decoder suggestion (Union-Find)." },
  sentinel: { name: "Sentinel", icon: "◉", what: "Put it on a qubit: it flashes the moment that qubit is hit. Lasts the whole wave.", real: "A flag qubit: an extra check that watches one spot." },
  discard: { name: "Discard round", icon: "⨯", what: "Throw this round away and start it again. Nothing is judged, no heart lost.", real: "Post-selection: keep only runs without an alarm." },
  remeasure: { name: "Re-measure", icon: "↻", what: "Measure again: fake lights disappear for 2 rounds.", real: "Repeated syndrome measurement against readout errors." },
  shield: { name: "Decoupling shield", icon: "◇", what: "Phase flips (pink) happen half as often for one round of 6 ticks.", real: "Dynamical decoupling suppresses dephasing." },
  calibrate: { name: "Calibrate", icon: "⚙", what: "Finds the hot qubit of this wave and repairs it.", real: "Device calibration finds and retunes a bad qubit." },
  reset: { name: "Reset", icon: "⏻", what: "Brings a leaked (grey) qubit back into the code.", real: "A leakage-reduction / reset operation." },
};

/** why an item cannot be used right now (short), or null if it can */
export function blockedReason(s: DefenseState, item: ItemId): string | null {
  if (canUse(s, item)) return null;
  if (s.phase !== "running") return "only during a round";
  switch (item) {
    case "sentinel": return "all sentinels placed";
    case "remeasure": return s.mission.readout > 0 ? "already clear" : "no fake lights here";
    case "shield": return s.mech.shield > 0 ? "already active" : "no phase flips now";
    case "calibrate": return "already calibrated";
    case "reset": return "no leaked qubit";
    default: return "not now";
  }
}

export function Inventory({ s, armed, onUse }: { s: DefenseState; armed: number | null; onUse: (slot: number) => void }) {
  if (!s.mission.shop.length && !s.items.length) return null;
  return (
    <div className="def-inv" role="group" aria-label="Your tools (keys 1, 2, 3)">
      {Array.from({ length: INVENTORY_SLOTS }, (_, k) => {
        const it = s.items[k];
        if (!it) return <div key={k} className="def-slot empty" aria-label={`Slot ${k + 1}: empty`}><kbd>{k + 1}</kbd><span className="muted small">empty</span></div>;
        const why = blockedReason(s, it);
        return (
          <button key={k} className={`def-slot ${armed === k ? "armed" : ""}`} disabled={!!why} aria-pressed={armed === k} onClick={() => onUse(k)}
            aria-label={`Slot ${k + 1}: ${ITEM_TEXT[it].name}. ${ITEM_TEXT[it].what}${why ? ` Not available: ${why}.` : ""}`} title={ITEM_TEXT[it].what}>
            <kbd>{k + 1}</kbd><span className="def-slot-ico" aria-hidden="true">{ITEM_TEXT[it].icon}</span><span className="def-slot-name">{ITEM_TEXT[it].name}</span>
            {why && <span className="def-slot-why small">{why}</span>}
          </button>
        );
      })}
      {armed !== null && <p className="def-armed small" role="status">Click a qubit to place the sentinel (Esc to cancel).</p>}
    </div>
  );
}

export function Shop({ s, onBuy, onSell }: { s: DefenseState; onBuy: (item: ItemId) => void; onSell: (slot: number) => void }) {
  if (!s.mission.shop.length) return null;
  const full = s.items.length >= INVENTORY_SLOTS;
  return (
    <section className="def-shop" aria-label="Shop">
      <div className="row spread"><h4>Shop</h4><span className="chip">{s.credits} credits</span></div>
      <p className="muted small">You earn credits at every check you survive. You can carry {INVENTORY_SLOTS} tools.{full ? " Your bag is full: sell one to buy another." : ""}</p>
      <ul className="def-shop-list">
        {s.mission.shop.map((it) => (
          <li key={it} className="def-shop-item">
            <span className="def-slot-ico" aria-hidden="true">{ITEM_TEXT[it].icon}</span>
            <span className="def-shop-text"><strong>{ITEM_TEXT[it].name}</strong><span className="small">{ITEM_TEXT[it].what}</span><span className="muted small">{ITEM_TEXT[it].real}</span></span>
            <button className="small" disabled={!canBuy(s, it)} onClick={() => onBuy(it)} aria-label={`Buy ${ITEM_TEXT[it].name} for ${ITEM_PRICE[it]} credits`}>{ITEM_PRICE[it]} cr</button>
          </li>
        ))}
      </ul>
      {s.items.length > 0 && (
        <div className="def-bag" role="group" aria-label="Your bag">
          <span className="small">Your bag:</span>
          {s.items.map((it, k) => <button key={k} className="small ghost" onClick={() => onSell(k)} aria-label={`Sell ${ITEM_TEXT[it].name} for ${Math.floor(ITEM_PRICE[it] / 2)} credits`}>{ITEM_TEXT[it].icon} {ITEM_TEXT[it].name} · sell {Math.floor(ITEM_PRICE[it] / 2)}</button>)}
        </div>
      )}
    </section>
  );
}
