import { useState } from "react";
import { Data, DType, Frame, num, Row, sortRows } from "../lib/data";
import { fixed } from "../lib/format";
import { Alert, Empty, Metrics, Notes, PageHead, Range, Section } from "../components/ui";
import { Figure, HBars, Scatter } from "../components/charts";
import { DataTable } from "../components/Table";
import { InBar, Rank } from "../components/cells";

const first = (cols: string[], cands: string[]) => cands.find((c) => cols.includes(c)) ?? null;

export default function Stability({ data }: { data: Data }) {
  const stability = data.stability;
  const ranking = data.integrated_ranking;
  const top15 = data.top15;
  const maxGenes = stability ? Math.min(40, stability.rows.length) : 5;
  const [topN, setTopN] = useState(Math.min(15, maxGenes));

  const head = (
    <PageHead n="07" kicker="Biomarker Stability" title="Does the gene keep getting picked when the data is resampled?"
      dek="Consistency of selection across repeated resampling — a reproducibility layer on top of the other evidence." wide />
  );

  if (!stability || stability.rows.length === 0) return <>{head}<Alert>Biomarker stability results could not be loaded.</Alert></>;
  const geneCol = first(stability.columns, ["gene_name", "gene", "Gene"]);
  if (!geneCol) return <>{head}<Alert>The stability dataset does not contain a gene identifier column.</Alert></>;
  const sCol = first(stability.columns, ["stability_score", "stability", "Stability", "mean_stability"]);

  const scores = sCol ? stability.rows.map((r) => num(r[sCol])).filter((v) => !Number.isNaN(v)) : [];
  const best = scores.length ? Math.max(...scores) : NaN;
  const mean = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : NaN;
  const stable = sCol ? stability.rows.filter((r) => num(r[sCol]) >= 0.8).length : 0;

  // ---- stability vs integrated ranking (inner merge on gene_name)
  let comparison: Row[] = [];
  let compFrame: Frame | null = null;
  let compMsg: string | null = null;
  if (ranking && ranking.rows.length && sCol) {
    if (ranking.columns.includes("gene_name") && ranking.columns.includes("integrated_rank")) {
      const withScore = ranking.columns.includes("integrated_score");
      const sMap = new Map<string, Row[]>();
      stability.rows.forEach((r) => {
        const k = String(r[geneCol]);
        sMap.set(k, [...(sMap.get(k) ?? []), r]);
      });
      comparison = ranking.rows.flatMap((r) =>
        (sMap.get(String(r.gene_name)) ?? []).map((s) => ({
          gene_name: r.gene_name, integrated_rank: r.integrated_rank,
          ...(withScore ? { integrated_score: r.integrated_score } : {}),
          [sCol]: s[sCol],
        })),
      );
      const cols = ["gene_name", "integrated_rank", ...(withScore ? ["integrated_score"] : []), sCol];
      const dtypes: Record<string, DType> = {};
      cols.forEach((c) => (dtypes[c] = c === sCol ? stability.dtypes[sCol] : ranking.dtypes[c]));
      compFrame = { name: "comparison", columns: cols, dtypes, rows: comparison };
      if (!comparison.length) compMsg = "No matching genes were found between the stability and integrated ranking datasets.";
    } else compMsg = "Integrated ranking does not contain the required columns.";
  } else compMsg = "Integrated ranking or stability score information is not available.";

  // ---- top15 stability (left merges)
  let topFrame: Frame | null = null;
  if (top15 && top15.rows.length && sCol && top15.columns.includes("gene_name")) {
    const sMap = new Map(stability.rows.map((r) => [String(r[geneCol]), r[sCol]]));
    const withVal = top15.columns.includes("validation_rank");
    const rows = top15.rows.map((r) => ({
      gene_name: r.gene_name, [sCol]: sMap.get(String(r.gene_name)) ?? null,
      ...(withVal ? { validation_rank: r.validation_rank } : {}),
    }));
    const cols = ["gene_name", sCol, ...(withVal ? ["validation_rank"] : [])];
    topFrame = {
      name: "top", columns: cols,
      dtypes: { gene_name: "str", [sCol]: "float", validation_rank: "int" },
      rows: sortRows(rows, sCol, false),
    };
  }

  const ranked = sCol ? sortRows(stability.rows, sCol, false).slice(0, topN) : [];
  const hoverExtra = ["ML_rank", "integrated_rank"].filter((c) => stability.columns.includes(c));

  return (
    <>
      {head}
      <Metrics items={[
        { label: "Biomarkers Evaluated", value: stability.rows.length },
        { label: "Highest Stability", value: sCol ? fixed(best, 3) : "N/A" },
        { label: "Mean Stability", value: sCol ? fixed(mean, 3) : "N/A" },
        { label: "Highly Stable ≥0.80", value: sCol ? stable : "N/A" },
      ]} />

      {sCol && (
        <Section n="7.1" title="Stability Ranking">
          <div className="controls">
            <Range label="Number of biomarkers to display" min={5} max={maxGenes} step={5} value={topN} onChange={setTopN} />
          </div>
          <Figure tag="Fig. 7a" title="Most Stable Biomarker Candidates" source="Source · results/validation/ml/biomarker_stability.csv">
            <HBars xTitle="Stability score" domain={[0, 1]}
              items={ranked.map((r) => ({
                label: String(r[geneCol]), value: num(r[sCol]), highlight: num(r[sCol]) >= 0.8,
                hover: [["stability_score", fixed(num(r[sCol]), 4)], ...hoverExtra.map((c) => [c, String(r[c])] as [string, string])],
              }))} />
          </Figure>
          <p className="caveat">Red bars mark highly stable genes (score ≥ 0.80).</p>
        </Section>
      )}

      <Section n="7.2" title="Biomarker Stability Results" sub="Stability measurements generated by the underlying pipeline.">
        <DataTable frame={stability} maxHeight={420} render={sCol ? { [sCol]: (v) => <InBar v={v} />, stability_rank: (v) => <Rank v={v} /> } : undefined} />
      </Section>

      <Section n="7.3" title="Stability vs Integrated Biomarker Ranking"
        sub="Do genes that rank highly overall also hold up under resampling?">
        {compFrame && comparison.length ? (
          <div className="grid-2" style={{ gridTemplateColumns: "1.6fr 1fr" }}>
            <Figure tag="Fig. 7b" title="Integrated Ranking vs Biomarker Stability">
              <Scatter height={440} reverseX xTitle="Integrated rank (1 = best)" yTitle="Stability score"
                pts={comparison.map((r) => ({
                  x: num(r.integrated_rank), y: num(r[sCol!]), label: String(r.gene_name),
                  highlight: num(r[sCol!]) >= 0.8,
                  hover: [["integrated_rank", String(r.integrated_rank)], [sCol!, fixed(num(r[sCol!]), 4)]],
                }))} />
            </Figure>
            <DataTable frame={compFrame} rows={sortRows(comparison, "integrated_rank", true)} maxHeight={450}
              labels={{ integrated_rank: "Int. rank", integrated_score: "Int. score", [sCol!]: "Stability" }} />
          </div>
        ) : <Empty>{compMsg}</Empty>}
      </Section>

      {topFrame && (
        <Section n="7.4" title="Stability of Top Biomarker Candidates">
          <DataTable frame={topFrame} render={{ [sCol!]: (v) => <InBar v={v} /> }} />
        </Section>
      )}

      <Section n="7.5" title="How to Interpret Stability">
        <Notes items={[
          { t: "What it means", d: "A stable biomarker stays selected or important across repeated resampling." },
          { t: "Higher is better", d: "A higher score means more consistent selection under the pipeline's resampling." },
          { t: "Why it matters", d: "Strong expression with poor stability may just be sampling noise." },
          { t: "How to use it", d: "Read it with expression, validation, ROC, ML and pathway evidence — never alone." },
        ]} />
        <p className="caveat">Stability does not establish clinical validity or biological causality.</p>
      </Section>
    </>
  );
}
