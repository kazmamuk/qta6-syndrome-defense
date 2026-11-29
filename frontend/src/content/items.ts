// Player-facing text for the campaign tools (shop, inventory, map card, mission briefing). Plain words first; `real` is the science behind it.
import { REGION_ORDER, MISSIONS, type ItemId, type RegionId } from "../defense/campaign";

export interface ItemText {
  /** full name (shop, briefing) */
  name: string;
  /** short name for the 3-slot inventory bar */
  short: string;
  icon: string;
  /** what it does, one short line */
  what: string;
  /** the real technique behind it */
  real: string;
}

export const ITEM_TEXT: Record<ItemId, ItemText> = {
  hint: { name: "Decoder hint", short: "Hint", icon: "?", what: "Circles the qubits the computer would fix right now.", real: "A decoder suggestion (Union-Find)." },
  sentinel: { name: "Sentinel", short: "Sentinel", icon: "◉", what: "Put it on a qubit. It flashes when that qubit is hit. Lasts the wave.", real: "An error alarm on one qubit, inspired by heralded (erasure) detection." },
  discard: { name: "Discard & retry", short: "Discard", icon: "⨯", what: "Throw away the play since the last check and start again. No heart lost.", real: "Post-selection: throw away suspect runs and retry, at the cost of extra time." },
  remeasure: { name: "Re-measure", short: "Re-measure", icon: "↻", what: "Measure again. Glitches (fake or missing lights) disappear for 2 rounds.", real: "Repeated measurement beats readout errors." },
  shield: { name: "Decoupling shield", short: "Shield", icon: "◇", what: "Phase flips (pink) happen half as often for 6 rounds.", real: "Dynamical decoupling: echo pulses suppress slow dephasing." },
  calibrate: { name: "Calibrate", short: "Calibrate", icon: "⚙", what: "Finds this wave's hot qubit and retunes it, so it stops making extra errors.", real: "Recalibration finds and retunes a drifting or defective qubit." },
  reset: { name: "Reset", short: "Reset", icon: "⏻", what: "Brings a leaked (grey) qubit back. You still fix any lights it left.", real: "Reset or leakage-reduction operations remove leakage." },
};

/** tools that a district adds to the shop (not sold in the district before it) */
export function newTools(id: RegionId): ItemId[] {
  const i = REGION_ORDER.indexOf(id);
  const before = i > 0 ? MISSIONS[REGION_ORDER[i - 1]].shop : [];
  return MISSIONS[id].shop.filter((it) => !before.includes(it));
}
