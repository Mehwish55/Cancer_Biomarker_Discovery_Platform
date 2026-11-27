import { useEffect, useMemo, useState } from "react";
import { Data, num, select, sortRows } from "../lib/data";
import { fixed } from "../lib/format";
import { Alert, Field, Gene, Metrics, Notes, PageHead, Range, Section } from "../components/ui";
import { Figure, HBars } from "../components/charts";
import { DataTable } from "../components/Table";
import { InBar } from "../components/cells";
import { go } from "../App";

const SCORE_COLS = ["score_AUC", "score_sensitivity", "score_specificity", "score_stability", "score_ML", "score_DE"];
const SCORE_LABEL: Record<string, string> = {
  score_AUC: "AUC", score_sensitivity: "Sensitivity", score_specificity: "Specificity",
  score_stability: "Stability", score_ML: "Machine learning", score_DE: "Differential expression",
};

export default function IntegratedRanking({ data }: { data: Data }) {
  const ranking = data.integrated_ranking;
  const display = useMemo(
    () => (ranking ? (ranking.columns.includes("integrated_rank") ? sortRows(ranking.rows, "integrated_rank", true) : ranking.rows) : []),
    [ranking],
  );
  const [topN, setTopN] = useState(Math.min(15, display.length));
  const genes = display.map((r) => r.gene_name).filter((g) => g !== null).map(String);
  const [gene, setGene] = useState(genes[0] ?? "");
  useEffect(() => { if (!genes.includes(gene)) setGene(genes[0] ?? ""); }, [genes.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  const head = (
    <PageHead n="09" kicker="Integrated Biomarker Ranking" title="Six lines of evidence, one ranking."
      dek="The final evidence-based ranking from the V1 pipeline. The integrated score is shown as produced — not recalculated." />
  );

  if (!ranking || ranking.rows.length === 0) return <>{head}<Alert>Integrated biomarker ranking data could not be loaded.</Alert></>;

  const has = (c: string) => ranking.columns.includes(c);
  const top = display.slice(0, topN);
  const cols = ["integrated_rank", "gene_name", "integrated_score", ...SCORE_COLS, "AUC"].filter(has);
  const selected = display.find((r) => r.gene_name === gene);
  const avail = selected ? SCORE_COLS.filter(has) : [];
  const scoreR = Object.fromEntries(SCORE_COLS.map((c) => [c, (v: unknown) => <InBar v={v as number} />]));

  return (
    <>
      {head}
      <Metrics items={[
        { label: "Candidate Biomarkers", value: ranking.rows.length },
        { label: "Highest Integrated Score", value: has("integrated_score") ? fixed(Math.max(...ranking.rows.map((r) => num(r.integrated_score))), 3) : "N/A" },
        { label: "Best Rank", value: has("integrated_rank") ? Math.min(...ranking.rows.map((r) => num(r.integrated_rank))) : "N/A" },
        { label: "Best ROC-AUC", value: has("AUC") ? fixed(Math.max(...ranking.rows.map((r) => num(r.AUC))), 3) : "N/A" },
      ]} />

      <Section n="9.1" title="Top Ranked Biomarkers">
        <div className="controls">
          <Range label="Number of biomarkers to display" min={5} max={Math.min(40, display.length)} step={5} value={topN} onChange={setTopN} />
        </div>
        {has("integrated_score") && (
          <Figure tag="Fig. 9a" title="Integrated Evidence Score" sub="Hover a bar for its six components. Click a row below to open the gene."
            source="Source · results/final/LUAD_integrated_biomarker_ranking.csv">
            <HBars xTitle="Integrated score" domain={[0, 1]}
              items={sortRows(top, "integrated_score", false).map((r) => ({
                label: String(r.gene_name), value: num(r.integrated_score), highlight: r.gene_name === gene,
                hover: ["integrated_rank", "AUC", ...SCORE_COLS].filter(has)
                  .map((c) => [c, c === "integrated_rank" ? String(r[c]) : fixed(num(r[c]), 3)] as [string, string]),
              }))} />
          </Figure>
        )}
        <div style={{ height: 32 }} />
        <DataTable frame={select(ranking, cols)} rows={top} maxHeight={560}
          onRowClick={(r) => go("explorer", String(r.gene_name))}
          labels={{ integrated_rank: "Rank", integrated_score: "Score", score_AUC: "AUC sc.", score_sensitivity: "Sens. sc.", score_specificity: "Spec. sc.", score_stability: "Stab. sc.", score_ML: "ML sc.", score_DE: "DE sc." }}
          render={{ integrated_score: (v) => <InBar v={v} color="var(--up)" />, ...scoreR }} />
      </Section>

      {has("gene_name") && (
        <Section n="9.2" title="Explore Individual Biomarker"
          right={
            <Field label="Select biomarker">
              <select className="select gene" value={gene} onChange={(e) => setGene(e.target.value)}>
                {genes.map((g) => <option key={g}>{g}</option>)}
              </select>
            </Field>
          }>
          {selected && (
            <>
              <p className="kicker" style={{ margin: 0 }}><Gene>{gene}</Gene></p>
              <Metrics items={[
                ...(has("integrated_rank") ? [{ label: "Integrated Rank", value: Math.trunc(num(selected.integrated_rank)) }] : []),
                ...(has("integrated_score") ? [{ label: "Integrated Score", value: fixed(num(selected.integrated_score), 3) }] : []),
                ...(has("AUC") ? [{ label: "ROC-AUC", value: fixed(num(selected.AUC), 3) }] : []),
              ]} />
              {avail.length > 0 && (
                <div style={{ marginTop: 32 }}>
                  <Figure tag="Fig. 9b" title={`Evidence Components — ${gene}`}>
                    <div className="bars">
                      {avail.map((c) => (
                        <div key={c} style={{ display: "contents" }}>
                          <div className="lbl">{SCORE_LABEL[c]}</div>
                          <div className="bar"><i style={{ width: `${Math.max(0, Math.min(1, num(selected[c]))) * 100}%` }} /></div>
                          <div className="val">{fixed(num(selected[c]), 3)}</div>
                        </div>
                      ))}
                    </div>
                  </Figure>
                </div>
              )}
            </>
          )}
        </Section>
      )}

      <Section n="9.3" title="How the Integrated Ranking Works" sub="It combines six existing evidence components. V2 provides a transparent interface — it does not modify or recalculate the official ranking.">
        <Notes items={[
          { t: "ROC/AUC", d: "Diagnostic performance" },
          { t: "Sensitivity", d: "True-positive rate" },
          { t: "Specificity", d: "True-negative rate" },
          { t: "Stability", d: "Reproducibility under resampling" },
          { t: "Machine learning", d: "Random Forest importance" },
          { t: "Differential expression", d: "Tumour vs. normal effect" },
        ]} />
        <p className="source">Source: results/final/LUAD_integrated_biomarker_ranking.csv</p>
      </Section>
    </>
  );
}
