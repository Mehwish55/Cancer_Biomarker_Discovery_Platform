import { FormEvent, useEffect, useRef, useState } from "react";
import { PageHead, Section } from "../components/ui";

type Pkg = "Essential" | "Advanced" | "Custom Research";

const TIERS: { id: Pkg; icon: string; price: string; lead: string; items: string[]; btn: string; hot?: boolean }[] = [
  { id: "Essential", icon: "🧪", price: "€200", lead: "Initial biomarker discovery", btn: "Request Essential",
    items: ["Differential expression", "Biomarker discovery", "ROC/AUC", "Pathway analysis", "Results tables", "Summary report"] },
  { id: "Advanced", icon: "⭐", price: "€500", lead: "Complete discovery & validation", btn: "Request Advanced", hot: true,
    items: ["ROC/AUC validation", "Machine learning", "Stability analysis", "Evidence integration", "Biomarker ranking", "Professional PDF report"] },
  { id: "Custom Research", icon: "🧬", price: "From €1,000", lead: "Complex or customized projects", btn: "Request Custom",
    items: ["Large datasets", "Multiple comparisons", "Custom workflows", "Additional validation", "Research-specific analysis", "Customized reporting"] },
];

const DATA_TYPES = [
  "Bulk RNA-seq / Gene Expression",
  "Single-cell RNA-seq",
  "Proteomics",
  "Genomics / Variant Data",
  "Multi-omics",
  "Other",
];

const ROADMAP: [string, string][] = [
  ["Bulk RNA-seq / Gene Expression", "Available"],
  ["Single-cell RNA-seq", "Coming next"],
  ["Proteomics", "Planned"],
  ["Genomics / Variant Analysis", "Planned"],
  ["Multi-omics Biomarker Discovery", "Planned"],
];

const HOW = [
  ["01", "Submit your data", "Provide your molecular dataset and available metadata."],
  ["02", "Data assessment", "We assess the dataset and determine the appropriate analysis workflow."],
  ["03", "Computational analysis", "OncoNexa performs biomarker discovery, validation and biological analysis."],
  ["04", "Results", "You receive analysis tables, figures and a professional report."],
];

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "ok" } | { kind: "invalid" } | { kind: "error"; detail: string };

