import { Fragment, useEffect, useState } from "react";
import { Data, DownloadItem, loadAllData } from "./lib/data";
import Overview from "./views/Overview";
import BiomarkerExplorer from "./views/BiomarkerExplorer";
import Assistant from "./views/Assistant";
import DifferentialExpression from "./views/DifferentialExpression";
import RocValidation from "./views/RocValidation";
import MachineLearning from "./views/MachineLearning";
import Stability from "./views/Stability";
import Pathways from "./views/Pathways";
import IntegratedRanking from "./views/IntegratedRanking";
import Downloads from "./views/Downloads";

export const NAV = [
  { id: "overview", n: "01", label: "Overview", group: "Summary" },
  { id: "explorer", n: "02", label: "Biomarker Explorer", group: "Investigate" },
  { id: "assistant", n: "03", label: "AI Biomarker Assistant" },
  { id: "expression", n: "04", label: "Differential Expression", group: "Evidence" },
  { id: "roc", n: "05", label: "ROC / Validation" },
  { id: "ml", n: "06", label: "Machine Learning" },
  { id: "stability", n: "07", label: "Stability" },
  { id: "pathways", n: "08", label: "Pathway Analysis" },
  { id: "ranking", n: "09", label: "Integrated Ranking", group: "Result" },
  { id: "downloads", n: "10", label: "Downloads", group: "Data" },
] as const;

export type RouteId = (typeof NAV)[number]["id"];

function parseHash(): { id: RouteId; arg?: string } {
  const [, id, arg] = window.location.hash.replace(/^#/, "").split("/");
  const found = NAV.find((n) => n.id === id);
  return { id: found ? found.id : "overview", arg: arg ? decodeURIComponent(arg) : undefined };
}

export const go = (id: RouteId, arg?: string) => {
  window.location.hash = `/${id}${arg ? "/" + encodeURIComponent(arg) : ""}`;
};

const Mark = () => (
  <svg className="brand-mark" viewBox="0 0 22 22" aria-hidden="true">
    <rect x="0.75" y="0.75" width="20.5" height="20.5" fill="none" stroke="#111418" strokeWidth="1.5" />
    <path d="M6 16 L6 6 M6 16 L11 16" stroke="#111418" strokeWidth="1.5" fill="none" />
    <circle cx="15.5" cy="7.5" r="2.6" fill="#c63d2f" />
  </svg>
);

export default function App() {
  const [route, setRoute] = useState(parseHash);
  const [state, setState] = useState<{ data: Data; errors: Record<string, string>; downloads: DownloadItem[] } | null>(null);

  useEffect(() => {
    const on = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    loadAllData().then(setState);
  }, []);

  const current = NAV.find((n) => n.id === route.id)!;

  useEffect(() => {
    document.title = route.id === "overview" ? "LUAD Biomarker AI" : `${current.label} — LUAD Biomarker AI`;
  }, [route.id, current.label]);

  return (
    <div className="shell">
      <aside className="rail">
        <a className="brand" href="#/overview">
          <Mark />
          <span className="brand-name">LUAD Biomarker AI<small>v2.0 · TCGA-LUAD</small></span>
        </a>
        <nav aria-label="Sections">
          <ul className="index">
            {NAV.map((n) => (
              <Fragment key={n.id}>
                {"group" in n && n.group && <li className="group" aria-hidden="true">{n.group}</li>}
                <li>
                  <a href={`#/${n.id}`} aria-current={n.id === route.id ? "page" : undefined}>
                    <span>{n.n}</span><span>{n.label}</span>
                  </a>
                </li>
              </Fragment>
            ))}
          </ul>
        </nav>
        <div className="rail-meta">
          <dl>
            <dt>Project</dt><dd>TCGA-LUAD</dd>
            <dt>Disease</dt><dd>Lung adenocarcinoma</dd>
            <dt>Analysis</dt><dd>RNA-seq · Validation · ML</dd>
          </dl>
          <p>LUAD Cancer Biomarker AI Platform · v2.0</p>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <span>LUAD</span><span className="sep">/</span><b>{current.label}</b>
          <span className="right">
            <span>Homo sapiens</span>
            <span className="live">{state ? `${Object.keys(state.data).length - Object.keys(state.errors).length} datasets loaded` : "loading"}</span>
          </span>
        </div>
        <div className="page">
          {!state ? (
            <p className="kicker">Loading datasets…</p>
          ) : (
            <View id={route.id} arg={route.arg} data={state.data} downloads={state.downloads} errors={state.errors} />
          )}
        </div>
      </main>
    </div>
  );
}

function View({ id, arg, data, downloads }: { id: RouteId; arg?: string; data: Data; downloads: DownloadItem[]; errors: Record<string, string> }) {
  switch (id) {
    case "overview": return <Overview data={data} />;
    case "explorer": return <BiomarkerExplorer data={data} gene={arg} />;
    case "assistant": return <Assistant data={data} gene={arg} />;
    case "expression": return <DifferentialExpression deg={data.deg ?? null} />;
    case "roc": return <RocValidation roc={data.roc_results ?? null} stats={data.validation_stats ?? null} ranking={data.validation_ranking ?? null} />;
    case "ml": return <MachineLearning data={data} />;
    case "stability": return <Stability data={data} />;
    case "pathways": return <Pathways data={data} />;
    case "ranking": return <IntegratedRanking data={data} />;
    case "downloads": return <Downloads data={data} downloads={downloads} />;
  }
}
