import { useEffect, useMemo, useState } from "react";
import { Data, num, select, sortRows } from "../lib/data";
import { fixed } from "../lib/format";
import { Alert, Field, Metrics, Notes, PageHead, Range, Section } from "../components/ui";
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
    <PageHead title="Integrated ranking"
      dek="The final ranking of the 40 candidates, combining six kinds of evidence. Scores are shown exactly as the validated reference analysis produced them." />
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
        { label: "Candidate biomarkers", value: ranking.rows.length },
        { label: "Highest integrated score", value: has("integrated_score") ? fixed(Math.max(...ranking.rows.map((r) => num(r.integrated_score))), 3) : "N/A" },
        { label: "Best rank", value: has("integrated_rank") ? Math.min(...ranking.rows.map((r) => num(r.integrated_rank))) : "N/A" },
        { label: "Best ROC-AUC", value: has("AUC") ? fixed(Math.max(...ranking.rows.map((r) => num(r.AUC))), 3) : "N/A" },
      ]} />

      <Section title="Top ranked biomarkers">
        <div className="controls">
          <Range label="Number of biomarkers to display" min={5} max={Math.min(40, display.length)} step={5} value={topN} onChange={setTopN} />
        </div>
        {has("integrated_score") && (
          <Figure title="Integrated evidence score" sub="Hover over a bar to see its six components. Select a row in the table to open that gene."
            source="Source: results/final/LUAD_integrated_biomarker_ranking.csv">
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
          labels={{ integrated_rank: "Rank", integrated_score: "Score", score_AUC: "AUC", score_sensitivity: "Sensitivity", score_specificity: "Specificity", score_stability: "Stability", score_ML: "ML", score_DE: "DE", AUC: "ROC-AUC" }}
          render={{ integrated_score: (v) => <InBar v={v} color="var(--up)" />, ...scoreR }} />
      </Section>

      {has("gene_name") && (
        <Section title="Explore an individual biomarker"
          right={
            <Field label="Biomarker">
              <select className="select gene" value={gene} onChange={(e) => setGene(e.target.value)}>
                {genes.map((g) => <option key={g}>{g}</option>)}
              </select>
            </Field>
          }>
          {selected && (
            <>
                            <Metrics items={[
                ...(has("integrated_rank") ? [{ label: "Integrated rank", value: Math.trunc(num(selected.integrated_rank)) }] : []),
                ...(has("integrated_score") ? [{ label: "Integrated score", value: fixed(num(selected.integrated_score), 3) }] : []),
                ...(has("AUC") ? [{ label: "ROC-AUC", value: fixed(num(selected.AUC), 3) }] : []),
              ]} />
              {avail.length > 0 && (
                <div style={{ marginTop: 32 }}>
                  <Figure title={<>Evidence components for <span className="gene">{gene}</span></>}>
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

      <Section title="How the integrated ranking works" sub="It combines six existing evidence components. This site only presents the official ranking; it does not change or recalculate it.">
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
