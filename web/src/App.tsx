import { useEffect, useState } from "react";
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
import NewAnalysis from "./views/NewAnalysis";
import EvidenceExplorer from "./views/EvidenceExplorer";
import Pricing from "./views/Pricing";

export const NAV = [
  { id: "overview", label: "Overview", short: "Overview" },
  { id: "new", label: "New Analysis", short: "New Analysis" },
  { id: "expression", label: "Differential Expression", short: "Expression" },
  { id: "explorer", label: "Biomarker Explorer", short: "Explorer" },
  { id: "roc", label: "ROC / Validation", short: "ROC" },
  { id: "ml", label: "Machine Learning", short: "ML" },
  { id: "stability", label: "Stability", short: "Stability" },
  { id: "pathways", label: "Pathway Analysis", short: "Pathways" },
  { id: "ranking", label: "Integrated Ranking", short: "Ranking" },
  { id: "evidence", label: "Evidence Explorer", short: "Evidence" },
  { id: "assistant", label: "AI Biomarker Assistant", short: "AI Assistant" },
  { id: "downloads", label: "Downloads", short: "Downloads" },
  { id: "pricing", label: "Pricing & Services", short: "Pricing" },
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

export default function App() {
  const [route, setRoute] = useState(parseHash);
  const [state, setState] = useState<{ data: Data; errors: Record<string, string>; downloads: DownloadItem[] } | null>(null);

  useEffect(() => {
    const on = () => {
      const next = parseHash();
      setRoute((prev) => {
        if (prev.id !== next.id) window.scrollTo({ top: 0 });
        return next;
      });
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => { loadAllData().then(setState); }, []);

  const current = NAV.find((n) => n.id === route.id)!;
  useEffect(() => {
    document.title = route.id === "overview" ? "OncoNexa — AI-Powered Pan-Cancer Biomarker Discovery" : `${current.label} · OncoNexa`;
  }, [route.id, current.label]);

  return (
    <>
      <header className="masthead">
        <div className="wrap mast-top">
          <a className="logo" href="#/overview">
            <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" className="logo-mark">
              <rect width="30" height="30" rx="8" fill="url(#lm)" />
              <defs><linearGradient id="lm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5b4bd8" /><stop offset="1" stopColor="#0fb5a6" /></linearGradient></defs>
              <circle cx="9" cy="20" r="2" fill="#fff" opacity=".55" /><circle cx="13" cy="14" r="2" fill="#fff" opacity=".75" />
              <circle cx="17" cy="17" r="2" fill="#fff" opacity=".65" /><circle cx="21" cy="9" r="3" fill="#ffc53d" />
            </svg>
            OncoNexa
          </a>
          <span className="mast-meta">AI-Powered Pan-Cancer Biomarker Discovery · RNA-seq · Validation · ML</span>
          <a className="btn sm glow mast-cta" href="#/pricing">Request an Analysis</a>
        </div>
        <nav className="wrap sections" aria-label="Sections">
          {NAV.map((n) => (
            <a key={n.id} href={`#/${n.id}`} aria-current={n.id === route.id ? "page" : undefined} title={n.label}
              className={n.id === "pricing" ? "nav-pricing" : undefined}>{n.short}</a>
          ))}
        </nav>
      </header>

      <main className="wrap page" key={route.id}>
        {!state ? <div className="loading"><span /><span /><span /></div> : (
          <View id={route.id} arg={route.arg} data={state.data} downloads={state.downloads} />
        )}
      </main>

      <footer className="foot">
        <div className="wrap">
          <span><b>OncoNexa</b> · AI-Powered Pan-Cancer Biomarker Discovery Platform</span>
          <span>Reference analysis: TCGA-LUAD primary tumour vs. normal tissue</span>
        </div>
      </footer>
    </>
  );
}

function View({ id, arg, data, downloads }: { id: RouteId; arg?: string; data: Data; downloads: DownloadItem[] }) {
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
    case "downloads": return <Downloads />;
    case "new": return <NewAnalysis />;
    case "evidence": return <EvidenceExplorer data={data} />;
    case "pricing": return <Pricing />;
  }
}
