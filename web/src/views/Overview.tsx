import { useMemo } from "react";
import { Data, colStats, has, isEmpty, num } from "../lib/data";
import { fixed, thousands } from "../lib/format";
import { Section } from "../components/ui";
import { CountUp } from "../components/motion";
import { EvidenceHeatmap, HeatLegend, HeroGalaxy } from "../components/showcase";
import { FieldMap, FieldGene } from "../components/FieldMap";
import { go, RouteId } from "../App";

const FEATURES = [
  { i: "🔬", t: "Discover", d: "Identify candidate biomarkers from molecular and differential-expression data." },
  { i: "🤖", t: "Validate", d: "Combine ROC/AUC analysis, machine learning, and biomarker stability assessment." },
  { i: "🧬", t: "Interpret", d: "Connect candidate biomarkers with pathways, functional biology, and supporting evidence." },
  { i: "🏆", t: "Prioritize", d: "Integrate multiple evidence layers into a structured biomarker shortlist." },
];

const WORKFLOW: { n: string; t: string; d: string; to: RouteId }[] = [
  { n: "01", t: "Data Input", d: "Molecular / expression data", to: "new" },
  { n: "02", t: "Differential Expression", d: "Identify significant candidates", to: "expression" },
  { n: "03", t: "Candidate Discovery", d: "Explore biomarker candidates", to: "explorer" },
  { n: "04", t: "Validation", d: "ROC/AUC and validation evidence", to: "roc" },
  { n: "05", t: "Machine Learning", d: "Feature importance and prediction", to: "ml" },
  { n: "06", t: "Stability", d: "Assess reproducibility across folds", to: "stability" },
  { n: "07", t: "Functional Biology", d: "Pathways and biological interpretation", to: "pathways" },
  { n: "08", t: "Integrated Ranking", d: "Generate a prioritized shortlist", to: "ranking" },
];

const MODULES: { i: string; t: string; d: string; to: RouteId }[] = [
  { i: "🧬", t: "Biomarker Explorer", d: "Explore candidate biomarkers and evidence.", to: "explorer" },
  { i: "📊", t: "Differential Expression", d: "Inspect differential-expression results.", to: "expression" },
  { i: "📈", t: "ROC / Validation", d: "Evaluate diagnostic discrimination.", to: "roc" },
  { i: "🧠", t: "Machine Learning", d: "Explore ML-based biomarker evidence.", to: "ml" },
  { i: "🔬", t: "Biomarker Stability", d: "Assess reproducibility across validation folds.", to: "stability" },
  { i: "🧪", t: "Pathway Analysis", d: "Explore functional and pathway enrichment.", to: "pathways" },
  { i: "🏆", t: "Integrated Ranking", d: "Review combined biomarker prioritization.", to: "ranking" },
  { i: "💡", t: "AI Research Assistant", d: "Interact with biomarker evidence through an AI-assisted interface.", to: "assistant" },
];

function Label({ children }: { children: string }) {
  return <div className="onco-label">{children}</div>;
}

