import { useEffect, useMemo, useRef, useState } from "react";
import { useWidth } from "./ui";
import { sci } from "../lib/format";
import { reducedMotion, useInView } from "./motion";

export interface FieldGene { gene: string; lfc: number; padj: number; tier: 0 | 1 | 2; rank?: number }

/**
 * Every significant DEG as one cell, ordered from most up- to most
 * down-regulated. Candidates (40) in ink, final biomarkers (15) in red —
 * the reader sees where the biomarkers come from without being told.
 */
export function FieldMap({ genes, onPick }: { genes: FieldGene[]; onPick?: (g: string) => void }) {
  const [ref, width] = useWidth<HTMLDivElement>(1000);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);

  const cell = width > 900 ? 7 : width > 600 ? 5 : 4;
  const gap = 1;
  const pitch = cell + gap;
  const cols = Math.floor((width + gap) / pitch);
  const rows = Math.ceil(genes.length / cols);
  const height = rows * pitch;

  const maxAbs = useMemo(() => Math.max(...genes.map((g) => Math.abs(g.lfc)).filter(Number.isFinite)), [genes]);

  const [vref, inView] = useInView<HTMLDivElement>(0.15);
  const played = useRef(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !inView) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = width * dpr;
    c.height = height * dpr;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      // a diagonal wave sweeps across the grid
      const front = t * (cols + rows + 24);
      genes.forEach((g, i) => {
        const cx = i % cols, cy = Math.floor(i / cols);
        const k = Math.max(0, Math.min(1, (front - (cx + cy)) / 24));
        if (k <= 0) return;
        const x = cx * pitch, y = cy * pitch;
        const s = cell * k, o = (cell - s) / 2;
        if (g.tier === 0) {
          const tt = Math.min(1, Math.abs(g.lfc) / (maxAbs * 0.5));
          const a = 0.12 + tt * 0.5;
          ctx.fillStyle = g.lfc > 0 ? `rgba(229,72,77,${a})` : `rgba(47,127,240,${a})`;
          ctx.beginPath(); ctx.roundRect(x + o, y + o, s, s, 1.5); ctx.fill();
        }
      });
      genes.forEach((g, i) => {
        if (g.tier === 0) return;
        const cx = i % cols, cy = Math.floor(i / cols);
        const k = Math.max(0, Math.min(1, (front - (cx + cy) - 12) / 16));
        if (k <= 0) return;
        const x = cx * pitch, y = cy * pitch;
        if (g.tier === 2) {
          ctx.save();
          ctx.shadowColor = "rgba(245,165,36,0.9)"; ctx.shadowBlur = 10 * k;
          ctx.fillStyle = "#f5a524";
          ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, cell + 3, cell + 3, 2); ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = "#5b4bd8";
          ctx.beginPath(); ctx.roundRect(x, y, cell, cell, 1.5); ctx.fill();
        }
      });
    };
    if (played.current || reducedMotion()) { draw(1); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1600);
      draw(t);
      if (t < 1) raf = requestAnimationFrame(tick); else played.current = true;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [genes, width, height, cols, rows, pitch, cell, maxAbs, inView]);

  const tops = genes.map((g, i) => ({ g, i })).filter((o) => o.g.tier === 2);

  const idxAt = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const cx = Math.floor(mx / pitch), cy = Math.floor(my / pitch);
    // snap to a nearby highlighted gene if within 2 cells — they are what people hunt for
    let best = cy * cols + cx;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const j = (cy + dy) * cols + (cx + dx);
      if (j >= 0 && j < genes.length && genes[j].tier > 0 && cx + dx >= 0 && cx + dx < cols) {
        if (genes[best]?.tier !== 2 || genes[j].tier === 2) best = j;
      }
    }
    return best >= 0 && best < genes.length ? { i: best, x: mx, y: my } : null;
  };

  const h = hover ? genes[hover.i] : null;
  const nUp = genes.filter((g) => g.lfc > 0).length;

  return (
    <div className="field-map" ref={vref}>
      <div className="chart" ref={ref} style={{ height }}
        onMouseMove={(e) => setHover(idxAt(e))}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => { const hit = idxAt(e); if (hit && genes[hit.i].tier > 0) onPick?.(genes[hit.i].gene); }}>
        <canvas ref={canvas} style={{ width, height, cursor: h && h.tier > 0 ? "pointer" : "crosshair" }} />
        {inView && tops.map(({ i }, k) => (
          <span key={i} className="fm-pulse" style={{ left: (i % cols) * pitch + cell / 2, top: Math.floor(i / cols) * pitch + cell / 2, animationDelay: `${1600 + k * 110}ms` }} />
        ))}
        {h && hover && (
          <div className="tip" style={{ left: hover.x, top: hover.y, transform: hover.x > width - 220 ? "translate(calc(-100% - 12px), -50%)" : undefined }}>
            <div className="t">{h.gene}</div>
            <div className="r"><span>log₂FC</span><span>{h.lfc.toFixed(3)}</span></div>
            <div className="r"><span>padj</span><span>{sci(h.padj)}</span></div>
            <div className="r"><span>Status</span><span>{h.tier === 2 ? `Top biomarker, rank ${h.rank}` : h.tier === 1 ? "Candidate" : "Significant gene"}</span></div>
          </div>
        )}
      </div>
      <div className="legend">
        <span><i style={{ background: "rgba(229,72,77,.6)" }} />Higher in tumour · {nUp.toLocaleString("en-US")}</span>
        <span><i style={{ background: "rgba(47,127,240,.6)" }} />Lower in tumour · {(genes.length - nUp).toLocaleString("en-US")}</span>
        <span><i style={{ background: "#5b4bd8" }} />Candidate (40)</span>
        <span><i style={{ background: "#f5a524", boxShadow: "0 0 8px rgba(245,165,36,.9)" }} />Top biomarker (15)</span>
      </div>
    </div>
  );
}
