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
      <PageHead title="Research data and downloads"
        dek="The canonical V2 research outputs from the validated LUAD pipeline, for further analysis, reproducibility and reporting." />

      <Section title="Research summary"
        right={<DownloadButton ghost sm label="Download Research Summary" fileName="LUAD_research_summary.csv" href="/downloads/LUAD_research_summary.csv" />}>
        <div style={{ maxWidth: 560 }}>
          <DataTable frame={summary} />
        </div>
      </Section>

      <Section title="Canonical analysis datasets" sub="Each file is a CSV, exactly as exported from the analysis.">
        <table className="files">
          <tbody>
            {downloads.map((d) => (
              <tr key={d.file}>
                <td>{d.label}<span className="fn">{d.file}</span></td>
                <td className="meta">{d.rows.toLocaleString("en-US")} rows, {d.cols} columns</td>
                <td className="meta">{humanBytes(d.bytes)}</td>
                <td className="act"><DownloadButton ghost sm label={`Download ${d.label}`} fileName={d.file} href={`/downloads/${d.file}`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  );
}
