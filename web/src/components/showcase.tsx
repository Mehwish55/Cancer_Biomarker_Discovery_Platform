import { CSSProperties, useEffect, useId, useMemo, useRef, useState } from "react";
import { scaleLinear } from "d3-scale";
import { useWidth } from "./ui";
import { reducedMotion, useInView, useProgress } from "./motion";
import { FieldGene } from "./FieldMap";
import { sci } from "../lib/format";

/* ================================================================== hero galaxy
   All significant genes assemble into the real volcano plot; the 15 final
   biomarkers glow and pulse. Every dot is data. */

export function HeroGalaxy({ genes, onPick, height = 460 }: {
  genes: FieldGene[]; onPick?: (g: string) => void; height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>(620);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);
  const m = { t: 26, r: 18, b: 44, l: 40 };

  const geo = useMemo(() => {
    const ys = genes.map((g) => -Math.log10(Math.max(g.padj, 1e-300)));
    const xmax = Math.max(1, ...genes.map((g) => Math.abs(g.lfc)).filter(Number.isFinite));
    const ymax = Math.max(1, ...ys.filter(Number.isFinite));
    const x = scaleLinear().domain([-xmax, xmax]).range([m.l, width - m.r]).nice();
    const y = scaleLinear().domain([0, ymax * 1.04]).range([height - m.b, m.t]).nice();
    const n = genes.length;
    const tx = new Float32Array(n), ty = new Float32Array(n), sx = new Float32Array(n), sy = new Float32Array(n);
    const delay = new Float32Array(n), phase = new Float32Array(n);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      tx[i] = x(genes[i].lfc); ty[i] = y(ys[i]);
      const a = rnd() * Math.PI * 2, r = 0.25 + rnd() * 0.9;
      sx[i] = width / 2 + Math.cos(a) * r * width * 0.6;
      sy[i] = height / 2 + Math.sin(a) * r * height * 0.9;
      delay[i] = genes[i].tier === 2 ? 0.45 + rnd() * 0.1 : rnd() * 0.4;
      phase[i] = rnd() * Math.PI * 2;
    }
    const top = genes.map((g, i) => ({ g, i })).filter((o) => o.g.tier === 2).sort((a, b) => (a.g.rank ?? 99) - (b.g.rank ?? 99));
    return { x, y, tx, ty, sx, sy, delay, phase, top };
  }, [genes, width, height]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = width * dpr; c.height = height * dpr;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { x, y, tx, ty, sx, sy, delay, phase, top } = geo;
    const DUR = 2400;
    const still = reducedMotion();
    let start = performance.now();
    let raf = 0, visible = true;

    const frame = (now: number) => {
      const t = still ? 2 : (now - start) / DUR;
      const sec = now / 1000;
      ctx.clearRect(0, 0, width, height);
      // grid
      ctx.strokeStyle = "rgba(255,255,255,0.07)"; ctx.lineWidth = 1;
      ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.font = "12px 'Libre Franklin Variable', sans-serif";
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      for (const v of y.ticks(4)) {
        ctx.beginPath(); ctx.moveTo(m.l, y(v) + 0.5); ctx.lineTo(width - m.r, y(v) + 0.5); ctx.stroke();
        ctx.fillText(String(v), m.l - 8, y(v));
      }
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      for (const v of x.ticks(Math.max(4, Math.floor(width / 110)))) ctx.fillText(String(v), x(v), height - m.b + 10);
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath(); ctx.setLineDash([3, 4]); ctx.moveTo(x(0) + 0.5, m.t); ctx.lineTo(x(0) + 0.5, height - m.b); ctx.stroke(); ctx.setLineDash([]);

      for (let i = 0; i < genes.length; i++) {
        const g = genes[i];
        if (!Number.isFinite(tx[i]) || !Number.isFinite(ty[i])) continue;
        const p0 = Math.max(0, Math.min(1, (t - delay[i]) / 0.55));
        const p = p0 < 0.5 ? 4 * p0 * p0 * p0 : 1 - Math.pow(-2 * p0 + 2, 3) / 2;
        const drift = still ? 0 : Math.sin(sec * 0.9 + phase[i]) * 1.1 * p;
        const px = sx[i] + (tx[i] - sx[i]) * p + drift;
        const py = sy[i] + (ty[i] - sy[i]) * p + Math.cos(sec * 0.7 + phase[i]) * (still ? 0 : 0.9) * p;
        if (g.tier === 0) {
          const tw = 0.4 + 0.25 * Math.sin(sec * 2 + phase[i] * 3);
          ctx.fillStyle = g.lfc > 0 ? `rgba(255,107,107,${tw})` : `rgba(77,163,255,${tw})`;
          ctx.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
        } else if (g.tier === 1) {
          ctx.fillStyle = "rgba(190,170,255,0.95)";
          ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      // final biomarkers: glow + pulse rings
      for (const { g, i } of top) {
        const p0 = Math.max(0, Math.min(1, (t - delay[i]) / 0.55));
        const p = 1 - Math.pow(1 - p0, 3);
        const px = sx[i] + (tx[i] - sx[i]) * p, py = sy[i] + (ty[i] - sy[i]) * p;
        if (p0 >= 1 && !still) {
          const k = ((sec + delay[i] * 3) % 2) / 2;
          ctx.strokeStyle = `rgba(255,197,61,${0.6 * (1 - k)})`; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(px, py, 5 + k * 16, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.save();
        ctx.shadowColor = "rgba(255,197,61,0.95)"; ctx.shadowBlur = 16;
        ctx.fillStyle = "#ffc53d";
        ctx.beginPath(); ctx.arc(px, py, 4.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        void g;
      }
      // names of the leading biomarkers
      const la = Math.max(0, Math.min(1, (t - 1.05) / 0.4));
      if (la > 0) {
        ctx.font = "italic 600 15px 'Source Serif 4 Variable', Georgia, serif";
        ctx.textBaseline = "alphabetic";
        const boxes: [number, number, number, number][] = [];
        for (const { g, i } of top.slice(0, 7)) {
          const w = ctx.measureText(g.gene).width;
          const opts: [number, number][] = [[tx[i] + 9, ty[i] - 7], [tx[i] - w - 9, ty[i] - 7], [tx[i] + 9, ty[i] + 17], [tx[i] - w - 9, ty[i] + 17]];
          for (const [bx, by] of opts) {
            const b: [number, number, number, number] = [bx - 2, by - 14, bx + w + 2, by + 4];
            if (b[0] < 0 || b[2] > width || b[1] < 0) continue;
            if (boxes.some((o) => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]))) continue;
            boxes.push(b);
            ctx.textAlign = "left";
            ctx.fillStyle = `rgba(255,255,255,${0.92 * la})`;
            ctx.fillText(g.gene, bx, by);
            break;
          }
        }
      }
      if (!still && visible) raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting;
      if (visible && !was) raf = requestAnimationFrame(frame);
    });
    io.observe(c);
    raf = requestAnimationFrame(frame);
    void start;
    return () => { cancelAnimationFrame(raf); io.disconnect(); start = 0; };
  }, [geo, genes, width, height]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = -1, bd = 14 * 14;
    for (let i = 0; i < genes.length; i++) {
      if (genes[i].tier === 0) continue;
      const dx = geo.tx[i] - mx, dy = geo.ty[i] - my, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best >= 0 ? { i: best, x: mx, y: my } : null;
  };

  const h = hover ? genes[hover.i] : null;
  return (
    <div className="galaxy" ref={ref} style={{ height }}
      onMouseMove={(e) => setHover(pick(e))} onMouseLeave={() => setHover(null)}
      onClick={(e) => { const hit = pick(e); if (hit) onPick?.(genes[hit.i].gene); }}>
      <canvas ref={canvas} style={{ width, height, cursor: h ? "pointer" : "default" }} />
      <span className="g-axis gx">log₂ fold change →</span>
      <span className="g-axis gy">↑ −log₁₀ adj. p</span>
      {h && hover && (
        <div className="tip dark" style={{ left: hover.x, top: hover.y, transform: hover.x > width - 230 ? "translate(calc(-100% - 14px), -50%)" : undefined }}>
          <div className="t">{h.gene}</div>
          <div className="r"><span>log₂FC</span><span>{h.lfc.toFixed(3)}</span></div>
          <div className="r"><span>padj</span><span>{sci(h.padj)}</span></div>
          <div className="r"><span>Status</span><span>{h.tier === 2 ? `Top biomarker #${h.rank}` : "Candidate"}</span></div>
        </div>
      )}
    </div>
  );
}

/* ================================================================== evidence heatmap */

const heat = scaleLinear<string>()
  .domain([0, 0.25, 0.5, 0.72, 0.88, 1])
  .range(["#fff3d1", "#fdb04a", "#f0605d", "#c2378a", "#6a3fd0", "#22187f"])
  .clamp(true);

export function EvidenceHeatmap({ rows, cols, onPick }: {
  rows: { gene: string; values: (number | null)[] }[];
  cols: string[];
  onPick?: (g: string) => void;
}) {
  const [ref, inView] = useInView<HTMLDivElement>(0.12);
  const [hc, setHc] = useState<number | null>(null);
  return (
    <div className={`heatmap${inView ? " in" : ""}`} ref={ref}
      style={{ gridTemplateColumns: `minmax(96px, max-content) repeat(${cols.length}, minmax(58px, 1fr))` } as CSSProperties}
      onMouseLeave={() => setHc(null)}>
      <div className="hm-corner" />
      {cols.map((c, j) => <div key={c} className={`hm-col${hc === j ? " on" : ""}`}>{c}</div>)}
      {rows.map((r, i) => (
        <div className="hm-row" key={r.gene} onClick={() => onPick?.(r.gene)} role="button" tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter") onPick?.(r.gene); }}>
          <div className="hm-gene"><span className={`hm-rank${i < 3 ? " gold" : ""}`}>{i + 1}</span>{r.gene}</div>
          {r.values.map((v, j) => (
            <div key={j} className={`hm-cell${j === cols.length - 1 ? " last" : ""}`}
              onMouseEnter={() => setHc(j)}
              style={{ background: v === null ? "var(--shade)" : heat(v), color: v !== null && v > 0.38 ? "#fff" : "var(--ink)", animationDelay: `${(i + j) * 28}ms` }}>
              {v === null ? "–" : v.toFixed(2)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function HeatLegend() {
  return (
    <div className="hm-legend">
      <span>0</span>
      <i style={{ background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.72, 0.88, 1].map((v) => heat(v)).join(", ")})` }} />
      <span>1</span>
      <em>Evidence score</em>
    </div>
  );
}

/* ================================================================== pipeline timeline */

export function Pipeline({ steps }: { steps: { label: string; stat: string; href: string }[] }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.25);
  return (
    <div className={`pipeline${inView ? " in" : ""}`} ref={ref}>
      <div className="pl-line"><i /></div>
      {steps.map((s, i) => (
        <a className="pl-step" href={s.href} key={s.label + i} style={{ transitionDelay: `${150 + i * 140}ms` }}>
          <span className="pl-dot" style={{ transitionDelay: `${150 + i * 140}ms` }}>{i + 1}</span>
          <span className="pl-stat">{s.stat}</span>
          <span className="pl-label">{s.label}</span>
        </a>
      ))}
    </div>
  );
}

/* ================================================================== radar */

export function Radar({ items, size = 400 }: { items: { label: string; score: number }[]; size?: number }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.25);
  const t = useProgress(inView, 1300);
  const gid = useId().replace(/:/g, "");
  const n = items.length;
  if (n < 3) return null;
  const cx = size / 2, cy = size / 2, R = size / 2 - 78;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, r: number) => [cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r] as const;
  const poly = items.map((d, i) => pt(i, R * Math.max(0, Math.min(1, d.score)) * t).join(",")).join(" ");
  return (
    <div className="radar" ref={ref}>
      <svg viewBox={`-60 -6 ${size + 120} ${size + 12}`} width="100%" style={{ maxWidth: size + 120, overflow: "visible" }} role="img" aria-label="Evidence radar">
        <defs>
          <radialGradient id={`${gid}f`}><stop offset="0" stopColor="var(--teal)" stopOpacity="0.55" /><stop offset="1" stopColor="var(--indigo)" stopOpacity="0.35" /></radialGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((k) => (
          <polygon key={k} points={items.map((_, i) => pt(i, R * k).join(",")).join(" ")} fill={k === 1 ? "var(--shade)" : "none"} stroke="var(--rule-2)" strokeWidth={1} />
        ))}
        {items.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--rule)" />; })}
        <polygon points={poly} fill={`url(#${gid}f)`} stroke="var(--indigo)" strokeWidth={2.5} strokeLinejoin="round" />
        {items.map((d, i) => {
          const [x, y] = pt(i, R * Math.max(0, Math.min(1, d.score)) * t);
          return <circle key={d.label} cx={x} cy={y} r={5} fill={i === 0 ? "var(--up)" : "var(--indigo)"} stroke="#fff" strokeWidth={2} />;
        })}
        {items.map((d, i) => {
          const [x, y] = pt(i, R + 26);
          const a = Math.cos(ang(i));
          return (
            <text key={d.label} x={x} y={y} textAnchor={Math.abs(a) < 0.3 ? "middle" : a > 0 ? "start" : "end"} dy="0.35em"
              style={{ fontFamily: "var(--sans)", fontSize: 14, fill: "var(--ink)", fontWeight: 600 }}>
              {d.label}
              <tspan x={x} dy="1.25em" style={{ fontWeight: 500, fill: "var(--indigo)" }}>{d.score.toFixed(3)}</tspan>
            </text>
          );
        })}
      </svg>
    </div>
  );
}
