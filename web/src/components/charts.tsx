import { ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { scaleLinear } from "d3-scale";
import { useWidth } from "./ui";
import { reducedMotion, useInView } from "./motion";

export type HoverRows = [string, string][];

interface TipState { x: number; y: number; title: string; rows: HoverRows }

function Tip({ tip, width }: { tip: TipState | null; width: number }) {
  if (!tip) return null;
  const flip = tip.x > width - 240;
  return (
    <div className="tip" style={{ left: tip.x, top: tip.y, transform: flip ? "translate(calc(-100% - 12px), -50%)" : undefined }}>
      <div className="t">{tip.title}</div>
      {tip.rows.map(([k, v]) => (
        <div className="r" key={k}><span>{k}</span><span>{v}</span></div>
      ))}
    </div>
  );
}

function Ticks({
  scale, y, x, orient, count = 5, size, fmt,
}: {
  scale: ReturnType<typeof scaleLinear<number, number>>;
  y?: number; x?: number; orient: "top" | "bottom" | "left"; count?: number; size: number;
  fmt?: (v: number) => string;
}) {
  const ticks = scale.ticks(count);
  const f = fmt ?? scale.tickFormat(count);
  return (
    <g className="axis">
      {ticks.map((t) => {
        const p = scale(t);
        if (orient === "left") {
          return (
            <g key={t} transform={`translate(0,${p})`} className="grid">
              <line x1={x} x2={(x ?? 0) + size} />
              <text x={(x ?? 0) - 8} dy="0.32em" textAnchor="end">{f(t)}</text>
            </g>
          );
        }
        return (
          <g key={t} transform={`translate(${p},0)`} className="grid">
            <line y1={y} y2={(y ?? 0) + (orient === "top" ? size : -size)} />
            <text y={orient === "top" ? (y ?? 0) - 7 : (y ?? 0) + 15} textAnchor="middle">{f(t)}</text>
          </g>
        );
      })}
    </g>
  );
}

/* ------------------------------------------------------------ horizontal bars / dots */

export interface BarItem {
  label: string;
  value: number;
  lo?: number;
  hi?: number;
  hover?: HoverRows;
  highlight?: boolean;
}

export function HBars({
  items, domain, xTitle, mode = "bar", valueFmt = (v) => v.toFixed(3), labelIsGene = true, rowH = 30,
}: {
  items: BarItem[];           // in display order, top → bottom
  domain: [number, number];
  xTitle: string;
  mode?: "bar" | "dot" | "lollipop";
  valueFmt?: (v: number) => string;
  labelIsGene?: boolean;
  rowH?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [vref, inView] = useInView<HTMLDivElement>(0.1);
  const gid = useId().replace(/:/g, "");
  const [tip, setTip] = useState<TipState | null>(null);
  const [hov, setHov] = useState<number | null>(null);
  const m = { t: 44, r: 76, b: 10, l: 128 };
  const h = m.t + items.length * rowH + m.b;
  const x = scaleLinear().domain(domain).range([m.l, width - m.r]).nice();
  const [d0, d1] = x.domain();
  const chance = mode === "dot" && d0 < 0.5 && d1 > 0.5;
  const ease = "cubic-bezier(.2,.8,.2,1)";

  return (
    <div ref={vref}>
    <div className="chart" ref={ref} onMouseLeave={() => { setTip(null); setHov(null); }}>
      <svg width={width} height={h} viewBox={`0 0 ${width} ${h}`} role="img" aria-label={xTitle}>
        <defs>
          <linearGradient id={`${gid}b`} x1="0" x2="1"><stop offset="0" stopColor="var(--teal)" /><stop offset="1" stopColor="var(--indigo)" /></linearGradient>
          <linearGradient id={`${gid}h`} x1="0" x2="1"><stop offset="0" stopColor="var(--amber)" /><stop offset="1" stopColor="var(--up)" /></linearGradient>
        </defs>
        <Ticks scale={x} y={m.t - 6} orient="top" size={h - m.t - m.b + 6} count={Math.max(3, Math.floor(width / 140))} />
        <text className="axis-title" x={m.l} y={11} textAnchor="start">{xTitle} →</text>
        {chance && <>
          <line x1={x(0.5)} x2={x(0.5)} y1={m.t - 4} y2={h - m.b} stroke="var(--ink-3)" strokeDasharray="3 3" />
          <text className="axis-title" x={x(0.5) + 6} y={h - m.b - 4} style={{ fill: "var(--ink-3)" }}>chance = 0.5</text>
        </>}
        {items.map((d, i) => {
          const cy = m.t + i * rowH + rowH / 2;
          const color = d.highlight ? "var(--up)" : "var(--indigo)";
          const fill = d.highlight ? `url(#${gid}h)` : `url(#${gid}b)`;
          const x0 = x(Math.max(domain[0], x.domain()[0]));
          const delay = `${i * 45}ms`;
          const grow = { transform: inView ? "scaleX(1)" : "scaleX(0)", transformOrigin: `${x0}px 0px`, transition: `transform 1s ${ease} ${delay}` };
          const fade = { opacity: inView ? 1 : 0, transition: `opacity .6s ease ${i * 45 + 350}ms` };
          return (
            <g key={d.label + i}
              onMouseMove={(e) => {
                const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setHov(i);
                setTip({ x: e.clientX - r.left, y: e.clientY - r.top, title: d.label, rows: d.hover ?? [["value", valueFmt(d.value)]] });
              }}>
              <rect x={0} y={cy - rowH / 2} width={width} height={rowH} rx={6} fill={hov === i ? "var(--hover)" : "transparent"} />
              <text x={m.l - 12} y={cy} dy="0.33em" textAnchor="end"
                style={{ fontFamily: labelIsGene ? "var(--serif)" : "var(--sans)", fontStyle: labelIsGene ? "italic" : "normal", fontSize: labelIsGene ? 16 : 14.5, fill: d.highlight ? "var(--up)" : "var(--ink)", fontWeight: d.highlight ? 600 : 400 }}>
                {d.label}
              </text>
              {mode === "bar" && <rect x={x0} y={cy - 7} width={Math.max(1, x(d.value) - x0)} height={14} rx={7} fill={fill} style={grow} />}
              {mode === "lollipop" && <>
                <line x1={x0} x2={x(d.value)} y1={cy} y2={cy} stroke={color} strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" style={grow} />
                <circle cx={x(d.value)} cy={cy} r={7} fill={color} stroke="#fff" strokeWidth={2}
                  style={{ transform: inView ? "none" : `translateX(${x0 - x(d.value)}px)`, transition: `transform 1s ${ease} ${delay}` }} />
              </>}
              {mode === "dot" && <g style={fade}>
                {d.lo !== undefined && d.hi !== undefined && (
                  <line x1={x(d.lo)} x2={x(Math.min(d.hi, x.domain()[1]))} y1={cy} y2={cy} stroke={d.highlight ? "var(--up)" : "var(--indigo-2)"} strokeWidth={4} strokeLinecap="round" opacity={0.35} />
                )}
                <circle cx={x(d.value)} cy={cy} r={6} fill={d.highlight ? "var(--up)" : "var(--indigo)"} stroke="#fff" strokeWidth={2} />
              </g>}
              <text x={width - m.r + 10} y={cy} dy="0.33em" className="num"
                style={{ fontFamily: "var(--sans)", fontSize: 14, fontWeight: 600, fill: d.highlight ? "var(--up)" : "var(--ink-2)", ...fade }}>
                {valueFmt(d.value)}
              </text>
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
    </div>
  );
}

/* ------------------------------------------------------------ labelled scatter */

export interface Pt { x: number; y: number; label: string; hover?: HoverRows; highlight?: boolean }

let measureCtx: CanvasRenderingContext2D | null = null;
/** Real rendered width of an italic serif gene label (falls back to an estimate). */
function textWidth(s: string) {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return s.length * 9;
  measureCtx.font = "italic 16px 'Source Serif 4 Variable', Georgia, serif";
  return Math.max(measureCtx.measureText(s).width, s.length * 8.4);
}

/** Greedy collision-free label placement; returns index → [x, y]. */
export function placeLabels(pts: { px: number; py: number; label: string; prio: number }[], w: number, reserved: [number, number, number, number][] = []) {
  const boxes: [number, number, number, number][] = [...reserved];
  const out = new Map<number, [number, number]>();
  const order = pts.map((p, i) => ({ ...p, i })).sort((a, b) => a.prio - b.prio);
  for (const p of order) {
    const tw = textWidth(p.label) + 8;
    const cands: [number, number][] = [[p.px + 7, p.py - 6], [p.px - tw - 7, p.py - 6], [p.px + 7, p.py + 14], [p.px - tw - 7, p.py + 14]];
    for (const [bx, by] of cands) {
      const b: [number, number, number, number] = [bx, by - 13, bx + tw, by + 3];
      if (b[0] < 0 || b[2] > w || b[1] < 0) continue;
      if (boxes.some((o) => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]))) continue;
      // keep labels off other points' centres
      if (pts.some((q, j) => j !== p.i && q.px > b[0] && q.px < b[2] && q.py > b[1] && q.py < b[3])) continue;
      boxes.push(b);
      out.set(p.i, [bx, by]);
      break;
    }
  }
  return out;
}

export function Scatter({
  pts, xTitle, yTitle, reverseY, reverseX, height = 460, yDomain, xDomain, diagonal,
}: {
  pts: Pt[]; xTitle: string; yTitle: string; reverseY?: boolean; reverseX?: boolean; height?: number;
  yDomain?: [number, number]; xDomain?: [number, number]; diagonal?: boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [vref, inView] = useInView<HTMLDivElement>(0.15);
  const [tip, setTip] = useState<TipState | null>(null);
  const [hi, setHi] = useState<number | null>(null);
  const m = { t: 30, r: 24, b: 50, l: 56 };
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const xd = xDomain ?? [Math.min(...xs), Math.max(...xs)];
  const yd = yDomain ?? [Math.min(...ys), Math.max(...ys)];
  const x = scaleLinear().domain(reverseX ? [xd[1], xd[0]] : xd).range([m.l, width - m.r]).nice();
  const y = scaleLinear().domain(reverseY ? [yd[1], yd[0]] : yd).range([height - m.b, m.t]).nice();

  const placed = useMemo(() => {
    const arr = pts.map((p, i) => ({ px: x(p.x), py: y(p.y), label: p.label, prio: p.highlight ? -1 : i }));
    return placeLabels(arr, width - m.r);
  }, [pts, width, height]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={vref}>
    <div className="chart" ref={ref} onMouseLeave={() => { setTip(null); setHi(null); }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${yTitle} vs ${xTitle}`}>
        <Ticks scale={y} x={m.l} orient="left" size={width - m.l - m.r} />
        <Ticks scale={x} y={height - m.b} orient="bottom" size={0} count={Math.max(4, Math.floor(width / 110))} />
        <line x1={m.l} x2={width - m.r} y1={height - m.b} y2={height - m.b} stroke="var(--ink)" />
        {diagonal && <line x1={x(Math.max(xd[0], yd[0]))} y1={y(Math.max(xd[0], yd[0]))} x2={x(Math.min(xd[1], yd[1]))} y2={y(Math.min(xd[1], yd[1]))} stroke="var(--rule-2)" strokeDasharray="3 4" />}
        <text className="axis-title" x={width - m.r} y={height - 6} textAnchor="end">{xTitle} →</text>
        <text className="axis-title" x={m.l} y={m.t - 8} textAnchor="start">↑ {yTitle}</text>
        {pts.map((p, i) => (
          <circle key={i} cx={x(p.x)} cy={y(p.y)} r={hi === i ? 9 : 7}
            fill={p.highlight ? "var(--up)" : hi === i ? "var(--indigo)" : "var(--indigo-soft)"}
            stroke={p.highlight ? "var(--up)" : "var(--indigo)"} strokeWidth={1.6}
            onMouseMove={(e) => {
              const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
              setHi(i);
              setTip({ x: e.clientX - r.left, y: e.clientY - r.top, title: p.label, rows: p.hover ?? [] });
            }}
            style={{ cursor: "default", transformBox: "fill-box", transformOrigin: "center", transform: inView ? "scale(1)" : "scale(0)", transition: `transform .7s cubic-bezier(.3,1.6,.5,1) ${i * 40}ms, r .2s` }} />
        ))}
        {[...placed.entries()].map(([i, [lx, ly]]) => (
          <text key={i} x={lx} y={ly} style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 16, fill: pts[i].highlight ? "var(--up)" : "var(--ink-2)", pointerEvents: "none", opacity: inView ? 1 : 0, transition: `opacity .6s ease ${400 + i * 40}ms` }}>
            {pts[i].label}
          </text>
        ))}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
    </div>
  );
}

/* ------------------------------------------------------------ volcano */

export interface VPoint { x: number; y: number; up: boolean; ns?: boolean; label: string; hover: HoverRows }

export function Volcano({ pts, height = 520, thresholds }: { pts: VPoint[]; height?: number; thresholds?: { x: number; y: number } }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [tip, setTip] = useState<TipState | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const m = { t: 64, r: 24, b: 50, l: 56 };

  const { x, y } = useMemo(() => {
    const xs = pts.map((p) => p.x).filter(Number.isFinite);
    const ys = pts.map((p) => p.y).filter(Number.isFinite);
    const xmax = Math.max(1, ...xs.map(Math.abs));
    return {
      x: scaleLinear().domain([-xmax, xmax]).range([m.l, width - m.r]).nice(),
      y: scaleLinear().domain([0, Math.max(1, ...ys)]).range([height - m.b, m.t]).nice(),
    };
  }, [pts, width, height]); // eslint-disable-line react-hooks/exhaustive-deps

  const coords = useMemo(() => pts.map((p) => [x(p.x), y(p.y)] as const), [pts, x, y]);

  const labels = useMemo(() => {
    const ranked = pts
      .map((p, i) => ({ i, s: p.ns ? NaN : Math.abs(p.x) * p.y }))
      .filter((o) => Number.isFinite(o.s))
      .sort((a, b) => b.s - a.s)
      .slice(0, 14);
    const arr = ranked.map((o, k) => ({ px: coords[o.i][0], py: coords[o.i][1], label: pts[o.i].label, prio: k }));
    // keep labels clear of the y-axis title and the legend row
    const placed = placeLabels(arr, width - m.r, [[m.l - 4, m.t - 26, m.l + 190, m.t - 4], [0, 0, width, 26]]);
    return arr.flatMap((a, k) => {
      const p = placed.get(k);
      return p ? [{ ...a, lx: p[0], ly: p[1] }] : [];
    });
  }, [pts, coords, width]); // eslint-disable-line react-hooks/exhaustive-deps

  const [vref, inView] = useInView<HTMLDivElement>(0.2);
  const played = useRef(false);
  const [labelsOn, setLabelsOn] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !inView) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = width * dpr;
    c.height = height * dpr;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const base = height - m.b;
    const x0 = x(0);
    const span = Math.max(1, width - m.l - m.r) / 2;
    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < pts.length; i++) {
        const [px, py] = coords[i];
        if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
        // points closer to the centre land first; outliers fly out last
        const d = Math.min(1, Math.abs(px - x0) / span) * 0.45;
        const p = Math.max(0, Math.min(1, (t - d) / 0.55));
        if (p <= 0) continue;
        const e = 1 - Math.pow(1 - p, 3);
        const yy = base + (py - base) * e;
        const xx = x0 + (px - x0) * e;
        ctx.fillStyle = pts[i].ns ? `rgba(140,146,170,${0.35 * e})` : pts[i].up ? `rgba(229,72,77,${0.5 * e})` : `rgba(47,127,240,${0.5 * e})`;
        ctx.beginPath();
        ctx.arc(xx, yy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    if (played.current || reducedMotion()) { draw(1); setLabelsOn(true); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1800);
      draw(t);
      if (t < 1) raf = requestAnimationFrame(tick);
      else { played.current = true; setLabelsOn(true); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pts, coords, width, height, inView]); // eslint-disable-line react-hooks/exhaustive-deps

  const nNs = pts.filter((p) => p.ns).length;
  const nUp = pts.filter((p) => p.up && !p.ns).length;
  const nDown = pts.length - nUp - nNs;

  const onMove = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = -1, bd = 64;
    for (let i = 0; i < coords.length; i++) {
      const dx = coords[i][0] - mx, dy = coords[i][1] - my;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) {
      setHover(best);
      setTip({ x: coords[best][0], y: coords[best][1], title: pts[best].label, rows: pts[best].hover });
    } else { setHover(null); setTip(null); }
  };

  return (
    <div ref={vref}>
    <div className="chart" ref={ref} onMouseMove={onMove} onMouseLeave={() => { setTip(null); setHover(null); }} style={{ height }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }} role="img" aria-label="Volcano plot">
        <Ticks scale={y} x={m.l} orient="left" size={width - m.l - m.r} />
        <Ticks scale={x} y={height - m.b} orient="bottom" size={0} count={Math.max(5, Math.floor(width / 90))} />
        <line x1={x(0)} x2={x(0)} y1={m.t} y2={height - m.b} stroke="var(--rule-2)" strokeDasharray="2 3" />
        <line x1={m.l} x2={width - m.r} y1={height - m.b} y2={height - m.b} stroke="var(--ink)" />
        {thresholds && <g stroke="var(--amber)" strokeWidth={1.4} strokeDasharray="6 5" opacity={0.9}>
          <line x1={x(thresholds.x)} x2={x(thresholds.x)} y1={m.t} y2={height - m.b} />
          <line x1={x(-thresholds.x)} x2={x(-thresholds.x)} y1={m.t} y2={height - m.b} />
          <line x1={m.l} x2={width - m.r} y1={y(thresholds.y)} y2={y(thresholds.y)} />
        </g>}
        <text className="axis-title" x={width - m.r} y={height - 6} textAnchor="end">log₂ fold change (tumour / normal) →</text>
        <text className="axis-title" x={m.l} y={m.t - 10}>↑ −log₁₀ adjusted p-value</text>
        <text x={width < 560 ? 0 : width - m.r} y={18} textAnchor={width < 560 ? "start" : "end"} style={{ fontFamily: "var(--sans)", fontSize: 15 }}>
          <tspan style={{ fill: "var(--down)", fontWeight: 600 }}>● Downregulated {nDown.toLocaleString("en-US")}</tspan>
          <tspan dx="18" style={{ fill: "var(--up)", fontWeight: 600 }}>● Upregulated {nUp.toLocaleString("en-US")}</tspan>
          {nNs > 0 && <tspan dx="18" style={{ fill: "var(--ink-3)", fontWeight: 600 }}>● Not significant {nNs.toLocaleString("en-US")}</tspan>}
        </text>
      </svg>
      <canvas ref={canvas} style={{ position: "absolute", inset: 0, width, height }} />
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {labels.map((l, k) => (
          <g key={l.label} style={{ opacity: labelsOn ? 1 : 0, transition: `opacity .5s ease ${k * 60}ms` }}>
            <circle cx={l.px} cy={l.py} r={4.5} fill="#fff" stroke="var(--ink)" strokeWidth={1.5} />
            <text x={l.lx} y={l.ly} style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontWeight: 600, fontSize: 16, fill: "var(--ink)", paintOrder: "stroke", stroke: "#fff", strokeWidth: 4 }}>{l.label}</text>
          </g>
        ))}
        {hover !== null && <circle cx={coords[hover][0]} cy={coords[hover][1]} r={6} fill="none" stroke="var(--ink)" strokeWidth={2} />}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
    </div>
  );
}

/* ------------------------------------------------------------ MA plot */

export interface MAPoint { x: number; y: number; label: string; hover: HoverRows }

export function MAPlot({ pts, height = 480 }: { pts: MAPoint[]; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [tip, setTip] = useState<TipState | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const m = { t: 36, r: 24, b: 50, l: 56 };
  const { x, y } = useMemo(() => {
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const ymax = Math.max(1, ...ys.map(Math.abs));
    return {
      x: scaleLinear().domain([Math.min(...xs), Math.max(...xs)]).range([m.l, width - m.r]).nice(),
      y: scaleLinear().domain([-ymax, ymax]).range([height - m.b, m.t]).nice(),
    };
  }, [pts, width, height]); // eslint-disable-line react-hooks/exhaustive-deps
  const coords = useMemo(() => pts.map((p) => [x(p.x), y(p.y)] as const), [pts, x, y]);
  const [vref, inView] = useInView<HTMLDivElement>(0.2);
  const played = useRef(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !inView) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = width * dpr; c.height = height * dpr;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const y0 = y(0);
    const left = m.l, span = Math.max(1, width - m.l - m.r);
    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < pts.length; i++) {
        const [px, py] = coords[i];
        // sweep in from the left, rising off the zero line
        const d = ((px - left) / span) * 0.5;
        const p = Math.max(0, Math.min(1, (t - d) / 0.5));
        if (p <= 0) continue;
        const e = 1 - Math.pow(1 - p, 3);
        const yy = y0 + (py - y0) * e;
        const k = Math.min(1, Math.abs(pts[i].y) / 6);
        ctx.fillStyle = pts[i].y > 0 ? `rgba(229,72,77,${(0.25 + 0.45 * k) * e})` : `rgba(47,127,240,${(0.25 + 0.45 * k) * e})`;
        ctx.beginPath(); ctx.arc(px, yy, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    };
    if (played.current || reducedMotion()) { draw(1); return; }
    let raf = 0; const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1600);
      draw(t);
      if (t < 1) raf = requestAnimationFrame(tick); else played.current = true;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pts, coords, width, height, inView]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = -1, bd = 64;
    for (let i = 0; i < coords.length; i++) {
      const dx = coords[i][0] - mx, dy = coords[i][1] - my, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) { setHover(best); setTip({ x: coords[best][0], y: coords[best][1], title: pts[best].label, rows: pts[best].hover }); }
    else { setHover(null); setTip(null); }
  };

  return (
    <div ref={vref}>
    <div className="chart" ref={ref} onMouseMove={onMove} onMouseLeave={() => { setTip(null); setHover(null); }} style={{ height }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }} role="img" aria-label="MA plot">
        <Ticks scale={y} x={m.l} orient="left" size={width - m.l - m.r} />
        <Ticks scale={x} y={height - m.b} orient="bottom" size={0} count={Math.max(5, Math.floor(width / 90))} />
        <line x1={m.l} x2={width - m.r} y1={y(0)} y2={y(0)} stroke="var(--amber)" strokeWidth={1.4} strokeDasharray="6 5" />
        <line x1={m.l} x2={width - m.r} y1={height - m.b} y2={height - m.b} stroke="var(--ink)" />
        <text className="axis-title" x={width - m.r} y={height - 6} textAnchor="end">log₁₀ mean expression →</text>
        <text className="axis-title" x={m.l} y={m.t - 10}>↑ log₂ fold change</text>
      </svg>
      <canvas ref={canvas} style={{ position: "absolute", inset: 0, width, height }} />
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {hover !== null && <circle cx={coords[hover][0]} cy={coords[hover][1]} r={6} fill="none" stroke="var(--ink)" strokeWidth={2} />}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
    </div>
  );
}

/* ------------------------------------------------------------ vertical bars (few categories) */

export function VBars({
  items, domain, yTitle, valueFmt = (v) => v.toFixed(3), height = 300,
}: { items: { label: string; value: number; hover?: HoverRows }[]; domain: [number, number]; yTitle: string; valueFmt?: (v: number) => string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [vref, inView] = useInView<HTMLDivElement>(0.2);
  const gid = useId().replace(/:/g, "");
  const [tip, setTip] = useState<TipState | null>(null);
  const m = { t: 28, r: 16, b: 36, l: 56 };
  const y = scaleLinear().domain(domain).range([height - m.b, m.t]);
  const band = (width - m.l - m.r) / Math.max(1, items.length);
  const bw = Math.min(88, band * 0.42);
  return (
    <div ref={vref}>
    <div className="chart" ref={ref} onMouseLeave={() => setTip(null)}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={yTitle}>
        <defs>
          <linearGradient id={`${gid}0`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="var(--indigo)" /><stop offset="1" stopColor="var(--violet)" /></linearGradient>
          <linearGradient id={`${gid}1`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="var(--teal-2)" /><stop offset="1" stopColor="var(--teal)" /></linearGradient>
        </defs>
        <Ticks scale={y} x={m.l} orient="left" size={width - m.l - m.r} count={4} fmt={(v) => v.toFixed(3)} />
        <line x1={m.l} x2={width - m.r} y1={height - m.b} y2={height - m.b} stroke="var(--ink)" />
        <text className="axis-title" x={m.l} y={m.t - 12}>↑ {yTitle}</text>
        {items.map((d, i) => {
          const cx = m.l + band * i + band / 2;
          return (
            <g key={d.label} onMouseMove={(e) => {
              const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
              setTip({ x: e.clientX - r.left, y: e.clientY - r.top, title: d.label, rows: d.hover ?? [[yTitle, valueFmt(d.value)]] });
            }}>
              <rect x={cx - bw / 2} y={y(d.value)} width={bw} height={Math.max(0, height - m.b - y(d.value))} rx={8} fill={`url(#${gid}${i % 2})`}
                style={{ transform: inView ? "scaleY(1)" : "scaleY(0)", transformOrigin: `0px ${height - m.b}px`, transition: `transform 1.1s cubic-bezier(.2,.8,.2,1) ${i * 150}ms` }} />
              <text x={cx} y={y(d.value) - 9} textAnchor="middle" style={{ fontFamily: "var(--sans)", fontSize: 15, fontWeight: 700, fill: "var(--ink)", opacity: inView ? 1 : 0, transition: `opacity .5s ease ${700 + i * 150}ms` }}>{valueFmt(d.value)}</text>
              <text x={cx} y={height - m.b + 20} textAnchor="middle" style={{ fontSize: 15, fill: "var(--ink)" }}>{d.label}</text>
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
    </div>
  );
}

/* ------------------------------------------------------------ figure wrapper */

export function Figure({
  title, sub, right, children, source,
}: { title: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; source?: ReactNode }) {
  return (
    <figure className="fig">
      <div className="fig-head">
        <div>
          <div className="fig-title">{title}</div>
          {sub && <div className="fig-sub">{sub}</div>}
        </div>
        {right}
      </div>
      {children}
      {source && <figcaption>{source}</figcaption>}
    </figure>
  );
}
