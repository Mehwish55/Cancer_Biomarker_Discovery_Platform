import { useState } from "react";
import { Data, num, select, sortRows } from "../lib/data";
import { fixed } from "../lib/format";
import { Alert, Empty, Notes, PageHead, Range, Section } from "../components/ui";
import { Figure, HBars, Scatter, VBars } from "../components/charts";
import { DataTable } from "../components/Table";
import { InBar, Rank } from "../components/cells";

const first = (cols: string[], cands: string[]) => cands.find((c) => cols.includes(c)) ?? null;

export default function MachineLearning({ data }: { data: Data }) {
  const model_comparison = data.model_comparison;
  const rf = data.rf_importance;
  const ranking = data.integrated_ranking;
  const top15 = data.top15;

  const maxGenes = rf ? Math.min(40, rf.rows.length) : 5;
  const [topN, setTopN] = useState(Math.min(15, maxGenes));

  const head = (
    <PageHead n="06" kicker="Machine Learning Evidence" title="Which genes the classifier leans on."
      dek="Model-level performance and gene-level Random Forest importance, from the validated pipeline outputs." />
  );

  if (!model_comparison && !rf) return <>{head}<Alert>Machine learning results could not be loaded.</Alert></>;

  // ---- model comparison
  let modelBlock = <Alert>Model comparison results are not available.</Alert>;
  if (model_comparison && model_comparison.rows.length) {
    const display = ["model", "Model", "AUC_mean", "AUC_std", "accuracy_mean", "accuracy_std", "precision_mean",
      "precision_std", "recall_mean", "recall_std", "f1_mean", "f1_std"].filter((c) => model_comparison.columns.includes(c));
    const aucCol = first(model_comparison.columns, ["AUC_mean", "auc_mean", "AUC", "auc"]);
    const modelCol = first(model_comparison.columns, ["model", "Model", "algorithm"]);
    const minAuc = aucCol ? Math.min(...model_comparison.rows.map((r) => num(r[aucCol]))) : 0;
    modelBlock = (
      <div className="grid-2">
        <div>
          <DataTable frame={display.length ? select(model_comparison, display) : model_comparison}
            labels={{ AUC_mean: "AUC mean", AUC_std: "AUC sd" }}
            render={modelCol ? { [modelCol]: (v) => String(v).replace(/_/g, " ") } : undefined}
            caption="results/validation/ml/model_comparison.csv" />
        </div>
        {aucCol && modelCol && (
          <Figure tag="Fig. 6a" title="Model ROC-AUC Comparison">
            <VBars yTitle="ROC-AUC" domain={[Math.max(0, minAuc - 0.05), 1]}
              items={model_comparison.rows.map((r) => ({ label: String(r[modelCol]).replace(/_/g, " "), value: num(r[aucCol]) }))} />
          </Figure>
        )}
      </div>
    );
  }

  // ---- RF importance
  let rfBlock = <Alert>Random Forest feature importance results are not available.</Alert>;
  if (rf && rf.rows.length) {
    const geneCol = first(rf.columns, ["gene_name", "gene", "Gene"]);
    const impCol = first(rf.columns, ["importance", "feature_importance", "Importance"]);
    const rankCol = first(rf.columns, ["ML_rank", "ml_rank", "rank", "Rank"]);
    const plot = geneCol && impCol ? sortRows(rf.rows, impCol, false).slice(0, topN) : [];
    const maxImp = impCol ? Math.max(...rf.rows.map((r) => num(r[impCol]))) : 1;
    rfBlock = (
      <>
        {geneCol && impCol && (
          <>
            <div className="controls">
              <Range label="Number of genes to display" min={5} max={maxGenes} step={5} value={topN} onChange={setTopN} />
            </div>
            <Figure tag="Fig. 6b" title={`Top ${topN} ML Biomarkers`} sub={`Random Forest Feature Importance — Top ${topN} Genes`}
              source="Source · results/validation/ml/RandomForest_feature_importance.csv">
              <HBars mode="lollipop" xTitle="Feature importance" domain={[0, maxImp]} valueFmt={(v) => v.toFixed(4)}
                items={plot.map((r, i) => ({
                  label: String(r[geneCol]), value: num(r[impCol]), highlight: i === 0,
                  hover: [["importance", fixed(num(r[impCol]), 4)], ...(rankCol ? [[rankCol, String(r[rankCol])] as [string, string]] : [])],
                }))} />
            </Figure>
          </>
        )}
        <div style={{ height: 36 }} />
        <h3 className="h3">Gene-Level ML Evidence</h3>
        <DataTable frame={rf} maxHeight={380} render={{ importance: (v) => <InBar v={v} hi={maxImp} digits={4} /> }} />
      </>
    );
  }

  // ---- ML vs integrated
  let vsBlock = <Alert>Integrated ranking data is not available.</Alert>;
  if (ranking && ranking.rows.length) {
    const req = ["gene_name", "ML_rank", "integrated_rank"].filter((c) => ranking.columns.includes(c));
    if (req.length === 3) {
      const comp = sortRows(ranking.rows, "integrated_rank", true);
      vsBlock = (
        <div className="grid-2" style={{ gridTemplateColumns: "1.6fr 1fr" }}>
          <Figure tag="Fig. 6c" title="ML Rank vs Integrated Rank"
            sub="Relationship between ML ranking and integrated ranking. Rank 1 is best; points on the dashed line agree.">
            <Scatter height={460} diagonal reverseX reverseY xTitle="Random Forest ML rank" yTitle="Integrated biomarker rank"
              pts={comp.map((r) => ({
                x: num(r.ML_rank), y: num(r.integrated_rank), label: String(r.gene_name),
                highlight: num(r.integrated_rank) <= 3,
                hover: [["ML_rank", String(r.ML_rank)], ["integrated_rank", String(r.integrated_rank)]],
              }))} />
          </Figure>
          <DataTable frame={select(ranking, req)} rows={comp} maxHeight={470}
            labels={{ ML_rank: "ML rank", integrated_rank: "Integrated" }}
            render={{ ML_rank: (v) => <Rank v={v} />, integrated_rank: (v) => <Rank v={v} /> }} />
        </div>
      );
    } else {
      vsBlock = <Empty>Integrated ranking does not contain the required ML ranking columns.</Empty>;
    }
  }

  // ---- top biomarkers ML evidence
  let topBlock = <Alert>Top biomarker data is not available.</Alert>;
  if (top15 && top15.rows.length) {
    const cols = ["gene_name", "ML_rank", "AUC", "stability_score", "integrated_score", "integrated_rank"].filter((c) => top15.columns.includes(c));
    topBlock = cols.length ? (
      <DataTable frame={select(top15, cols)} rows={top15.columns.includes("ML_rank") ? sortRows(top15.rows, "ML_rank", true) : top15.rows}
        render={{ AUC: (v) => <InBar v={v} lo={0.9} hi={1} />, stability_score: (v) => <InBar v={v} color="var(--ink-3)" /> }} />
    ) : <Empty>ML-related columns are not available in the top biomarker table.</Empty>;
  }

  return (
    <>
      {head}
      <Section n="6.1" title="Model Performance" sub="Machine learning models evaluated during biomarker validation.">{modelBlock}</Section>
      <Section n="6.2" title="Random Forest Feature Importance" sub="Higher importance = greater contribution to the model's predictions.">{rfBlock}</Section>
      <Section n="6.3" title="ML Contribution to Integrated Ranking">{vsBlock}</Section>
      <Section n="6.4" title="Top Biomarkers — ML Evidence">{topBlock}</Section>
      <Section n="6.5" title="How to Interpret the ML Evidence">
        <Notes items={[
          { t: "Model performance", d: "Higher ROC-AUC means a stronger ability to distinguish the evaluated classes." },
          { t: "Feature importance", d: "Genes with higher importance contributed more strongly to the Random Forest." },
          { t: "ML ranking", d: "A lower ML rank is a stronger position in the ML-based prioritisation." },
          { t: "Integrated ranking", d: "ML is one component — read it alongside expression, validation, ROC and stability." },
        ]} />
        <p className="caveat">Machine learning evidence alone does not establish biological causality or clinical utility.</p>
      </Section>
    </>
  );
}
