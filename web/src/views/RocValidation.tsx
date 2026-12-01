import { useEffect, useMemo, useState } from "react";
import { containsMatcher, Frame, num, Row, sortRows } from "../lib/data";
import { fixed, thousands } from "../lib/format";
import { toCsv } from "../lib/csv";
import { Alert, DownloadButton, Empty, Field, Metrics, PageHead, Section } from "../components/ui";
import { Figure, HBars } from "../components/charts";
import { DataTable } from "../components/Table";
import { InBar, P } from "../components/cells";

export default function RocValidation({ roc: rocIn, stats, ranking }: { roc: Frame | null; stats: Frame | null; ranking: Frame | null }) {
  const [search, setSearch] = useState("");
  const head = (
    <PageHead title="ROC and independent validation"
      dek="How well each candidate separates tumour from normal tissue, and how it held up in an independent cohort. Values come from the validated reference analysis." />
  );

  const roc = useMemo<Frame | null>(() => {
    if (!rocIn || rocIn.rows.length === 0) return null;
    const cols = ["AUC", "CI_lower", "CI_upper", "sensitivity", "specificity"].filter((c) => rocIn.columns.includes(c));
    return { ...rocIn, rows: rocIn.rows.map((r) => { const o: Row = { ...r }; cols.forEach((c) => (o[c] = num(r[c]))); return o; }) };
  }, [rocIn]);

  const filtered = useMemo(() => {
    if (!roc) return [];
    if (search.trim() && roc.columns.includes("gene_name")) {
      const m = containsMatcher(search.trim());
      return roc.rows.filter((r) => r.gene_name !== null && m(String(r.gene_name)));
    }
    return roc.rows;
  }, [roc, search]);

  const options = filtered.map((r) => r.gene_name).filter((g) => g !== null).map(String);
  const [selectedGene, setSelectedGene] = useState<string>("");
  useEffect(() => {
    if (!options.includes(selectedGene)) setSelectedGene(options[0] ?? "");
  }, [options.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!roc) return <>{head}<Alert>ROC/AUC results could not be loaded.</Alert></>;

  const hasAuc = roc.columns.includes("AUC");
  const aucs = roc.rows.map((r) => r.AUC as number).filter((v) => !Number.isNaN(v));
  const mean_auc = hasAuc ? aucs.reduce((a, b) => a + b, 0) / aucs.length : 0;
  const best_auc = hasAuc ? Math.max(...aucs) : 0;
  let best_gene = "N/A";
  if (hasAuc && roc.columns.includes("gene_name")) {
    const i = roc.rows.findIndex((r) => r.AUC === best_auc); // idxmax → first max
    best_gene = String(roc.rows[i].gene_name);
  }

  const aucSorted = hasAuc ? sortRows(filtered, "AUC", false) : [];
  const lo = Math.min(...filtered.map((r) => (r.CI_lower as number) ?? 1).filter(Number.isFinite), 0.95);
  const selected = filtered.find((r) => String(r.gene_name) === selectedGene);

  return (
    <>
      {head}
      <Metrics items={[
        { label: "Validated genes", value: thousands(roc.rows.length) },
        { label: "Mean ROC-AUC", value: fixed(mean_auc, 3) },
        { label: "Best ROC-AUC", value: fixed(best_auc, 3) },
        { label: "Best biomarker", value: best_gene, kind: "gene" },
      ]} />

      <Section title="Explore validation results">
        <div className="controls">
          <Field label="Search biomarker">
            <input className="input search" placeholder="e.g. EGFR, TP53, KRAS" value={search} onChange={(e) => setSearch(e.target.value)} />
          </Field>
          <div className="count">Showing <b>{thousands(filtered.length)}</b> biomarkers</div>
        </div>

        {hasAuc && (
          <Figure title="Diagnostic performance of validated biomarkers"
            sub="ROC-AUC for each gene, with its 95% confidence interval. Hover over a gene for sensitivity and specificity."
            source="Source: results/validation/LUAD_Top40_ROC_AUC_results.csv">
            {aucSorted.length ? (
              <HBars mode="dot" xTitle="ROC-AUC" domain={[Math.floor(lo * 100) / 100, 1]}
                items={aucSorted.map((r) => ({
                  label: String(r.gene_name), value: r.AUC as number,
                  lo: r.CI_lower as number, hi: r.CI_upper as number,
                  highlight: String(r.gene_name) === selectedGene,
                  hover: (["AUC", "CI_lower", "CI_upper", "sensitivity", "specificity"] as const)
                    .filter((c) => roc.columns.includes(c)).map((c) => [c, fixed(r[c] as number, 4)] as [string, string]),
                }))} />
            ) : <Empty>No biomarkers match this search.</Empty>}
          </Figure>
        )}
      </Section>

      {roc.columns.includes("gene_name") && filtered.length > 0 && (
        <Section title="Biomarker validation detail"
          right={
            <Field label="Biomarker">
              <select className="select gene" value={selectedGene} onChange={(e) => setSelectedGene(e.target.value)}>
                {options.map((g) => <option key={g}>{g}</option>)}
              </select>
            </Field>
          }>
          {selected && (
            <>
                            <Metrics items={[
                ...(roc.columns.includes("AUC") ? [{ label: "ROC-AUC", value: fixed(selected.AUC as number, 3) }] : []),
                ...(roc.columns.includes("sensitivity") ? [{ label: "Sensitivity", value: `${((selected.sensitivity as number) * 100).toFixed(1)}%` }] : []),
                ...(roc.columns.includes("specificity") ? [{ label: "Specificity", value: `${((selected.specificity as number) * 100).toFixed(1)}%` }] : []),
                ...(roc.columns.includes("CI_lower") ? [{ label: "95% CI", value: `${fixed(selected.CI_lower as number, 3)}–${fixed(selected.CI_upper as number, 3)}` }] : []),
              ]} />
            </>
          )}
        </Section>
      )}

      <Section title="Independent cohort validation" sub="Independent validation statistics from the validated reference analysis.">
        {stats && stats.rows.length ? (
          <DataTable frame={stats} maxHeight={460}
            render={{ AUC: (v) => <InBar v={v} lo={0.5} hi={1} />, p_value: (v) => <P v={v} />, FDR: (v) => <P v={v} /> }}
            caption="Source: results/validation/LUAD_Top40_validation_statistics.csv" />
        ) : <Empty>Independent validation statistics are not available.</Empty>}
      </Section>

      {ranking && ranking.rows.length > 0 && (
        <Section title="Validation ranking">
          <DataTable frame={ranking} maxHeight={460}
            render={{ pvalue: (v) => <P v={v} />, padj: (v) => <P v={v} /> }}
            caption="Source: results/validation/LUAD_Top40_final_validation_ranking.csv" />
        </Section>
      )}

      <Section title="Download validation results">
        <DownloadButton label="Download ROC/AUC Results" fileName="LUAD_ROC_AUC_validation_results.csv" text={() => toCsv(roc, filtered)} />
      </Section>
    </>
  );
}
