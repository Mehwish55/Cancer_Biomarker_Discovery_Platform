import { useEffect, useMemo, useState } from "react";
import { Data, Value } from "../lib/data";
import { cell, fmt } from "../lib/format";
import { SciNum } from "../components/cells";
import { getBiomarkerEvidence } from "../lib/evidence";
import { Alert, Direction, Empty, GenePicker, KV, Metrics, PageHead, Ring, Section } from "../components/ui";
import { Radar } from "../components/showcase";
import { go } from "../App";

const n = (v: Value | undefined) => (v === null || v === undefined ? null : Number(v));
const hashRank = (v: Value | undefined) => (v === null || v === undefined ? "N/A" : `#${Math.trunc(Number(v))}`);
const pct = (v: Value | undefined, d: number) => (v === null || v === undefined ? "N/A" : `${(Number(v) * 100).toFixed(d)}%`);
const INT_KEYS = new Set(["Integrated Rank", "integrated_rank", "stability_rank", "ML_rank", "validation_rank", "Top-10 Folds", "Top-20 Folds"]);
const raw = (v: Value, key = "") =>
  typeof v === "number" ? (INT_KEYS.has(key) ? String(v) : cell(v, "float", "")) : String(v);
const LABEL: Record<string, string> = { gene_name: "Gene", direction: "Direction" };

