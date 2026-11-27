import { useMemo } from "react";
import { Data, colStats, has, isEmpty, num, select } from "../lib/data";
import { fixed, thousands } from "../lib/format";
import { Alert, Metrics, PageHead, Section } from "../components/ui";
import { DataTable } from "../components/Table";
import { FieldMap, FieldGene } from "../components/FieldMap";
import { Figure } from "../components/charts";
import { Diverge, InBar, P } from "../components/cells";
import { go, RouteId } from "../App";

const PIPELINE: { k: string; v: string; d?: string; to?: RouteId }[] = [
  { k: "01", v: "Differential Expression", to: "expression" },
  { k: "02", v: "Candidate Selection", to: "ranking" },
  { k: "03", v: "Independent Validation", to: "roc" },
  { k: "04", v: "ROC/AUC", to: "roc" },
  { k: "05", v: "Machine Learning", to: "ml" },
  { k: "06", v: "Stability", to: "stability" },
  { k: "07", v: "Integrated Ranking", to: "ranking" },
];

export default function Overview({ data }: { data: Data }) {
  const { deg, top15, integrated_ranking: ranking, roc_results } = data;

  const n_degs = deg ? deg.rows.length : 0;
  const n_candidates = ranking ? ranking.rows.length : 0;
  const n_top = top15 ? top15.rows.length : 0;
  // metric_value(roc_results, "AUC", 0) → max
  const best_auc = roc_results && !isEmpty(roc_results) && has(roc_results, "AUC") ? colStats(roc_results, "AUC").max : 0;

  const field = useMemo<FieldGene[]>(() => {
    if (!deg) return [];
    const cand = new Set((ranking?.rows ?? []).map((r) => String(r.gene_name)));
    const top = new Map((top15?.rows ?? []).map((r) => [String(r.gene_name), Number(r.validation_rank)]));
    return deg.rows
      .map((r) => {
        const g = String(r.gene_name);
        return {
          gene: g, lfc: num(r.log2FoldChange), padj: num(r.padj),
          tier: (top.has(g) ? 2 : cand.has(g) ? 1 : 0) as 0 | 1 | 2, rank: top.get(g),
        };
      })
      .sort((a, b) => b.lfc - a.lfc);
  }, [deg, ranking, top15]);

  const columns = ["gene_name", "validation_rank", "AUC", "stability_score", "ML_rank", "log2FoldChange", "padj"];
  const lfcMax = top15 ? Math.max(...top15.rows.map((r) => Math.abs(num(r.log2FoldChange)))) : 1;

  return (
    <>
      <PageHead
        n="01" kicker="Overview · lung adenocarcinoma" wide
        title={<>{thousands(n_degs)} genes in. {n_top} biomarkers out.</>}
        dek="TCGA-LUAD tumour vs. normal RNA-seq, filtered through independent validation, ROC, machine learning and stability."
      />

      <Metrics items={[
        { label: "Significant DEGs", value: thousands(n_degs) },
        { label: "Candidates", value: n_candidates },
        { label: "Top Biomarkers", value: n_top },
        { label: "Best ROC-AUC", value: fixed(best_auc, 3) },
      ]} />

      {field.length > 0 && (
        <div style={{ marginTop: 40 }}>
          <Figure tag="Fig. 1" title="Every significant gene, one cell each"
            sub="Most tumour-up genes top-left, most tumour-down bottom-right. The biomarkers sit at the extremes.">
            <FieldMap genes={field} onPick={(g) => go("explorer", g)} />
          </Figure>
        </div>
      )}

      <Section n="1.1" title="Top Biomarker Candidates" sub="Click a row to open the gene's full evidence."
        right={<button className="btn ghost sm" onClick={() => go("ranking")}>Full ranking →</button>}>
        {top15 && !isEmpty(top15) ? (
          <DataTable
            frame={select(top15, columns)}
            maxHeight={640}
            onRowClick={(r) => go("explorer", String(r.gene_name))}
            labels={{ validation_rank: "Val. rank", stability_score: "Stability", ML_rank: "ML rank", AUC: "ROC-AUC" }}
            render={{
              AUC: (v) => <InBar v={v} lo={0.9} hi={1} />,
              stability_score: (v) => <InBar v={v} color="var(--ink-3)" />,
              log2FoldChange: (v) => <Diverge v={v} max={lfcMax} />,
              padj: (v) => <P v={v} />,
            }}
            caption="results/final/LUAD_final_top15_biomarkers.csv"
          />
        ) : (
          <Alert>Top biomarker data could not be loaded.</Alert>
        )}
      </Section>

      <Section n="1.2" title="Evidence Pipeline">
        <ol className="pipeline">
          {PIPELINE.map((p, i) => {
            const d = [
              `${thousands(n_degs)} genes`,
              `${n_candidates} genes`,
              `${data.validation_stats?.rows.length ?? 0} genes`,
              `max ${fixed(best_auc, 3)}`,
              `${data.model_comparison?.rows.length ?? 0} models`,
              `${data.stability?.rows.length ?? 0} genes`,
              `top ${n_top}`,
            ][i];
            return (
              <li key={p.k}>
                <a href={p.to ? `#/${p.to}` : undefined}>
                  <div className="k">{p.k}</div>
                  <div className="v">{p.v}</div>
                  <div className="d">{d}</div>
                </a>
              </li>
            );
          })}
        </ol>
      </Section>
    </>
  );
}
