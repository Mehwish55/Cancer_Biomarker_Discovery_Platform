import { go } from "../App";
import { PageHead, Section } from "../components/ui";

const STEPS = [
  { n: "01", t: "Data input", d: "Expression matrix and sample metadata" },
  { n: "02", t: "Differential expression", d: "DESeq2 / limma in R" },
  { n: "03", t: "Validation", d: "ROC/AUC on every candidate" },
  { n: "04", t: "Machine learning", d: "Feature importance and prediction" },
  { n: "05", t: "Stability", d: "Reproducibility across folds" },
  { n: "06", t: "Pathways", d: "GO and KEGG interpretation" },
  { n: "07", t: "Integrated ranking", d: "A prioritized shortlist" },
  { n: "08", t: "PDF report", d: "Tables, figures and next steps" },
];

/** Mirrors the Streamlit "🚀 New Analysis" page: customer analysis is locked and available by request. */
export default function NewAnalysis() {
  return (
    <>
      <PageHead title="New analysis" dek="Run the full OncoNexa biomarker workflow on your own gene-expression dataset." />

      <div className="locked">
        <div className="locked-art" aria-hidden="true">
          <svg viewBox="0 0 120 120" width="120" height="120">
            <defs><linearGradient id="lk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6a55f0" /><stop offset="1" stopColor="#0fb5a6" /></linearGradient></defs>
            <circle cx="60" cy="60" r="54" fill="none" stroke="url(#lk)" strokeWidth="3" strokeDasharray="6 8" className="spin" />
            <rect x="38" y="54" width="44" height="36" rx="8" fill="url(#lk)" />
            <path d="M46 54v-8a14 14 0 0 1 28 0v8" fill="none" stroke="url(#lk)" strokeWidth="6" strokeLinecap="round" />
            <circle cx="60" cy="70" r="5" fill="#fff" /><rect x="58" y="72" width="4" height="9" rx="2" fill="#fff" />
          </svg>
        </div>
        <div>
          <div className="locked-badge">🔒 Customer analysis is available by request.</div>
          <h2 className="locked-title">Analyze your own data with OncoNexa</h2>
          <p>The OncoNexa computational analysis workflow is currently available through our <b>request-based analysis service</b>.
            You can request an analysis by providing your project details, dataset information, and research objectives.</p>
          <button className="btn glow big" onClick={() => go("pricing")}>📩 Request an Analysis</button>
          <p className="caveat">The public demonstration remains available for exploring the platform and its biomarker discovery workflow.</p>
        </div>
      </div>

      <Section title="What your analysis includes" sub="The same eight-step workflow behind the reference analysis, applied to your dataset.">
        <div className="steps-grid">
          {STEPS.map((s, i) => (
            <div className="step-card" key={s.n} style={{ animationDelay: `${i * 70}ms` }}>
              <span className="step-n">{s.n}</span>
              <b>{s.t}</b>
              <span>{s.d}</span>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
