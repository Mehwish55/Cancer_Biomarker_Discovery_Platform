import { Fragment, useMemo } from "react";
import { Data, colStats, has, isEmpty, num, select } from "../lib/data";
import { fixed, thousands } from "../lib/format";
import { Alert, Metrics, PageHead, Section } from "../components/ui";
import { DataTable } from "../components/Table";
import { FieldMap, FieldGene } from "../components/FieldMap";
import { Diverge, InBar, P } from "../components/cells";
import { go, RouteId } from "../App";

const PIPELINE: { v: string; to: RouteId }[] = [
  { v: "Differential expression", to: "expression" },
  { v: "Candidate selection", to: "ranking" },
  { v: "Independent validation", to: "roc" },
  { v: "ROC/AUC", to: "roc" },
  { v: "Machine learning", to: "ml" },
  { v: "Stability", to: "stability" },
  { v: "Integrated ranking", to: "ranking" },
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

  const counts = [
    `${thousands(n_degs)} genes`,
    `${n_candidates} genes`,
    `${data.validation_stats?.rows.length ?? 0} genes`,
    `best ${fixed(best_auc, 3)}`,
    `${data.model_comparison?.rows.length ?? 0} models`,
    `${data.stability?.rows.length ?? 0} genes`,
    `top ${n_top}`,
  ];

  return (
    <>
      <PageHead
        title="Biomarker discovery in lung adenocarcinoma"
        dek="Candidate biomarkers from TCGA-LUAD RNA-seq, ranked by combining differential expression, independent validation, ROC analysis, machine learning and stability."
      />

      <Metrics items={[
        { label: "Significant DEGs", value: thousands(n_degs) },
        { label: "Candidates", value: n_candidates },
        { label: "Top biomarkers", value: n_top },
        { label: "Best ROC-AUC", value: fixed(best_auc, 3) },
      ]} />

      {field.length > 0 && (
        <Section title="Where the biomarkers come from"
          sub="Each square is one of the 5,337 significant genes, sorted from most raised in tumour (top left) to most lowered (bottom right). The 15 top biomarkers are all among the most strongly raised.">
          <FieldMap genes={field} onPick={(g) => go("explorer", g)} />
        </Section>
      )}

      <Section title="Top biomarker candidates" sub="Select a gene to see all of its evidence."
        right={<button className="btn ghost sm" onClick={() => go("ranking")}>Full ranking</button>}>
        {top15 && !isEmpty(top15) ? (
          <DataTable
            frame={select(top15, columns)}
            maxHeight={760}
            onRowClick={(r) => go("explorer", String(r.gene_name))}
            labels={{ validation_rank: "Validation rank", stability_score: "Stability", ML_rank: "ML rank", AUC: "ROC-AUC", padj: "Adjusted p" }}
            render={{
              AUC: (v) => <InBar v={v} lo={0.9} hi={1} />,
              stability_score: (v) => <InBar v={v} color="#8aa0b8" />,
              log2FoldChange: (v) => <Diverge v={v} max={lfcMax} />,
              padj: (v) => <P v={v} />,
            }}
            caption="Source: results/final/LUAD_final_top15_biomarkers.csv"
          />
        ) : (
          <Alert>Top biomarker data could not be loaded.</Alert>
        )}
      </Section>

      <Section title="Evidence pipeline">
        <div className="flow">
          {PIPELINE.map((p, i) => (
            <Fragment key={p.v}>
              {i > 0 && <span className="arr">→</span>}
              <span><a href={`#/${p.to}`}>{p.v}</a><span className="n">{counts[i]}</span></span>
            </Fragment>
          ))}
        </div>
      </Section>
    </>
  );
}
