import { useEffect, useMemo, useState } from "react";
import { Data, Value } from "../lib/data";
import { cell, fmt, sci } from "../lib/format";
import { getBiomarkerEvidence } from "../lib/evidence";
import { Alert, Direction, Empty, Metrics, PageHead, Section } from "../components/ui";
import { GeneRack } from "../components/GeneRack";
import { go } from "../App";

const n = (v: Value | undefined) => (v === null || v === undefined ? null : Number(v));
const hashRank = (v: Value | undefined) => (v === null || v === undefined ? "N/A" : `#${Math.trunc(Number(v))}`);
const pct = (v: Value | undefined, d: number) => (v === null || v === undefined ? "N/A" : `${(Number(v) * 100).toFixed(d)}%`);
const INT_KEYS = new Set(["Integrated Rank", "integrated_rank", "stability_rank", "ML_rank", "validation_rank", "Top-10 Folds", "Top-20 Folds"]);
const raw = (v: Value, key = "") =>
  typeof v === "number" ? (INT_KEYS.has(key) ? String(v) : cell(v, "float", "")) : String(v);

function Spec({ rows }: { rows: { k: string; v: string }[] }) {
  return (
    <dl className="spec">
      {rows.map((r) => (
        <div key={r.k} style={{ display: "contents" }}>
          <dt>{r.k}</dt>
          <dd>{r.v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function BiomarkerExplorer({ data, gene }: { data: Data; gene?: string }) {
  const top15 = data.top15;
  const genes = useMemo(
    () => (top15 && top15.columns.includes("gene_name")
      ? [...new Set(top15.rows.map((r) => r.gene_name).filter((g) => g !== null).map(String))]
      : []),
    [top15],
  );
  const [selected, setSelected] = useState<string>(gene && genes.includes(gene) ? gene : genes[0]);
  useEffect(() => {
    if (gene && genes.includes(gene)) setSelected(gene);
  }, [gene, genes]);

  const head = (
    <PageHead n="02" kicker="Biomarker Explorer" title="One gene, every line of evidence." wide
      dek="Pick a candidate. Values are read straight from the canonical V1 outputs." />
  );

  if (!top15 || top15.rows.length === 0) return <>{head}<Alert>Top biomarker data could not be loaded.</Alert></>;
  if (!top15.columns.includes("gene_name")) return <>{head}<Alert>The top biomarker dataset does not contain gene_name.</Alert></>;
  if (!genes.length) return <>{head}<Alert>No biomarker genes are available.</Alert></>;

  const ev = getBiomarkerEvidence(data, selected);
  const integrated = ev.integrated_ranking;
  const top = ev.top15;
  const roc = ev.roc_validation;
  const validation = ev.independent_validation;
  const ml = ev.machine_learning;
  const stability = ev.stability;
  const de = ev.differential_expression;

  // Evidence profile — same items, same None filtering as the Streamlit view
  const profile = ([
    ["Integrated Ranking", integrated.integrated_score],
    ["ROC-AUC", roc.AUC],
    ["Sensitivity", roc.sensitivity],
    ["Specificity", roc.specificity],
    ["ML Evidence", integrated.score_ML],
    ["Stability", integrated.score_stability],
    ["DE Evidence", integrated.score_DE],
  ] as [string, Value | undefined][]).flatMap(([label, v]) => {
    const x = n(v);
    return x === null || Number.isNaN(x) ? [] : [{ label, score: x }];
  });

  const stabilityItems = ([
    ["Mean Random-Forest Importance", stability.mean_rf_importance],
    ["SD Random-Forest Importance", stability.sd_rf_importance],
    ["Mean Permutation Importance", stability.mean_permutation_importance],
    ["SD Permutation Importance", stability.sd_permutation_importance],
    ["Mean Random-Forest Rank", stability.mean_rf_rank],
    ["Mean Permutation Rank", stability.mean_permutation_rank],
    ["Top-10 Folds", stability.top10_folds],
    ["Top-20 Folds", stability.top20_folds],
    ["Normalized Random-Forest", stability.normalized_rf],
    ["Normalized Permutation", stability.normalized_permutation],
  ] as [string, Value | undefined][]).filter(([, v]) => v !== null && v !== undefined);

  const rankingRows = ([
    ["Integrated Score", integrated.integrated_score],
    ["Integrated Rank", integrated.integrated_rank],
    ["ROC/AUC", integrated.score_AUC],
    ["Sensitivity", integrated.score_sensitivity],
    ["Specificity", integrated.score_specificity],
    ["Stability", integrated.score_stability],
    ["Machine Learning", integrated.score_ML],
    ["Differential Expression", integrated.score_DE],
  ] as [string, Value | undefined][]).filter(([, v]) => v !== null && v !== undefined);

  const validationRows = Object.entries(validation).filter(([, v]) => v !== null);

  return (
    <>
      {head}

      <div style={{ marginTop: 32 }}>
        <GeneRack rows={top15.rows} value={selected} onChange={(g) => go("explorer", g)} label="Select a biomarker" />
      </div>

      <div className="dossier-head">
        <div>
          <p className="kicker" style={{ marginBottom: 10 }}>Evidence retrieved from canonical V1-derived datasets.</p>
          <h2 className="dossier-gene">{selected}</h2>
        </div>
        <div className="dossier-tags">
          {top.validation_status && <span className="pill">{String(top.validation_status)}</span>}
          {de.direction ? <Direction value={String(de.direction)} /> : validation.direction ? <Direction value={String(validation.direction)} /> : null}
          <button className="btn ghost sm" onClick={() => go("assistant", selected)}>Ask the assistant →</button>
        </div>
      </div>

      <Metrics items={[
        { label: "Integrated Rank", value: hashRank(integrated.integrated_rank) },
        { label: "ROC-AUC", value: fmt(roc.AUC ?? null) },
        { label: "Stability", value: fmt(stability.stability_score ?? null) },
        { label: "Validation Rank", value: hashRank(top.validation_rank) },
      ]} />

      <Section n="2.1" title="Evidence Profile" sub="Each score on a 0–1 scale.">
        {profile.length ? (
          <div className="bars">
            {profile.map((p) => (
              <div key={p.label} style={{ display: "contents" }}>
                <div className="lbl">{p.label}</div>
                <div className="bar"><i className={p.label === "Integrated Ranking" ? "hl" : ""} style={{ width: `${Math.max(0, Math.min(1, p.score)) * 100}%` }} /></div>
                <div className="val">{p.score.toFixed(3)}</div>
              </div>
            ))}
          </div>
        ) : <Empty>No numerical evidence profile is available.</Empty>}
      </Section>

      <div className="grid-2" style={{ marginTop: 8 }}>
        <Section n="2.2" title="ROC / Independent Validation">
          <Metrics compact items={[
            { label: "ROC-AUC", value: fmt(roc.AUC ?? null, 4) },
            { label: "Sensitivity", value: pct(roc.sensitivity, 2) },
            { label: "Specificity", value: pct(roc.specificity, 2) },
          ]} />
          <div style={{ height: 20 }} />
          <h3 className="h3">Independent Validation Evidence</h3>
          {validationRows.length ? (
            <Spec rows={[{ k: "Validation Status", v: top.validation_status ? String(top.validation_status) : "N/A" }, ...validationRows.map(([k, v]) => ({ k, v: raw(v, k) }))]} />
          ) : <Empty>No independent-validation fields are available for this biomarker.</Empty>}
        </Section>

        <Section n="2.3" title="Machine Learning Evidence">
          <Metrics compact items={[
            { label: "ML Rank", value: hashRank(ml.ML_rank) },
            { label: "Feature Importance", value: fmt(ml.importance ?? null, 4) },
            { label: "ML Evidence Score", value: fmt(integrated.score_ML ?? null, 3) },
          ]} />
        </Section>

        <Section n="2.4" title="Biomarker Stability">
          <Metrics compact items={[
            { label: "Stability Score", value: fmt(stability.stability_score ?? null, 4) },
            { label: "Stability Rank", value: hashRank(stability.stability_rank) },
            { label: "Top-10", value: pct(stability.top10_stability, 0) },
            { label: "Top-20", value: pct(stability.top20_stability, 0) },
          ]} />
          <div style={{ height: 20 }} />
          <h3 className="h3">Stability Evidence Components</h3>
          {stabilityItems.length ? (
            <Spec rows={stabilityItems.map(([k, v]) => ({ k, v: raw(v as Value, k) }))} />
          ) : <Empty>No detailed stability evidence is available for this biomarker.</Empty>}
        </Section>

        <Section n="2.5" title="Differential Expression">
          <Metrics compact two items={[
            { label: "Direction", value: de.direction ? String(de.direction) : "N/A" },
            { label: "Base Mean", value: fmt(de.baseMean ?? null, 2) },
            { label: "log₂ Fold Change", value: fmt(de.log2FoldChange ?? null, 3) },
            { label: "Adjusted p-value", value: de.padj === null || de.padj === undefined ? "N/A" : sci(Number(de.padj)) },
          ]} />
        </Section>
      </div>

      <Section n="2.6" title="Official Integrated Ranking">
        {rankingRows.length > 0 && <Spec rows={rankingRows.map(([k, v]) => ({ k, v: raw(v as Value, k) }))} />}
        <p className="caveat">These values are retrieved from the existing V1-derived evidence. V2 does not recalculate or modify the official integrated ranking.</p>
      </Section>
    </>
  );
}
