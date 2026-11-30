import { useMemo } from "react";
import { Data, colStats, has, isEmpty, num, select } from "../lib/data";
import { fixed, thousands } from "../lib/format";
import { Alert, Section } from "../components/ui";
import { CountUp } from "../components/motion";
import { EvidenceHeatmap, HeatLegend, HeroGalaxy, Pipeline } from "../components/showcase";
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

  const heatCols = ["ROC-AUC", "Sensitivity", "Specificity", "Stability", "ML", "DE", "Integrated"];
  const heatKeys = ["score_AUC", "score_sensitivity", "score_specificity", "score_stability", "score_ML", "score_DE", "integrated_score"];
  const heatRows = useMemo(() => {
    if (!ranking || !top15) return [];
    const topGenes = new Set(top15.rows.map((r) => String(r.gene_name)));
    return ranking.rows
      .filter((r) => topGenes.has(String(r.gene_name)))
      .sort((a, b) => num(b.integrated_score) - num(a.integrated_score))
      .map((r) => ({
        gene: String(r.gene_name),
        values: heatKeys.map((k) => (r[k] === null || r[k] === undefined || Number.isNaN(num(r[k])) ? null : num(r[k]))),
      }));
  }, [ranking, top15]); // eslint-disable-line react-hooks/exhaustive-deps

  const heroStats = [
    { v: thousands(n_degs), l: "Significant DEGs" },
    { v: String(n_candidates), l: "Candidates" },
    { v: String(n_top), l: "Top biomarkers" },
    { v: fixed(best_auc, 3), l: "Best ROC-AUC" },
  ];

  return (
    <>
      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-in">
          <div className="hero-copy">
            <div className="hero-kicker"><span className="live" />TCGA-LUAD · RNA-seq · {thousands(n_degs)} significant genes</div>
            <h1>Biomarker discovery in lung adenocarcinoma</h1>
            <p>Candidate biomarkers from TCGA-LUAD RNA-seq, ranked by combining differential expression, independent validation, ROC analysis, machine learning and stability.</p>
            <div className="hero-cta">
              <a className="btn glow" href="#/explorer">Explore the biomarkers</a>
              <a className="btn ghost-dark" href="#/assistant">Ask the AI assistant</a>
            </div>
            <div className="hero-stats">
              {heroStats.map((s, i) => (
                <div key={s.l} style={{ animationDelay: `${300 + i * 120}ms` }}>
                  <b><CountUp text={s.v} duration={1800} /></b>
                  <span>{s.l}</span>
                </div>
              ))}
            </div>
          </div>
          {field.length > 0 && (
            <div className="hero-viz">
              <HeroGalaxy genes={field} onPick={(g) => go("explorer", g)} />
              <div className="hero-legend">
                <span><i style={{ background: "#ff6b6b" }} />Higher in tumour</span>
                <span><i style={{ background: "#4da3ff" }} />Lower in tumour</span>
                <span><i style={{ background: "#beaaff" }} />Candidate</span>
                <span><i className="gold" />Top biomarker</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {heatRows.length > 0 && (
        <Section title="Evidence fingerprint of the top 15"
          sub="Every row is a biomarker and every column one line of evidence, from weak (amber) to strong (deep indigo). Select a gene to open it."
          right={<HeatLegend />}>
          <EvidenceHeatmap rows={heatRows} cols={heatCols} onPick={(g) => go("explorer", g)} />
        </Section>
      )}

      <Section title="From 5,337 genes to 15 biomarkers" sub="The pipeline every candidate passes through. Select a step to see its evidence.">
        <Pipeline steps={PIPELINE.map((p, i) => ({ label: p.v, stat: counts[i], href: `#/${p.to}` }))} />
      </Section>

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
              stability_score: (v) => <InBar v={v} color="linear-gradient(90deg, var(--teal-2), var(--teal))" />,
              log2FoldChange: (v) => <Diverge v={v} max={lfcMax} />,
              padj: (v) => <P v={v} />,
            }}
            caption="Source: results/final/LUAD_final_top15_biomarkers.csv"
          />
        ) : (
          <Alert>Top biomarker data could not be loaded.</Alert>
        )}
      </Section>
    </>
  );
}
