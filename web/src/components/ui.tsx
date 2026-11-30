import { ReactNode, useEffect, useRef, useState } from "react";
import { downloadText } from "../lib/csv";
import { CountUp, useInView, useProgress } from "./motion";

export function useWidth<T extends HTMLElement>(fallback = 800) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Full-width tinted page header with a quiet animated data motif. */
export function PageHead({ title, dek }: { title: ReactNode; dek?: ReactNode }) {
  return (
    <header className="pagehead">
      <svg className="ph-art" viewBox="0 0 420 200" aria-hidden="true">
        {Array.from({ length: 42 }, (_, i) => {
          const x = 14 + (i % 14) * 29, row = Math.floor(i / 14);
          const h = 26 + Math.abs(Math.sin(i * 1.7 + row)) * 110;
          return <rect key={i} x={x} y={190 - h} width={14} height={h} rx={3}
            style={{ ["--d" as string]: `${(i % 14) * 70 + row * 140}ms`, opacity: 0.1 + row * 0.08 }} />;
        })}
      </svg>
      <div className="ph-text">
        <h1 className="title">{title}</h1>
        {dek && <p className="dek">{dek}</p>}
      </div>
    </header>
  );
}

export function Section({
  title, sub, right, children, id,
}: { title: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; id?: string }) {
  const [ref, inView] = useInView<HTMLElement>(0.06);
  return (
    <section className={`section reveal${inView ? " in" : ""}`} id={id} ref={ref}>
      <div className="section-head">
        <div>
          <h2 className="h">{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

/** Animated ring gauge for a 0–1 score. */
export function Ring({ value, label, color = "var(--indigo)", size = 116, digits = 3 }: {
  value: number | null; label: string; color?: string; size?: number; digits?: number;
}) {
  const [ref, inView] = useInView<HTMLDivElement>(0.3);
  const t = useProgress(inView, 1400);
  const r = size / 2 - 9, c = 2 * Math.PI * r;
  const v = value === null || Number.isNaN(value) ? 0 : Math.max(0, Math.min(1, value));
  return (
    <div className="ring" ref={ref}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={9} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={9} strokeLinecap="round"
          strokeDasharray={`${c * v * t} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <text x="50%" y="50%" dy="0.35em" textAnchor="middle" className="ring-v">
          {value === null || Number.isNaN(value) ? "N/A" : (v * t).toFixed(digits)}
        </text>
      </svg>
      <div className="ring-l">{label}</div>
    </div>
  );
}

export interface MetricItem {
  label: string;
  value: ReactNode;
  kind?: "gene";
}

/** Headline numbers that count up, each with its own accent colour. */
export function Metrics({ items, small }: { items: MetricItem[]; small?: boolean }) {
  return (
    <div className={`stats${small ? " small" : ""}`}>
      {items.map((m, i) => (
        <div className={`stat a${i % 4}`} key={m.label} style={{ animationDelay: `${i * 90}ms` }}>
          <div className={`value${m.kind ? " " + m.kind : ""}`}>
            {typeof m.value === "string" || typeof m.value === "number" ? <CountUp text={String(m.value)} /> : m.value}
          </div>
          <div className="label">{m.label}</div>
        </div>
      ))}
    </div>
  );
}

/** Label / value pairs as a plain two-column table. */
export function KV({ rows }: { rows: { k: ReactNode; v: ReactNode }[] }) {
  return (
    <table className="kv">
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}><th scope="row">{r.k}</th><td>{r.v}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Range({
  label, min, max, step, value, onChange,
}: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="range">
        <span className="ticks">{min}</span>
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
        <span className="ticks">{max}</span>
        <output>{value}</output>
      </div>
    </label>
  );
}

export function Tabs<T extends string>({
  tabs, value, onChange,
}: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}>
          {t.label}{t.count !== undefined && <span className="c">({t.count})</span>}
        </button>
      ))}
    </div>
  );
}

export const DownloadIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M7 1.5v8M3.5 6 7 9.5 10.5 6M2 12.5h10" />
  </svg>
);

export function DownloadButton({
  label, text, fileName, href, ghost, sm,
}: { label: string; text?: () => string; fileName: string; href?: string; ghost?: boolean; sm?: boolean }) {
  const cls = `btn${ghost ? " ghost" : ""}${sm ? " sm" : ""}`;
  if (href) return <a className={cls} href={href} download={fileName}><DownloadIcon />{label}</a>;
  return (
    <button className={cls} onClick={() => text && downloadText(text(), fileName)}>
      <DownloadIcon />{label}
    </button>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
export const Alert = ({ children }: { children: ReactNode }) => <div className="alert">{children}</div>;
export const Gene = ({ children }: { children: ReactNode }) => <span className="gene">{children}</span>;

export function Notes({ items }: { items: { t: string; d: ReactNode }[] }) {
  return (
    <dl className="notes">
      {items.map((n) => (
        <div key={n.t}><dt>{n.t}</dt><dd>{n.d}</dd></div>
      ))}
    </dl>
  );
}

export function Direction({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="tag">N/A</span>;
  const up = /up/i.test(value);
  const down = /down/i.test(value);
  return <span className={`tag${up ? " up" : down ? " down" : ""}`}>{value}</span>;
}

/** The original selectbox, plus previous / next for quick stepping. */
export function GenePicker({
  genes, value, onChange, label,
}: { genes: string[]; value: string; onChange: (g: string) => void; label: string }) {
  const i = genes.indexOf(value);
  return (
    <div className="picker">
      <Field label={label}>
        <select className="select gene" value={value} onChange={(e) => onChange(e.target.value)}>
          {genes.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </Field>
      <div style={{ display: "flex", gap: 18, paddingBottom: 12, paddingLeft: 8 }}>
        <button className="linkbtn" disabled={i <= 0} onClick={() => onChange(genes[i - 1])}>Previous</button>
        <button className="linkbtn" disabled={i >= genes.length - 1} onClick={() => onChange(genes[i + 1])}>Next</button>
      </div>
    </div>
  );
}