export default function BiomarkerExplorer({ data, gene }: { data: Data; gene?: string }) {
  const top15 = data.top15;
  const genes = useMemo(
    () => (top15 && top15.columns.includes("gene_name")
      ? [...new Set(top15.rows.map((r) => r.gene_name).filter((g) => g !== null).map(String))]
      : []),
    [top15],
  );
  const [selected, setSelected] = useState<string>(gene && genes.includes(gene) ? gene : genes[0]);
  useEffect(() => { if (gene && genes.includes(gene)) setSelected(gene); }, [gene, genes]);

  const head = <PageHead title="Biomarker explorer" dek="Choose a candidate to see every piece of evidence behind it." />;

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

  // Evidence profile: same items, same None filtering as the Streamlit view
  const profile = ([
    ["Integrated ranking", integrated.integrated_score],
    ["ROC-AUC", roc.AUC],
    ["Sensitivity", roc.sensitivity],
    ["Specificity", roc.specificity],
    ["ML evidence", integrated.score_ML],
    ["Stability", integrated.score_stability],
    ["DE evidence", integrated.score_DE],
  ] as [string, Value | undefined][]).flatMap(([label, v]) => {
    const x = n(v);
    return x === null || Number.isNaN(x) ? [] : [{ label, score: x }];
  });

  const stabilityItems = ([
    ["Mean Random-Forest importance", stability.mean_rf_importance],
    ["SD Random-Forest importance", stability.sd_rf_importance],
    ["Mean permutation importance", stability.mean_permutation_importance],
    ["SD permutation importance", stability.sd_permutation_importance],
    ["Mean Random-Forest rank", stability.mean_rf_rank],
    ["Mean permutation rank", stability.mean_permutation_rank],
    ["Top-10 folds", stability.top10_folds],
    ["Top-20 folds", stability.top20_folds],
    ["Normalized Random-Forest", stability.normalized_rf],
    ["Normalized permutation", stability.normalized_permutation],
  ] as [string, Value | undefined][]).filter(([, v]) => v !== null && v !== undefined);

  const rankingRows = ([
    ["Integrated score", integrated.integrated_score, ""],
    ["Integrated rank", integrated.integrated_rank, "integrated_rank"],
    ["ROC/AUC", integrated.score_AUC, ""],
    ["Sensitivity", integrated.score_sensitivity, ""],
    ["Specificity", integrated.score_specificity, ""],
    ["Stability", integrated.score_stability, ""],
    ["Machine learning", integrated.score_ML, ""],
    ["Differential expression", integrated.score_DE, ""],
  ] as [string, Value | undefined, string][]).filter(([, v]) => v !== null && v !== undefined);

  const validationRows = Object.entries(validation).filter(([, v]) => v !== null);

  return (
    <>
      {head}

      <div style={{ marginTop: 36 }}>
        <GenePicker genes={genes} value={selected} onChange={(g) => go("explorer", g)} label="Biomarker" />
      </div>

      <div className="gene-band" key={selected}>
        <div className="gene-head">
          <h2 className="gene-name">{selected}</h2>
          <div className="gene-tags">
            {top.validation_status && <span className="tag ok">{String(top.validation_status)}</span>}
            {validation.direction && <Direction value={String(validation.direction)} />}
          </div>
          <a className="btn glow sm" href={`#/assistant/${encodeURIComponent(selected)}`}>Ask the assistant about {selected}</a>
        </div>
        <div className="rings">
          <Ring label="ROC-AUC" value={n(roc.AUC)} color="var(--indigo)" />
          <Ring label="Integrated score" value={n(integrated.integrated_score)} color="var(--up)" />
          <Ring label="Stability" value={n(stability.stability_score)} color="var(--teal)" />
          <Ring label="Specificity" value={n(roc.specificity)} color="var(--amber)" />
        </div>
      </div>

      <Metrics items={[
        { label: "Integrated rank", value: hashRank(integrated.integrated_rank) },
        { label: "ROC-AUC", value: fmt(roc.AUC ?? null) },
        { label: "Stability", value: fmt(stability.stability_score ?? null) },
        { label: "Validation rank", value: hashRank(top.validation_rank) },
      ]} />

      <Section title="Evidence profile" sub="Every score is on a scale from 0 to 1.">
        {profile.length ? (
          <div className="profile-grid" key={selected}>
            <Radar items={profile} />
            <div className="bars">
              {profile.map((p, i) => (
                <div key={p.label} style={{ display: "contents" }}>
                  <div className="lbl">{p.label}</div>
                  <div className="bar"><i className={p.label === "Integrated ranking" ? "hl" : ""} style={{ width: `${Math.max(0, Math.min(1, p.score)) * 100}%`, animationDelay: `${i * 80}ms` }} /></div>
                  <div className="val">{p.score.toFixed(3)}</div>
                </div>
              ))}
            </div>
          </div>
        ) : <Empty>No numerical evidence profile is available.</Empty>}
      </Section>

      <div className="grid-2">
        <Section title="ROC and independent validation">
          <KV rows={[
            { k: "ROC-AUC", v: fmt(roc.AUC ?? null, 4) },
            { k: "Sensitivity", v: pct(roc.sensitivity, 2) },
            { k: "Specificity", v: pct(roc.specificity, 2) },
            { k: "Validation status", v: top.validation_status ? String(top.validation_status) : "N/A" },
          ]} />
          <h3 className="h3" style={{ marginTop: 32 }}>Independent validation evidence</h3>
          {validationRows.length ? (
            <KV rows={validationRows.map(([k, v]) => ({ k: LABEL[k] ?? k, v: k === "gene_name" ? <span className="gene">{String(v)}</span> : raw(v, k) }))} />
          ) : <Empty>No independent-validation fields are available for this biomarker.</Empty>}
        </Section>

        <Section title="Machine learning evidence">
          <KV rows={[
            { k: "ML rank", v: hashRank(ml.ML_rank) },
            { k: "Feature importance", v: fmt(ml.importance ?? null, 4) },
            { k: "ML evidence score", v: fmt(integrated.score_ML ?? null, 3) },
          ]} />
          <h3 className="h3" style={{ marginTop: 32 }}>Differential expression</h3>
          <KV rows={[
            { k: "Direction", v: de.direction ? String(de.direction) : "N/A" },
            { k: "Base mean", v: fmt(de.baseMean ?? null, 2) },
            { k: "log₂ fold change", v: fmt(de.log2FoldChange ?? null, 3) },
            { k: "Adjusted p-value", v: de.padj === null || de.padj === undefined ? "N/A" : <SciNum v={Number(de.padj)} /> },
          ]} />
        </Section>

        <Section title="Stability">
          <KV rows={[
            { k: "Stability score", v: fmt(stability.stability_score ?? null, 4) },
            { k: "Stability rank", v: hashRank(stability.stability_rank) },
            { k: "Top-10 stability", v: pct(stability.top10_stability, 0) },
            { k: "Top-20 stability", v: pct(stability.top20_stability, 0) },
            ...stabilityItems.map(([k, v]) => ({ k, v: raw(v as Value, k) })),
          ]} />
          {!stabilityItems.length && <Empty>No detailed stability evidence is available for this biomarker.</Empty>}
        </Section>

        <Section title="Official integrated ranking">
          {rankingRows.length > 0 && <KV rows={rankingRows.map(([k, v, key]) => ({ k, v: raw(v as Value, key) }))} />}
          <p className="caveat">These values are retrieved from the existing reference-derived evidence. The reference analysis does not recalculate or modify the official integrated ranking.</p>
        </Section>
      </div>
    </>
  );
}
