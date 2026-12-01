import { ReactNode, useMemo, useState } from "react";
import { Data, Value } from "../lib/data";
import { getBiomarkerEvidence } from "../lib/evidence";
import { Alert, GenePicker, PageHead, Ring } from "../components/ui";
import { CountUp } from "../components/motion";

// _safe_float / _safe_int from views/evidence_explorer.py
const safeFloat = (v: Value | undefined, d = 3) => {
  if (v === null || v === undefined) return "N/A";
  const n = Number(v);
  return Number.isNaN(n) && typeof v !== "number" ? "N/A" : Number.isFinite(n) ? n.toFixed(d) : String(n);
};
const safeInt = (v: Value | undefined) => {
  if (v === null || v === undefined) return "N/A";
  const n = Number(v);
  return Number.isFinite(n) ? String(Math.trunc(n)) : "N/A";
};
const pct0 = (v: Value | undefined) => (v === null || v === undefined ? "N/A" : `${(Number(v) * 100).toFixed(0)}%`);
const nonEmpty = (o: Record<string, unknown> | undefined) => !!o && Object.keys(o).length > 0;
const num = (v: Value | undefined) => (v === null || v === undefined ? null : Number(v));

function Layer({ icon, title, tone, children }: { icon: string; title: string; tone: string; children: ReactNode }) {
  return (
    <section className={`layer ${tone}`}>
      <div className="layer-head"><span className="layer-i">{icon}</span><h3>{title}</h3></div>
      {children}
    </section>
  );
}

function Stats({ items }: { items: [string, string][] }) {
  return (
    <div className="layer-stats">
      {items.map(([k, v]) => (
        <div key={k}><b><CountUp text={v} duration={1000} /></b><span>{k}</span></div>
      ))}
    </div>
  );
}

/** Port of the reference branch of show_evidence_explorer (views/evidence_explorer.py). */
export default function EvidenceExplorer({ data }: { data: Data }) {
  const ranking = data.integrated_ranking;
  const top15 = data.top15;

  // genes from the integrated ranking, else from top15
  const genes = useMemo(() => {
    const src = ranking && ranking.rows.length && ranking.columns.includes("gene_name") ? ranking
      : top15 && top15.rows.length && top15.columns.includes("gene_name") ? top15 : null;
    return src ? [...new Set(src.rows.map((r) => r.gene_name).filter((g) => g !== null).map(String))] : [];
  }, [ranking, top15]);
  const [selected, setSelected] = useState(genes[0]);

  const head = (
    <PageHead title="Biomarker evidence explorer"
      dek="Explore the evidence supporting each biomarker candidate. All numerical evidence comes from the existing validated reference outputs. OncoNexa does not create a competing biological score." />
  );

  if (!genes.length) return <>{head}<Alert>No biomarker genes are available.</Alert></>;

  const ev = getBiomarkerEvidence(data, selected);
  const integrated = ev.integrated_ranking;
  const roc = ev.roc_validation;
  const validation = ev.independent_validation;
  const ml = ev.machine_learning;
  const stability = ev.stability;
  const de = ev.differential_expression;

  const layers: [string, string][] = [
    ["integrated_ranking", "Integrated Ranking"],
    ["top15", "Top Biomarkers"],
    ["roc_validation", "ROC / Validation"],
    ["independent_validation", "Independent Validation"],
    ["machine_learning", "Machine Learning"],
    ["stability", "Stability"],
    ["differential_expression", "Differential Expression"],
  ];
  const available = layers.filter(([k]) => nonEmpty(ev[k as keyof typeof ev] as Record<string, unknown>));

  return (
    <>
      {head}

      <div style={{ marginTop: 36 }}>
        <GenePicker genes={genes} value={selected} onChange={setSelected} label="Select biomarker" />
      </div>

      <div className="gene-band" key={selected}>
        <div className="gene-head">
          <h2 className="gene-name">{selected}</h2>
          <span className="muted" style={{ fontSize: 16 }}>Evidence retrieved from canonical validated reference outputs.</span>
          <div className="coverage">
            {layers.map(([k, label]) => {
              const on = available.some(([a]) => a === k);
              return <span key={k} className={on ? "on" : ""} title={label}>{label}</span>;
            })}
          </div>
        </div>
        <div className="rings">
          <Ring label="Integrated score" value={num(integrated.integrated_score)} color="var(--up)" />
          <Ring label="ROC-AUC" value={num(roc.AUC)} color="var(--indigo)" />
          <Ring label="Evidence layers" value={available.length / layers.length} color="var(--teal)" digits={2} />
        </div>
      </div>

      <div className="layers" key={`l-${selected}`}>
        {nonEmpty(integrated) && (
          <Layer icon="🏆" title="Integrated evidence" tone="t-coral">
            <Stats items={[
              ["Official Integrated Score", safeFloat(integrated.integrated_score)],
              ["Integrated Rank", safeInt(integrated.integrated_rank)],
              ["AUC", safeFloat(integrated.score_AUC)],
            ]} />
            <p className="layer-note">The Integrated Score and Rank shown above are the official values generated by the validated reference analysis.</p>
          </Layer>
        )}

        {nonEmpty(roc) && (
          <Layer icon="📈" title="ROC / diagnostic performance" tone="t-indigo">
            <Stats items={[
              ["ROC-AUC", safeFloat(roc.AUC)],
              ["Sensitivity", safeFloat(roc.sensitivity)],
              ["Specificity", safeFloat(roc.specificity)],
            ]} />
          </Layer>
        )}

        {nonEmpty(validation) && (
          <Layer icon="🧪" title="Independent validation" tone="t-teal">
            <Stats items={[
              ["Direction", String(validation.direction ?? "N/A")],
              ...(validation.validation_status !== null && validation.validation_status !== undefined
                ? [["Validation Status", String(validation.validation_status)] as [string, string]] : []),
            ]} />
          </Layer>
        )}

        {nonEmpty(ml) && (
          <Layer icon="🤖" title="Machine learning evidence" tone="t-violet">
            <Stats items={[
              ["Feature Importance", safeFloat(ml.importance)],
              ["ML Rank", safeInt(ml.ML_rank)],
            ]} />
          </Layer>
        )}

        {nonEmpty(stability) && (
          <Layer icon="🔬" title="Biomarker stability" tone="t-amber">
            <Stats items={[
              ["Stability Score", safeFloat(stability.stability_score, 4)],
              ["Stability Rank", safeInt(stability.stability_rank)],
              ["Top-10 Stability", pct0(stability.top10_stability)],
              ["Top-20 Stability", pct0(stability.top20_stability)],
            ]} />
          </Layer>
        )}

        {nonEmpty(de) && (
          <Layer icon="🧬" title="Differential expression" tone="t-blue">
            <Stats items={[
              ["log₂ Fold Change", safeFloat(de.log2FoldChange)],
              ["Adjusted p-value", safeFloat(de.padj, 4)],
              ["Base Mean", safeFloat(de.baseMean, 1)],
            ]} />
          </Layer>
        )}
      </div>

      <section className="section">
        <div className="section-head"><div><h2 className="h">Evidence availability</h2></div></div>
        {available.length ? (
          <div className="grounding big">✅ Evidence available across {available.length} analysis layers.
            <div className="avail">{available.map(([, l]) => l).join(" • ")}</div>
          </div>
        ) : <Alert>No supporting evidence layers were found.</Alert>}
        <p className="caveat">Evidence is presented from the validated reference analysis.</p>
      </section>
    </>
  );
}
