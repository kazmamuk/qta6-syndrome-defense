// Inventory bar (in play) and shop (between waves) of the Syndrome Defense campaign.
import { INVENTORY_SLOTS, ITEM_PRICE, MAX_SENTINELS, type ItemId } from "../../defense/campaign";
import { canBuy, canUse, typesOf, type DefenseState } from "../../defense/game";
import { ITEM_TEXT } from "../../content/items";

export { ITEM_TEXT };

/** why an item cannot be used right now (short, plain), or null if it can */
export function blockedReason(s: DefenseState, item: ItemId): string | null {
  if (canUse(s, item)) return null;
  if (s.phase === "checkpoint") return "Wait for the check";
  if (s.phase !== "running") return "Use it during play";
  if (s.tick === 0 && (item === "hint" || item === "remeasure" || item === "discard")) return "Wait for the first round";
  switch (item) {
    case "sentinel": return `All ${MAX_SENTINELS} placed`;
    case "remeasure": return s.mission.readout > 0 ? "Lights are true now" : "No fake lights here";
    case "shield": return s.mech.shield > 0 ? "Already on" : !typesOf(s).includes("Z") ? "No pink errors yet" : "Not now";
    case "calibrate": return s.mission.hot > 0 ? "Done this wave" : "No hot qubit here";
    case "reset": return "No grey qubit";
    default: return "Not now";
  }
}

const sellPrice = (it: ItemId) => Math.floor(ITEM_PRICE[it] / 2);

export function Inventory({ s, armed, onUse }: { s: DefenseState; armed: number | null; onUse: (slot: number) => void }) {
  if (!s.mission.shop.length && !s.items.length) return null;
  return (
    <div className="def-inv-wrap">
      <div className="def-inv" role="group" aria-label="Your tools (keys 1, 2, 3)">
        {Array.from({ length: INVENTORY_SLOTS }, (_, k) => {
          const it = s.items[k];
          if (!it) return <div key={k} className="def-slot empty" aria-label={`Slot ${k + 1}: empty`}><kbd>{k + 1}</kbd><span className="def-slot-ico" aria-hidden="true" /><span className="def-slot-name">Empty</span></div>;
          const why = blockedReason(s, it), on = armed === k;
          return (
            <button key={k} className={`def-slot ${on ? "armed" : ""}`} disabled={!!why} aria-pressed={on} onClick={() => onUse(k)}
              aria-label={`${k + 1} ${ITEM_TEXT[it].icon} ${ITEM_TEXT[it].short} ${on ? "Pick a qubit" : why ?? "Ready"}. ${ITEM_TEXT[it].name}: ${ITEM_TEXT[it].what}`} title={ITEM_TEXT[it].what}>
              <kbd>{k + 1}</kbd>{" "}
              <span className="def-slot-ico" aria-hidden="true">{ITEM_TEXT[it].icon}</span>{" "}
              <span className="def-slot-name">{ITEM_TEXT[it].short}</span>{" "}
              <span className="def-slot-why">{on ? "Pick a qubit" : why ?? "Ready"}</span>
            </button>
          );
        })}
      </div>
      {armed !== null && <p className="def-armed" role="status"><span className="def-armed-dot" aria-hidden="true" />Click a qubit to place the sentinel. <kbd>Esc</kbd> cancels.</p>}
    </div>
  );
}

export function Shop({ s, onBuy, onSell }: { s: DefenseState; onBuy: (item: ItemId) => void; onSell: (slot: number) => void }) {
  if (!s.mission.shop.length) return null;
  const full = s.items.length >= INVENTORY_SLOTS;
  return (
    <section className="def-shop" aria-label="Shop">
      <div className="def-shop-head">
        <h4>Shop</h4>
        <span className="chip def-credits" aria-live="polite">You have <strong>{s.credits}</strong> credits</span>
      </div>
      <p className="muted small def-shop-note">Earn credits at every check you pass. Your bag holds {INVENTORY_SLOTS} tools.</p>
      <ul className="def-shop-list">
        {s.mission.shop.map((it) => {
          const ok = canBuy(s, it), price = ITEM_PRICE[it];
          const why = ok ? null : full ? "Bag full" : s.credits < price ? `Need ${price - s.credits} more` : null;
          return (
            <li key={it} className={`def-shop-item ${ok ? "" : "off"}`} title={ITEM_TEXT[it].real}>
              <span className="def-shop-ico" aria-hidden="true">{ITEM_TEXT[it].icon}</span>
              <span className="def-shop-text"><strong>{ITEM_TEXT[it].name}</strong><span className="small">{ITEM_TEXT[it].what}</span></span>
              <span className="def-shop-buy">
                <button className="small" disabled={!ok} onClick={() => onBuy(it)} aria-label={`Buy · ${price}: ${ITEM_TEXT[it].name} for ${price} credits${why ? ` (${why})` : ""}`}>Buy · {price}</button>
                {why && <span className="def-shop-why">{why}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="def-bag" role="group" aria-label="Your bag">
        <span className="def-bag-label small">Your bag {s.items.length} / {INVENTORY_SLOTS}{full ? " · full: sell a tool to make room" : ""}</span>
        <ul className="def-bag-slots">
          {Array.from({ length: INVENTORY_SLOTS }, (_, k) => {
            const it = s.items[k];
            return it ? (
              <li key={k} className="def-bag-slot">
                <span className="def-shop-ico" aria-hidden="true">{ITEM_TEXT[it].icon}</span>
                <span className="def-bag-name">{ITEM_TEXT[it].short}</span>
                <button className="small ghost" onClick={() => onSell(k)} aria-label={`Sell +${sellPrice(it)}: ${ITEM_TEXT[it].name} for ${sellPrice(it)} credits`}>Sell +{sellPrice(it)}</button>
              </li>
            ) : <li key={k} className="def-bag-slot empty"><span className="muted small">Empty slot</span></li>;
          })}
        </ul>
      </div>
    </section>
  );
}
