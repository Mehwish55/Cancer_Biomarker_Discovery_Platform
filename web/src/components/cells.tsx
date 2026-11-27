// Inline micro-visualisations for table cells.
import { Value } from "../lib/data";
import { sci } from "../lib/format";

export function InBar({ v, lo = 0, hi = 1, digits = 3, color }: { v: Value; lo?: number; hi?: number; digits?: number; color?: string }) {
  if (v === null || typeof v !== "number") return <>—</>;
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  return (
    <span className="inbar">
      <span className="num">{v.toFixed(digits)}</span>
      <span className="track"><i style={{ width: `${t * 100}%`, background: color }} /></span>
    </span>
  );
}

export function Diverge({ v, max }: { v: Value; max: number }) {
  if (v === null || typeof v !== "number") return <>—</>;
  const t = Math.min(1, Math.abs(v) / max);
  return (
    <span className="inbar">
      <span className="diverge">
        <span style={{ display: "flex", justifyContent: "flex-end" }}>{v < 0 && <i style={{ width: `${t * 100}%`, background: "var(--down)" }} />}</span>
        <span>{v > 0 && <i style={{ width: `${t * 100}%`, background: "var(--up)" }} />}</span>
      </span>
      <span className="num" style={{ minWidth: 48, textAlign: "right" }}>{v > 0 ? "+" : ""}{v.toFixed(2)}</span>
    </span>
  );
}

export const P = ({ v }: { v: Value }) => (v === null || typeof v !== "number" ? <>—</> : <span className="num">{sci(v)}</span>);

export const Rank = ({ v }: { v: Value }) => (v === null ? <>—</> : <span className="num">#{String(v)}</span>);
