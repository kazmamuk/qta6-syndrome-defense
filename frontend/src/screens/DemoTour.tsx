import { Panel } from "../components/common";

/** Quick Demo: a guided tour of Syndrome Defense for the jury (placeholder until the tour is built). */
export function DemoTour({ onExit }: { onExit: () => void }) {
  return (
    <div>
      <div className="row"><button onClick={onExit}>← Menu</button><h2 style={{ margin: 0 }}>Quick Demo</h2></div>
      <Panel><p>The guided tour is being built.</p></Panel>
    </div>
  );
}
