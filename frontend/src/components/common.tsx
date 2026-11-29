import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "../art";
import { ScientificText } from "../math";

export function Panel({ title, children, accent, className = "" }: { title?: string; children: ReactNode; accent?: "pink" | "cyan" | "purple" | "orange" | "success" | "failure" | "warning"; className?: string }) {
  return (
    <section className={`panel ${accent ? `accent-${accent}` : ""} ${className}`}>
      {title && <h3>{title}</h3>}
      {children}
    </section>
  );
}

/** A labelled number. `label` may contain `$LaTeX$` (rendered by KaTeX); `hint` is a plain-text tooltip and is also exposed to assistive technology. */
export function Metric({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: "good" | "warn" | "bad" }) {
  return (
    <div className={`metric ${tone ?? ""}`} title={hint}>
      <div className="mv">{value}</div>
      <div className="ml">{label.includes("$") ? <ScientificText text={label} /> : label}{hint && <span className="sr-only"> ({hint})</span>}</div>
    </div>
  );
}

/** Level 2 of the information architecture: everything the default (Game) view hides. Native <details>, so it is keyboard- and screen-reader-operable. */
export function Details({ title = "Advanced Scientific Details", children, open, className = "" }: { title?: string; children: ReactNode; open?: boolean; className?: string }) {
  return (
    <details className={`sci-details ${className}`} open={open}>
      <summary>{title}</summary>
      <div className="sci-body">{children}</div>
    </details>
  );
}

/** One short sentence under a result: what it means for the player. */
export function OneLine({ children }: { children: ReactNode }) { return <p className="oneline">{children}</p>; }

export const f3 = (x: number | null | undefined, n = 3) => (x === null || x === undefined || Number.isNaN(x) ? "n/a" : x.toFixed(n));


/** Modal dialog with focus management: focus moves in, Tab is trapped, Escape closes, focus returns to the opener. */
export function Dialog({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const focusables = () => Array.from(ref.current?.querySelectorAll<HTMLElement>("button,[href],input,select,textarea,[tabindex]:not([tabindex='-1'])") ?? []).filter((e) => !e.hasAttribute("disabled"));
    (focusables()[0] ?? ref.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
      if (e.key !== "Tab") return;
      const f = focusables();
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("keydown", onKey, true); opener?.focus?.(); };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}>
        <h2 id={id}>{title}</h2>
        {children}
        {actions && <div className="row" style={{ justifyContent: "flex-end" }}>{actions}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, body, confirm, cancel = "Cancel", onConfirm, onCancel, danger }: { title: string; body: ReactNode; confirm: string; cancel?: string; onConfirm: () => void; onCancel: () => void; danger?: boolean }) {
  return (
    <Dialog title={title} onClose={onCancel} actions={<><button onClick={onCancel}>{cancel}</button><button className={danger ? "danger" : "primary"} onClick={onConfirm}>{confirm}</button></>}>
      <div>{body}</div>
    </Dialog>
  );
}
