import { useEffect, useMemo, useState } from "react";
import { Data, DATASETS } from "../lib/data";
import { buildGroundedContext, generateGroundedAnswer, getBiomarkerEvidence } from "../lib/evidence";
import { Alert, Metrics, PageHead } from "../components/ui";
import { GeneRack } from "../components/GeneRack";
import { Markdown } from "../components/Markdown";
import { go } from "../App";

const EXAMPLES = (g: string) => [
  ["Overall evidence", `Why is ${g} a strong biomarker candidate?`],
  ["ROC-AUC", `What is the ROC-AUC for ${g}?`],
  ["Machine learning", `What is the machine-learning evidence for ${g}?`],
  ["Stability", `How stable is ${g}?`],
  ["Differential expression", `What is the differential expression of ${g}?`],
];

export default function Assistant({ data, gene: routeGene }: { data: Data; gene?: string }) {
  const top15 = data.top15;
  const genes = useMemo(() => (top15 ? top15.rows.map((r) => r.gene_name).filter((g) => g !== null).map(String) : []), [top15]);
  const [gene, setGene] = useState<string>(routeGene && genes.includes(routeGene) ? routeGene : genes[0]);
  const [question, setQuestion] = useState(`Why is ${gene} a strong biomarker candidate?`);
  const [result, setResult] = useState<{ answer: string; json: string } | null>(null);

  useEffect(() => {
    if (routeGene && genes.includes(routeGene)) setGene(routeGene);
  }, [routeGene, genes]);

  // A new gene is a new question — like a Streamlit rerun, the old answer goes away.
  useEffect(() => {
    setQuestion(`Why is ${gene} a strong biomarker candidate?`);
    setResult(null);
  }, [gene]);

  const floatCols = useMemo(() => {
    const s = new Set<string>();
    DATASETS.forEach((n) => {
      const f = data[n];
      if (f) Object.entries(f.dtypes).forEach(([c, t]) => t === "float" && s.add(c));
    });
    return s;
  }, [data]);

  const head = (
    <PageHead n="03" kicker="AI Biomarker Assistant" title="Ask the evidence, not a language model."
      dek="Answers are assembled only from retrieved pipeline outputs. Nothing is generated, recalculated or inferred." />
  );

  if (!top15 || top15.rows.length === 0) return <>{head}<Alert>Biomarker data are unavailable.</Alert></>;

  const selected = top15.rows.find((r) => r.gene_name === gene)!;
  const auc = selected.AUC;
  const stab = selected.stability_score;

  const analyze = () => {
    const evidence = getBiomarkerEvidence(data, gene);
    const grounded = buildGroundedContext(evidence, gene, floatCols);
    const answer = generateGroundedAnswer(evidence, gene, question);
    setResult({ answer, json: JSON.stringify(grounded, null, 2) });
  };

  return (
    <>
      {head}
      <div className="assistant">
        <div>
          <p className="kicker" style={{ marginBottom: 10 }}>Select a biomarker</p>
          <div className="rack-narrow">
            <GeneRack rows={top15.rows} value={gene} onChange={(g) => go("assistant", g)} label="Select a biomarker" />
          </div>
        </div>

        <div>
          <h2 className="dossier-gene" style={{ fontSize: 64 }}>{gene}</h2>
          <Metrics items={[
            { label: "Validation Rank", value: selected.validation_rank === undefined || selected.validation_rank === null ? "N/A" : String(selected.validation_rank) },
            { label: "ROC-AUC", value: auc !== null && auc !== undefined ? Number(auc).toFixed(3) : "N/A" },
            { label: "ML Rank", value: selected.ML_rank === undefined || selected.ML_rank === null ? "N/A" : String(selected.ML_rank) },
            { label: "Stability", value: stab !== null && stab !== undefined ? Number(stab).toFixed(3) : "N/A" },
          ]} compact />

          <div style={{ marginTop: 32 }}>
            <form className="ask" onSubmit={(e) => { e.preventDefault(); analyze(); }}>
              <input aria-label="Ask a question" value={question} onChange={(e) => setQuestion(e.target.value)} />
              <button className="btn" type="submit">Analyze evidence</button>
            </form>
            <div className="chips">
              {EXAMPLES(gene).map(([label, q]) => (
                <button key={label} type="button" onClick={() => setQuestion(q)}>{label}</button>
              ))}
            </div>
          </div>

          {result && (
            <div className="answer" aria-live="polite">
              <Markdown text={result.answer} />
              <div className="grounding">
                <span className="dot" />
                Answer generated only from the retrieved V1 biomarker evidence.
              </div>
              <details className="sources">
                <summary>Evidence sources used</summary>
                <pre>{result.json}</pre>
              </details>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