/** Port of views/pricing.py :: show_pricing. The request form emails the team through /api/request (Resend). */
export default function Pricing() {
  const [pkg, setPkg] = useState<Pkg | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [f, setF] = useState({ name: "", organization: "", email: "", data_type: DATA_TYPES[0], dataset_size: "", cancer_type: "", project_description: "" });
  const formRef = useRef<HTMLDivElement>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((o) => ({ ...o, [k]: e.target.value }));

  useEffect(() => {
    if (pkg) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [pkg]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !f.email.trim() || !f.project_description.trim()) { setStatus({ kind: "invalid" }); return; }
    setStatus({ kind: "sending" });
    try {
      const r = await fetch("/api/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selected_package: pkg, ...f }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
      setStatus({ kind: "ok" });
    } catch (err) {
      setStatus({ kind: "error", detail: err instanceof Error ? err.message : String(err) });
    }
  };

  return (
    <>
      <PageHead title="Pricing & services"
        dek="From molecular data to evidence-supported biomarker candidates. Research-focused computational analysis for cancer biomarker discovery and validation." />

      <div className="free-tier">
        <div className="free-left">
          <div className="free-badge">🆓 Explore OncoNexa</div>
          <div className="free-price">€0</div>
        </div>
        <div className="free-mid">
          <p>Explore the OncoNexa biomarker discovery workflow using a preloaded reference dataset.</p>
          <ul>{["Preloaded reference analysis", "Biomarker discovery workflow", "Example validation results", "Interactive visualizations"].map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <a className="btn ghost-dark" href="#/overview">Explore the demo</a>
      </div>

      <Section title="Research analysis services" sub="Choose a package and tell us about your project. Every request is reviewed before analysis begins.">
        <div className="tiers">
          {TIERS.map((t, i) => (
            <div key={t.id} className={`tier${t.hot ? " hot" : ""}${pkg === t.id ? " picked" : ""}`} style={{ animationDelay: `${i * 110}ms` }}>
              {t.hot && <div className="tier-ribbon">Most complete</div>}
              <div className="tier-icon">{t.icon}</div>
              <div className="tier-name">{t.id}</div>
              <div className="tier-price">{t.price}</div>
              <div className="tier-lead">{t.lead}</div>
              <ul>{t.items.map((x) => <li key={x}>{x}</li>)}</ul>
              <button className={`btn ${t.hot ? "glow" : ""}`} onClick={() => { setPkg(t.id); setStatus({ kind: "idle" }); }}>{t.btn}</button>
            </div>
          ))}
        </div>
      </Section>

      {pkg && (
        <div className="request" ref={formRef} key={pkg}>
          <h2 className="h">📩 Request {pkg}</h2>
          <p className="muted">Tell us about your project and dataset. We will review your requirements and determine the appropriate workflow.</p>
          <form onSubmit={submit} noValidate>
            <div className="form-grid">
              <label className="field"><span>Name *</span><input className="input" value={f.name} onChange={set("name")} autoComplete="name" /></label>
              <label className="field"><span>Organization</span><input className="input" value={f.organization} onChange={set("organization")} autoComplete="organization" /></label>
              <label className="field wide"><span>Email *</span><input className="input" type="email" value={f.email} onChange={set("email")} autoComplete="email" /></label>
              <label className="field"><span>Data type</span>
                <select className="select" value={f.data_type} onChange={set("data_type")}>{DATA_TYPES.map((d) => <option key={d}>{d}</option>)}</select>
              </label>
              <label className="field"><span>Dataset size</span><input className="input" placeholder="e.g. 500 samples × 20,000 genes" value={f.dataset_size} onChange={set("dataset_size")} /></label>
              <label className="field wide"><span>Cancer / disease area</span><input className="input" placeholder="e.g. lung cancer, breast cancer" value={f.cancer_type} onChange={set("cancer_type")} /></label>
              <label className="field wide"><span>Project description *</span>
                <textarea className="input textarea" rows={6} placeholder="Briefly describe your research question, dataset and the analysis you need." value={f.project_description} onChange={set("project_description")} />
              </label>
            </div>
            <button className="btn glow big full" type="submit" disabled={status.kind === "sending"}>
              {status.kind === "sending" ? "Submitting…" : "Submit Analysis Request"}
            </button>
          </form>
          {status.kind === "invalid" && <div className="alert" style={{ marginTop: 16 }}>Please complete all required fields marked with *.</div>}
          {status.kind === "ok" && <>
            <div className="grounding" style={{ marginTop: 16 }}>Your analysis request has been submitted successfully.</div>
            <div className="notice" style={{ marginTop: 10 }}><span className="notice-i">ℹ️</span><span>Thank you. We will review your requirements and contact you by email regarding the appropriate OncoNexa analysis workflow.</span></div>
          </>}
          {status.kind === "error" && <>
            <div className="alert" style={{ marginTop: 16 }}>We could not submit your request at this time. Please try again later.</div>
            <p className="caveat">Technical details: {status.detail}</p>
          </>}
        </div>
      )}

      <Section title="Expanding analysis capabilities" sub="OncoNexa is being expanded to support additional molecular data types and biomarker workflows.">
        <div className="roadmap">
          {ROADMAP.map(([a, s], i) => (
            <div className="road" key={a} style={{ animationDelay: `${i * 90}ms` }}>
              <span className={`road-dot s${i === 0 ? 0 : i === 1 ? 1 : 2}`} />
              <span className="road-name">{a}</span>
              <span className={`pill s${i === 0 ? 0 : i === 1 ? 1 : 2}`}>{s}</span>
            </div>
          ))}
        </div>
        <p className="caveat">Pricing for advanced data types will depend on dataset complexity and analysis requirements.</p>
      </Section>

      <Section title="How the analysis service works">
        <div className="steps-grid four">
          {HOW.map(([n, t, d], i) => (
            <div className="step-card" key={n} style={{ animationDelay: `${i * 90}ms` }}>
              <span className="step-n">{n}</span><b>{t}</b><span>{d}</span>
            </div>
          ))}
        </div>
        <div className="notice" style={{ marginTop: 24 }}>
          <span className="notice-i">💡</span>
          <span>Need a customized biomarker analysis? Custom research projects are available from €1,000.</span>
        </div>
      </Section>
    </>
  );
}