export default function Overview({ data }: { data: Data }) {
  const { deg, top15, integrated_ranking: ranking, roc_results } = data;

  const n_degs = deg ? deg.rows.length : 0;
  const n_candidates = ranking ? ranking.rows.length : 0;
  const n_top = top15 ? top15.rows.length : 0;
  const best_auc = roc_results && !isEmpty(roc_results) && has(roc_results, "AUC") ? colStats(roc_results, "AUC").max : 0;

  const field = useMemo<FieldGene[]>(() => {
    if (!deg) return [];
    const cand = new Set((ranking?.rows ?? []).map((r) => String(r.gene_name)));
    const top = new Map((top15?.rows ?? []).map((r) => [String(r.gene_name), Number(r.validation_rank)]));
    return deg.rows
      .map((r) => {
        const g = String(r.gene_name);
        return { gene: g, lfc: num(r.log2FoldChange), padj: num(r.padj), tier: (top.has(g) ? 2 : cand.has(g) ? 1 : 0) as 0 | 1 | 2, rank: top.get(g) };
      })
      .sort((a, b) => b.lfc - a.lfc);
  }, [deg, ranking, top15]);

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

  const refStats = [
    { i: "🧬", v: thousands(n_degs), l: "Significant DEGs" },
    { i: "🔬", v: String(n_candidates), l: "Candidates Evaluated" },
    { i: "🏆", v: String(n_top), l: "Prioritized Biomarkers" },
    { i: "📈", v: fixed(best_auc, 3), l: "Best ROC-AUC" },
  ];

  return (
    <>
      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-in">
          <div className="hero-copy">
            <div className="hero-kicker"><span className="live" />🧬 OncoNexa · Pan-cancer biomarker platform</div>
            <h1>AI-Powered Pan-Cancer <span className="grad-text">Biomarker Discovery</span></h1>
            <p>From molecular data to evidence-supported biomarker candidates. OncoNexa integrates statistical analysis, machine learning, validation, stability assessment, and biological interpretation into one streamlined research workflow.</p>
            <div className="hero-cta">
              <button className="btn glow" onClick={() => go("new")}>🚀 Start a New Analysis</button>
              <a className="btn ghost-dark" href="#reference" onClick={(e) => { e.preventDefault(); document.getElementById("reference")?.scrollIntoView({ behavior: "smooth" }); }}>📊 Explore Reference Analysis</a>
            </div>
            <div className="hero-stats">
              {refStats.map((s, i) => (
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

      <section className="section reveal-now">
        <Label>CORE CAPABILITIES</Label>
        <h2 className="h big">From discovery to biological interpretation</h2>
        <div className="features">
          {FEATURES.map((f, i) => (
            <div className={`feature f${i}`} key={f.t} style={{ animationDelay: `${i * 100}ms` }}>
              <span className="feature-i">{f.i}</span>
              <b>{f.t}</b>
              <span>{f.d}</span>
            </div>
          ))}
        </div>
      </section>

      <Section title="A structured path from data to candidate biomarkers" sub="INTEGRATED WORKFLOW · Select a step to open its evidence.">
        <div className="workflow">
          {WORKFLOW.map((w, i) => (
            <a className="wf-step" key={w.n} href={`#/${w.to}`} style={{ animationDelay: `${i * 80}ms` }}>
              <span className="wf-n">{w.n}</span>
              <b>{w.t}</b>
              <span>{w.d}</span>
            </a>
          ))}
        </div>
      </Section>

      <Section title="Explore the research workflow" sub="PLATFORM MODULES">
        <div className="modules">
          {MODULES.map((m, i) => (
            <a className="module" key={m.t} href={`#/${m.to}`} style={{ animationDelay: `${i * 60}ms` }}>
              <span className="module-i">{m.i}</span>
              <div><b>{m.t}</b><span>{m.d}</span></div>
              <span className="module-go">→</span>
            </a>
          ))}
        </div>
      </Section>

      <section className="section" id="reference">
        <Label>REFERENCE ANALYSIS</Label>
        <h2 className="h big">Explore a completed biomarker discovery analysis</h2>
        <p className="muted lead">Explore a validated reference analysis and see how OncoNexa connects differential expression, biomarker validation, machine learning, stability, pathway analysis, and integrated prioritization.</p>
        <div className="ref-stats">
          {refStats.map((s, i) => (
            <div className={`ref-stat a${i}`} key={s.l}>
              <span className="ref-i">{s.i}</span>
              <b><CountUp text={s.v} duration={1600} /></b>
              <span>{s.l}</span>
            </div>
          ))}
        </div>
      </section>

      {heatRows.length > 0 && (
        <Section title="Evidence fingerprint of the prioritized biomarkers"
          sub="Every row is a biomarker and every column one line of evidence, from weak (amber) to strong (deep indigo). Select a gene to open it."
          right={<HeatLegend />}>
          <EvidenceHeatmap rows={heatRows} cols={heatCols} onPick={(g) => go("explorer", g)} />
        </Section>
      )}

      {field.length > 0 && (
        <Section title="Where the biomarkers come from"
          sub={`Each square is one of the ${thousands(n_degs)} significant genes, sorted from most raised in tumour (top left) to most lowered (bottom right).`}>
          <FieldMap genes={field} onPick={(g) => go("explorer", g)} />
        </Section>
      )}

      <section className="cta-band">
        <div className="cta-glow" aria-hidden="true" />
        <h2>Ready to analyze your own cancer dataset?</h2>
        <p>Upload your expression matrix and sample metadata to run a customer-specific biomarker discovery workflow through OncoNexa.</p>
        <div className="hero-cta center">
          <button className="btn glow big" onClick={() => go("new")}>🚀 Start a New Analysis</button>
          <a className="btn ghost-dark big" href="#/pricing">See pricing</a>
        </div>
        <p className="cta-cap">A validated reference analysis is available for platform exploration.</p>
      </section>
    </>
  );
}
