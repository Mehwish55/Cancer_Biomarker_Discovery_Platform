import { Data, DownloadItem, Frame } from "../lib/data";
import { humanBytes } from "../lib/format";
import { DownloadButton, PageHead, Section } from "../components/ui";
import { DataTable } from "../components/Table";

export default function Downloads({ data, downloads }: { data: Data; downloads: DownloadItem[] }) {
  const len = (f?: Frame | null) => (f ? f.rows.length : 0);
  const summary: Frame = {
    name: "summary",
    columns: ["Metric", "Value"],
    dtypes: { Metric: "str", Value: "int" },
    rows: ([
      ["Significant DEGs", len(data.deg)],
      ["Biomarker Candidates", len(data.integrated_ranking)],
      ["Top Biomarkers", len(data.top15)],
      ["Validated Biomarkers", len(data.validation_stats)],
      ["GO Biological Process Terms", len(data.go_bp)],
      ["GO Cellular Component Terms", len(data.go_cc)],
      ["GO Molecular Function Terms", len(data.go_mf)],
      ["KEGG Pathways", len(data.kegg)],
    ] as [string, number][]).map(([Metric, Value]) => ({ Metric, Value })),
  };

  return (
    <>
      <PageHead n="10" kicker="Research Data & Downloads" title="Take the data with you."
        dek="The canonical V2 research outputs, derived from the validated LUAD pipeline — for re-analysis, reproducibility and reporting." />

      <Section n="10.1" title="Research Summary"
        right={<DownloadButton ghost sm label="Download Research Summary" fileName="LUAD_research_summary.csv" href="/downloads/LUAD_research_summary.csv" />}>
        <div style={{ maxWidth: 560 }}>
          <DataTable frame={summary} />
        </div>
      </Section>

      <Section n="10.2" title="Canonical Analysis Datasets" sub="CSV, exactly as exported from the analysis.">
        <div className="files">
          {downloads.map((d) => (
            <div className="file" key={d.file}>
              <span className="ic">CSV</span>
              <span className="nm">{d.label}<small>{d.file}</small></span>
              <span className="meta">{d.rows.toLocaleString("en-US")} × {d.cols}</span>
              <span className="meta">{humanBytes(d.bytes)}</span>
              <DownloadButton ghost sm label="Download" fileName={d.file} href={`/downloads/${d.file}`} />
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
