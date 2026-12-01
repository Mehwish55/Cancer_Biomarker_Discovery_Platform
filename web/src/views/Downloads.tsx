import { go } from "../App";
import { PageHead, Section } from "../components/ui";

const ITEMS = [
  { i: "📄", t: "Professional OncoNexa report", d: "PDF with differential expression, discrimination, ML, stability, functional biology, interpretation and next steps." },
  { i: "🧬", t: "Differential expression results", d: "differential_expression.csv" },
  { i: "📊", t: "Expression matrix and metadata", d: "expression_matrix.csv · sample_metadata.csv" },
  { i: "📈", t: "ROC / AUC results", d: "roc_auc_results.csv" },
  { i: "🧠", t: "Machine learning results", d: "machine_learning_results.csv" },
  { i: "🔬", t: "Stability results", d: "stability_results.csv" },
];

/**
 * Mirrors the Streamlit "📥 Downloads" page. Without a completed customer
 * analysis it shows the same notice; the list previews what a report contains.
 */
export default function Downloads() {
  return (
    <>
      <PageHead title="OncoNexa reports & downloads" dek="Your report and every result table, ready to download once your analysis is complete." />

      <div className="notice">
        <span className="notice-i">ℹ️</span>
        <span>Upload your dataset and complete an analysis to generate the OncoNexa report and downloadable results.</span>
        <button className="btn sm glow" onClick={() => go("pricing")}>Request an Analysis</button>
      </div>

      <Section title="What you receive" sub="Every customer analysis comes with a professional PDF report and the full result tables.">
        <div className="deliverables">
          {ITEMS.map((x, k) => (
            <div className="deliverable" key={x.t} style={{ animationDelay: `${k * 80}ms` }}>
              <span className="d-icon">{x.i}</span>
              <div><b>{x.t}</b><span>{x.d}</span></div>
              <span className="d-lock">🔒</span>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
