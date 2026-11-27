import { useEffect, useMemo, useRef, useState } from "react";
import { useWidth } from "./ui";
import { sci } from "../lib/format";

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

  const cell = width > 900 ? 6 : width > 600 ? 5 : 4;
  const gap = 1;
  const pitch = cell + gap;
  const cols = Math.floor((width + gap) / pitch);
  const rows = Math.ceil(genes.length / cols);
  const height = rows * pitch;

  const maxAbs = useMemo(() => Math.max(...genes.map((g) => Math.abs(g.lfc)).filter(Number.isFinite)), [genes]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = width * dpr;
    c.height = height * dpr;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    genes.forEach((g, i) => {
      const x = (i % cols) * pitch;
      const y = Math.floor(i / cols) * pitch;
      if (g.tier === 0) {
        const t = Math.min(1, Math.abs(g.lfc) / (maxAbs * 0.5));
        const a = 0.07 + t * 0.26;
        ctx.fillStyle = g.lfc > 0 ? `rgba(198,61,47,${a})` : `rgba(43,92,138,${a})`;
        ctx.fillRect(x, y, cell, cell);
      }
    });
    genes.forEach((g, i) => {
      if (g.tier === 0) return;
      const x = (i % cols) * pitch;
      const y = Math.floor(i / cols) * pitch;
      if (g.tier === 2) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x - 3, y - 3, cell + 6, cell + 6);
        ctx.strokeStyle = "#c63d2f";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 2.25, y - 2.25, cell + 4.5, cell + 4.5);
        ctx.fillStyle = "#c63d2f";
        ctx.fillRect(x, y, cell, cell);
      } else {
        ctx.fillStyle = "#111418";
        ctx.fillRect(x, y, cell, cell);
      }
    });
  }, [genes, width, height, cols, pitch, cell, maxAbs]);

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
    <div className="field-map">
      <div className="chart" ref={ref} style={{ height }}
        onMouseMove={(e) => setHover(idxAt(e))}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => { const hit = idxAt(e); if (hit && genes[hit.i].tier > 0) onPick?.(genes[hit.i].gene); }}>
        <canvas ref={canvas} style={{ width, height, cursor: h && h.tier > 0 ? "pointer" : "crosshair" }} />
        {h && hover && (
          <div className="tip" style={{ left: hover.x, top: hover.y, transform: hover.x > width - 220 ? "translate(calc(-100% - 12px), -50%)" : undefined }}>
            <div className="t">{h.gene}</div>
            <div className="r"><span>log₂FC</span><span>{h.lfc.toFixed(3)}</span></div>
            <div className="r"><span>padj</span><span>{sci(h.padj)}</span></div>
            <div className="r"><span>status</span><span>{h.tier === 2 ? `Top biomarker #${h.rank}` : h.tier === 1 ? "Candidate" : "DEG"}</span></div>
          </div>
        )}
      </div>
      <div className="legend-inline">
        <span><i style={{ background: "rgba(198,61,47,.4)" }} />Up in tumour · {nUp.toLocaleString("en-US")}</span>
        <span><i style={{ background: "rgba(43,92,138,.4)" }} />Down in tumour · {(genes.length - nUp).toLocaleString("en-US")}</span>
        <span><i style={{ background: "#111418" }} />Validated candidate</span>
        <span><i style={{ background: "#c63d2f", outline: "1.5px solid #c63d2f", outlineOffset: 1.5 }} />Top biomarker</span>
        <span className="faint" style={{ marginLeft: "auto" }}>ordered by log₂ fold change, highest first</span>
      </div>
    </div>
  );
}
