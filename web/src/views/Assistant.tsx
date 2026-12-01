import { useEffect, useMemo, useState } from "react";
import { Data, DATASETS } from "../lib/data";
import { buildGroundedContext, generateGroundedAnswer, getBiomarkerEvidence } from "../lib/evidence";
import { Alert, GenePicker, Metrics, PageHead } from "../components/ui";
import { Markdown } from "../components/Markdown";
import { go } from "../App";

const EXAMPLES = (g: string) => [
  ["ROC-AUC", `What is the ROC-AUC for ${g}?`],
  ["machine-learning evidence", `What is the machine-learning evidence for ${g}?`],
  ["stability", `How stable is ${g}?`],
  ["differential expression", `What is the differential expression of ${g}?`],
  ["overall evidence", `Why is ${g} a strong biomarker candidate?`],
];

export default function Assistant({ data, gene: routeGene }: { data: Data; gene?: string }) {
  const top15 = data.top15;
  const genes = useMemo(() => (top15 ? top15.rows.map((r) => r.gene_name).filter((g) => g !== null).map(String) : []), [top15]);
  const [gene, setGene] = useState<string>(routeGene && genes.includes(routeGene) ? routeGene : genes[0]);
  const [question, setQuestion] = useState(`Why is ${gene} a strong biomarker candidate?`);
  const [result, setResult] = useState<{ answer: string; json: string } | null>(null);

  useEffect(() => { if (routeGene && genes.includes(routeGene)) setGene(routeGene); }, [routeGene, genes]);

  // A new gene is a new question; like a Streamlit rerun, the old answer goes away.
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
    <PageHead title="AI biomarker assistant"
      dek="Ask about one of the top candidates. Answers are built only from the pipeline's existing results. Nothing is invented or recalculated." />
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

  const ex = EXAMPLES(gene);

  return (
    <>
      {head}

      <div style={{ marginTop: 36 }}>
        <GenePicker genes={genes} value={gene} onChange={(g) => go("assistant", g)} label="Biomarker" />
      </div>

      <div className="gene-head"><h2 className="gene-name">{gene}</h2></div>
      <Metrics items={[
        { label: "Validation rank", value: selected.validation_rank === undefined || selected.validation_rank === null ? "N/A" : String(selected.validation_rank) },
        { label: "ROC-AUC", value: auc !== null && auc !== undefined ? Number(auc).toFixed(3) : "N/A" },
        { label: "ML rank", value: selected.ML_rank === undefined || selected.ML_rank === null ? "N/A" : String(selected.ML_rank) },
        { label: "Stability", value: stab !== null && stab !== undefined ? Number(stab).toFixed(3) : "N/A" },
      ]} />

      <div style={{ marginTop: 48, maxWidth: 820 }}>
        <label className="field" htmlFor="q"><span>Your question</span></label>
        <form className="ask" onSubmit={(e) => { e.preventDefault(); analyze(); }}>
          <input id="q" className="input" value={question} onChange={(e) => setQuestion(e.target.value)} />
          <button className="btn" type="submit">Analyze evidence</button>
        </form>
        <p className="try">
          You can ask about{" "}
          {ex.map(([label, q], i) => (
            <span key={label}>
              <button type="button" className="linkbtn" onClick={() => setQuestion(q)}>{label}</button>
              {i < ex.length - 2 ? ", " : i === ex.length - 2 ? " or " : "."}
            </span>
          ))}
        </p>
      </div>

      {result && (
        <div className="answer" aria-live="polite">
          <Markdown text={result.answer} />
          <div className="grounding">Answer generated only from the retrieved reference biomarker evidence.</div>
          <details className="sources">
            <summary>Show the evidence sources used</summary>
            <pre>{result.json}</pre>
          </details>
        </div>
      )}
    </>
  );
}
