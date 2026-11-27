import { useMemo, useState } from "react";
import { containsMatcher, Frame, num, Row, select, sortRows } from "../lib/data";
import { cell, thousands } from "../lib/format";
import { toCsv } from "../lib/csv";
import { Alert, DownloadButton, Field, Metrics, PageHead, Section } from "../components/ui";
import { Figure, Volcano, VPoint } from "../components/charts";
import { DataTable } from "../components/Table";
import { Diverge, P } from "../components/cells";

export default function DifferentialExpression({ deg }: { deg: Frame | null }) {
  const [search, setSearch] = useState("");
  const [direction, setDirection] = useState("All");

  const head = (
    <PageHead n="04" kicker="Differential Expression" title="What changes when lung tissue turns malignant."
      dek="Tumour vs. normal RNA-seq, shown as the V1 pipeline produced it — nothing is recalculated." />
  );

  // pd.to_numeric(errors="coerce") on the four numeric columns
  const df = useMemo<Frame | null>(() => {
    if (!deg || deg.rows.length === 0) return null;
    const numeric = ["log2FoldChange", "pvalue", "padj", "baseMean"].filter((c) => deg.columns.includes(c));
    return {
      ...deg,
      rows: deg.rows.map((r) => {
        const o: Row = { ...r };
        numeric.forEach((c) => (o[c] = num(r[c])));
        return o;
      }),
    };
  }, [deg]);

  const filtered = useMemo(() => {
    if (!df) return [];
    let rows = df.rows;
    if (search.trim() && df.columns.includes("gene_name")) {
      const m = containsMatcher(search.trim());
      rows = rows.filter((r) => r.gene_name !== null && m(String(r.gene_name)));
    }
    if (direction !== "All" && df.columns.includes("direction")) {
      rows = rows.filter((r) => String(r.direction) === direction);
    }
    return rows;
  }, [df, search, direction]);

  const volcano = useMemo<VPoint[]>(() => {
    if (!df || !df.columns.includes("log2FoldChange") || !df.columns.includes("padj")) return [];
    return filtered.map((r) => {
      const lfc = r.log2FoldChange as number;
      const padj = r.padj as number;
      const clipped = Number.isNaN(padj) ? NaN : Math.max(padj, 1e-300);
      const hover: [string, string][] = [];
      ["log2FoldChange", "padj", "pvalue", "baseMean"].forEach((c) => {
        if (df.columns.includes(c)) hover.push([c, cell(r[c], "float", c)]);
      });
      return { x: lfc, y: -Math.log10(clipped), up: lfc > 0, label: String(r.gene_name), hover };
    });
  }, [df, filtered]);

  if (!df) return <>{head}<Alert>Differential expression data could not be loaded.</Alert></>;

  const total = df.rows.length;
  const hasLfc = df.columns.includes("log2FoldChange");
  const up = hasLfc ? df.rows.filter((r) => (r.log2FoldChange as number) > 0).length : 0;
  const down = hasLfc ? df.rows.filter((r) => (r.log2FoldChange as number) < 0).length : 0;
  const significant = df.columns.includes("padj") ? df.rows.filter((r) => !Number.isNaN(r.padj as number)).length : total;

  const directionOptions = ["All"];
  if (df.columns.includes("direction")) {
    directionOptions.push(...[...new Set(df.rows.map((r) => r.direction).filter((d) => d !== null).map(String))].sort());
  }

  const tableRows = (df.columns.includes("padj") ? sortRows(filtered, "padj", true) : filtered).slice(0, 50);
  const displayCols = ["gene_name", "baseMean", "log2FoldChange", "pvalue", "padj", "direction"];
  const lfcMax = Math.max(...tableRows.map((r) => Math.abs(r.log2FoldChange as number)).filter(Number.isFinite), 1);

  return (
    <>
      {head}
      <Metrics items={[
        { label: "Significant DEGs", value: thousands(total) },
        { label: "Upregulated", value: thousands(up) },
        { label: "Downregulated", value: thousands(down) },
        { label: "Genes with FDR", value: thousands(significant) },
      ]} />

      <Section n="4.1" title="Explore Genes">
        <div className="controls">
          <Field label="Search gene">
            <input className="input search" placeholder="e.g. EGFR, TP53, KRAS" value={search} onChange={(e) => setSearch(e.target.value)} />
          </Field>
          <Field label="Expression direction">
            <select className="select" value={direction} onChange={(e) => setDirection(e.target.value)}>
              {directionOptions.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <div className="count">Showing <b>{thousands(filtered.length)}</b> genes</div>
        </div>

        {volcano.length > 0 && (
          <Figure tag="Fig. 4a" title="Differential Expression Landscape"
            sub="Each dot is a gene. Further right: higher in tumour. Higher up: more significant."
            source="Source · results/DEG_LUAD_primary_vs_normal_clean.csv · padj clipped at 1e-300">
            <Volcano pts={volcano} />
          </Figure>
        )}
      </Section>

      <Section n="4.2" title="Most Significant Genes" sub="Top 50 by adjusted p-value."
        right={<DownloadButton ghost sm label="Download Filtered DEG Results" fileName="LUAD_filtered_DEG_results.csv" text={() => toCsv(df, filtered)} />}>
        <DataTable frame={select(df, displayCols)} rows={tableRows}
          render={{ log2FoldChange: (v) => <Diverge v={v} max={lfcMax} />, padj: (v) => <P v={v} />, pvalue: (v) => <P v={v} /> }} />
      </Section>
    </>
  );
}
