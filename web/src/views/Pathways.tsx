import { useState } from "react";
import { Data, Frame, num, select } from "../lib/data";
import { Empty, Metrics, PageHead, Section, Tabs } from "../components/ui";
import { DataTable } from "../components/Table";
import { P } from "../components/cells";

const PREFERRED = ["ID", "Description", "GeneRatio", "BgRatio", "pvalue", "p.adjust", "qvalue", "Count", "geneID"];

function PathwayTable({ df, title }: { df: Frame | null | undefined; title: string }) {
  if (!df || df.rows.length === 0) return <Empty>No {title} pathway results are available.</Empty>;
  const cols = PREFERRED.filter((c) => df.columns.includes(c));
  const view = cols.length ? select(df, cols) : df;
  const maxCount = Math.max(...df.rows.map((r) => num(r.Count)).filter(Number.isFinite), 1);
  return (
    <DataTable frame={view} maxHeight={560}
      render={{
        pvalue: (v) => <P v={v} />, "p.adjust": (v) => <P v={v} />, qvalue: (v) => <P v={v} />,
        Count: (v) => (
          <span className="inbar"><span className="num">{String(v)}</span>
            <span className="track" style={{ width: 48 }}><i style={{ width: `${(num(v) / maxCount) * 100}%` }} /></span></span>
        ),
      }}
      caption={title} />
  );
}

type T = "bp" | "cc" | "mf" | "kegg";

export default function Pathways({ data }: { data: Data }) {
  const { go_bp, go_cc, go_mf, kegg } = data;
  const [tab, setTab] = useState<T>("bp");
  const len = (f?: Frame | null) => (f ? f.rows.length : 0);

  return (
    <>
      <PageHead n="08" kicker="Pathway Analysis" title="The biology the candidates point to."
        dek="GO and KEGG enrichment from the existing V1 analysis, presented without recalculation." />
      <Metrics items={[
        { label: "GO Biological Process", value: len(go_bp) },
        { label: "GO Cellular Component", value: len(go_cc) },
        { label: "GO Molecular Function", value: len(go_mf) },
        { label: "KEGG Pathways", value: len(kegg) },
      ]} />
      <Section n="8.1" title="Enrichment Results">
        <Tabs<T> value={tab} onChange={setTab} tabs={[
          { id: "bp", label: "GO Biological Process", count: len(go_bp) },
          { id: "cc", label: "GO Cellular Component", count: len(go_cc) },
          { id: "mf", label: "GO Molecular Function", count: len(go_mf) },
          { id: "kegg", label: "KEGG", count: len(kegg) },
        ]} />
        {tab === "bp" && <PathwayTable df={go_bp} title="GO Biological Process" />}
        {tab === "cc" && <PathwayTable df={go_cc} title="GO Cellular Component" />}
        {tab === "mf" && <PathwayTable df={go_mf} title="GO Molecular Function" />}
        {tab === "kegg" && <PathwayTable df={kegg} title="KEGG Pathways" />}
        <p className="source">Data provenance: canonical V1 pathway-enrichment outputs · V2 presentation layer</p>
      </Section>
    </>
  );
}
