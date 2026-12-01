import { useMemo, useState } from "react";
import { containsMatcher, Frame, num, Row, select, sortRows } from "../lib/data";
import { cell, thousands } from "../lib/format";
import { toCsv } from "../lib/csv";
import { Alert, DownloadButton, Field, Metrics, PageHead, Section } from "../components/ui";
import { Figure, MAPlot, MAPoint, Volcano, VPoint } from "../components/charts";
import { DataTable } from "../components/Table";
import { Diverge, P } from "../components/cells";

/** Port of the reference branch of views/differential_expression.py (OncoNexa). */
export default function DifferentialExpression({ deg }: { deg: Frame | null }) {
  const [search, setSearch] = useState("");
  const [direction, setDirection] = useState("All");

  const head = (
    <PageHead title="Differential expression"
      dek="Explore the differential expression results from the preloaded reference tumor-versus-normal RNA-seq analysis. This page displays the validated reference analysis results directly and does not recalculate differential expression." />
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

  // significant_mask = padj.notna() & padj < 0.05
  const isSig = (r: Row) => (df && df.columns.includes("padj") ? !Number.isNaN(r.padj as number) && (r.padj as number) < 0.05 : true);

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

  // The volcano plots every gene (plot_df = df.copy()), coloured by Expression category.
  const volcano = useMemo<VPoint[]>(() => {
    if (!df || !df.columns.includes("log2FoldChange") || !df.columns.includes("padj")) return [];
    return df.rows.map((r) => {
      const lfc = r.log2FoldChange as number;
      const padj = r.padj as number;
      const clipped = Number.isNaN(padj) ? NaN : Math.max(padj, 1e-300);
      const hover: [string, string][] = [];
      ["log2FoldChange", "padj", "pvalue", "baseMean"].forEach((c) => {
        if (df.columns.includes(c)) hover.push([c, cell(r[c], "float", c)]);
      });
      const sig = isSig(r);
      return { x: lfc, y: -Math.log10(clipped), up: lfc > 0, ns: !(sig && lfc !== 0), label: String(r.gene_name), hover };
    });
  }, [df]); // eslint-disable-line react-hooks/exhaustive-deps

  const ma = useMemo<MAPoint[]>(() => {
    if (!df || !df.columns.includes("baseMean") || !df.columns.includes("log2FoldChange")) return [];
    return df.rows
      .filter((r) => !Number.isNaN(r.baseMean as number) && !Number.isNaN(r.log2FoldChange as number) && (r.baseMean as number) > 0)
      .map((r) => ({
        x: Math.log10(r.baseMean as number),
        y: r.log2FoldChange as number,
        label: String(r.gene_name),
        hover: [["baseMean", cell(r.baseMean, "float", "baseMean")], ["log2FoldChange", cell(r.log2FoldChange, "float", "log2FoldChange")]],
      }));
  }, [df]);

  if (!df) return <>{head}<Alert>Differential expression data could not be loaded.</Alert></>;

  const hasLfc = df.columns.includes("log2FoldChange");
  const sigRows = df.rows.filter(isSig);
  const significant = sigRows.length;
  const up = hasLfc ? sigRows.filter((r) => (r.log2FoldChange as number) > 0).length : 0;
  const down = hasLfc ? sigRows.filter((r) => (r.log2FoldChange as number) < 0).length : 0;
  const total = df.rows.length;

  const directionOptions = ["All"];
  if (df.columns.includes("direction")) {
    directionOptions.push(...[...new Set(df.rows.map((r) => r.direction).filter((d) => d !== null).map(String))].sort());
  }

  const tableRows = (df.columns.includes("padj") ? sortRows(filtered, "padj", true) : filtered).slice(0, 50);
  const displayCols = ["gene_name", "baseMean", "log2FoldChange", "pvalue", "padj", "direction"].filter((c) => df.columns.includes(c));
  const lfcMax = Math.max(...tableRows.map((r) => Math.abs(r.log2FoldChange as number)).filter(Number.isFinite), 1);

  return (
    <>
      {head}
      <Metrics items={[
        { label: "Significant DEGs", value: thousands(significant) },
        { label: "Upregulated", value: thousands(up) },
        { label: "Downregulated", value: thousands(down) },
        { label: "Genes analyzed", value: thousands(total) },
      ]} />

      <Section title="Explore genes">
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
      </Section>

      {volcano.length > 0 && (
        <Section title="Differential expression landscape">
          <Figure title="LUAD Differential Expression"
            sub="Each dot is a gene. Dashed lines mark |log₂FC| = 1 and an adjusted p-value of 0.05."
            source="Adjusted p-values are clipped at 1e-300.">
            <Volcano pts={volcano} height={560} thresholds={{ x: 1, y: -Math.log10(0.05) }} />
          </Figure>
        </Section>
      )}

      {ma.length > 0 && (
        <Section title="MA plot">
          <Figure title="LUAD MA Plot" sub="Fold change against average expression. Dots far from the dashed zero line change most between tumour and normal.">
            <MAPlot pts={ma} height={500} />
          </Figure>
        </Section>
      )}

      <Section title="Most significant genes" sub="The 50 genes with the lowest adjusted p-value."
        right={<DownloadButton ghost sm label="📥 Download Filtered DEG Results" fileName="LUAD_filtered_DEG_results.csv" text={() => toCsv(df, filtered)} />}>
        <DataTable frame={select(df, displayCols)} rows={tableRows}
          render={{ log2FoldChange: (v) => <Diverge v={v} max={lfcMax} />, padj: (v) => <P v={v} />, pvalue: (v) => <P v={v} /> }} />
      </Section>
    </>
  );
}
