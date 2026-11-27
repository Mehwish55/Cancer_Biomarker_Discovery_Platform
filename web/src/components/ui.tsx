import { ReactNode, useEffect, useRef, useState } from "react";
import { downloadText } from "../lib/csv";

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

export function PageHead({
  n, kicker, title, dek, wide,
}: { n: string; kicker: string; title: ReactNode; dek?: ReactNode; wide?: boolean }) {
  return (
    <header>
      <p className="kicker"><b>{n}</b> &nbsp;/&nbsp; {kicker}</p>
      <h1 className={`title${wide ? " wide" : ""}`}>{title}</h1>
      {dek && <p className="dek">{dek}</p>}
    </header>
  );
}

export function Section({
  n, title, sub, right, children, id,
}: { n?: string; title: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="section" id={id}>
      <div className="section-head">
        <div>
          <h2 className="h">{n && <span className="n">{n}</span>}{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export interface MetricItem {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  kind?: "gene" | "text";
}

export function Metrics({ items, compact, two }: { items: MetricItem[]; compact?: boolean; two?: boolean }) {
  return (
    <div className={`metrics${compact ? " compact" : ""}${two ? " two" : ""}`} style={{ ["--cols" as string]: items.length }}>
      {items.map((m) => (
        <div className="metric" key={m.label}>
          <div className="label" title={m.label}>{m.label}</div>
          <div className={`value${m.kind ? " " + m.kind : ""}`}>{m.value}</div>
          {m.sub && <div className="sub">{m.sub}</div>}
        </div>
      ))}
    </div>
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
        <output className="num">{value}</output>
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
          {t.label}{t.count !== undefined && <sup>{t.count}</sup>}
        </button>
      ))}
    </div>
  );
}

export const DownloadIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4">
    <path d="M6 1v7M3 5.5 6 8.5 9 5.5M1.5 11h9" />
  </svg>
);

export function DownloadButton({
  label, text, fileName, href, ghost, sm,
}: { label: string; text?: () => string; fileName: string; href?: string; ghost?: boolean; sm?: boolean }) {
  const cls = `btn${ghost ? " ghost" : ""}${sm ? " sm" : ""}`;
  if (href) {
    return <a className={cls} href={href} download={fileName}><DownloadIcon />{label}</a>;
  }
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
    <div className="notes" style={{ ["--cols" as string]: items.length }}>
      {items.map((n) => (
        <div className="note" key={n.t}><b>{n.t}</b>{n.d}</div>
      ))}
    </div>
  );
}

export function Direction({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="pill">N/A</span>;
  const up = /up/i.test(value);
  const down = /down/i.test(value);
  return <span className={`pill${up ? " up" : down ? " down" : ""}`}>{up ? "▲ " : down ? "▼ " : ""}{value}</span>;
}
