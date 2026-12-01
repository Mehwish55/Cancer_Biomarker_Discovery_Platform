"""
Export the dashboard datasets for the static web frontend.

Uses the same manifest (dashboard_v2/config/data_manifest.yaml) and the
same pandas.read_csv + expected_rows checks as the Streamlit loader, so the
web app shows exactly the data the Streamlit dashboard shows.

Outputs
  web/public/data/<name>.json      {columns, dtypes, rows}
  web/public/downloads/*.csv       byte-identical to the Streamlit download buttons
"""

import json
import math
from pathlib import Path

import pandas as pd
import yaml

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "dashboard_v2" / "config" / "data_manifest.yaml"
OUT_DATA = ROOT / "web" / "public" / "data"
OUT_DL = ROOT / "web" / "public" / "downloads"

DATASETS = [
    "deg", "top15", "integrated_ranking", "model_comparison", "rf_importance",
    "stability", "roc_results", "validation_ranking", "validation_stats",
    "go_bp", "go_cc", "go_mf", "kegg",
]


def load(name, manifest):
    cfg = manifest["datasets"][name]
    df = pd.read_csv(ROOT / cfg["path"])
    expected = cfg.get("expected_rows")
    if not df.empty and expected is not None and len(df) != expected:
        raise SystemExit(f"{name}: {len(df)} rows, expected {expected}")
    return df


def dtype_tag(series):
    if pd.api.types.is_bool_dtype(series):
        return "bool"
    if pd.api.types.is_integer_dtype(series):
        return "int"
    if pd.api.types.is_float_dtype(series):
        return "float"
    return "str"


def clean(value):
    if value is None:
        return None
    if hasattr(value, "item"):
        value = value.item()
    if isinstance(value, float):
        if math.isnan(value):
            return None
        if math.isinf(value):
            return "inf" if value > 0 else "-inf"  # decoded client-side
    return value


def main():
    manifest = yaml.safe_load(MANIFEST.read_text(encoding="utf-8"))
    OUT_DATA.mkdir(parents=True, exist_ok=True)
    OUT_DL.mkdir(parents=True, exist_ok=True)

    frames = {}
    index = {}
    for name in DATASETS:
        df = load(name, manifest)
        frames[name] = df
        payload = {
            "columns": list(df.columns),
            "dtypes": {c: dtype_tag(df[c]) for c in df.columns},
            "rows": [[clean(v) for v in row] for row in df.itertuples(index=False)],
        }
        (OUT_DATA / f"{name}.json").write_text(
            json.dumps(payload, separators=(",", ":"), allow_nan=False),
            encoding="utf-8",
        )
        index[name] = {"rows": len(df), "path": manifest["datasets"][name]["path"]}

    (OUT_DATA / "index.json").write_text(json.dumps(index, indent=1), encoding="utf-8")

    # ---- Downloads page (same logic as app.py) -------------------------
    f = frames
    summary_df = pd.DataFrame({
        "Metric": [
            "Significant DEGs", "Biomarker Candidates", "Top Biomarkers",
            "Validated Biomarkers", "GO Biological Process Terms",
            "GO Cellular Component Terms", "GO Molecular Function Terms",
            "KEGG Pathways",
        ],
        "Value": [
            len(f["deg"]), len(f["integrated_ranking"]), len(f["top15"]),
            len(f["validation_stats"]), len(f["go_bp"]), len(f["go_cc"]),
            len(f["go_mf"]), len(f["kegg"]),
        ],
    })
    (OUT_DL / "LUAD_research_summary.csv").write_text(
        summary_df.to_csv(index=False, lineterminator="\n"), encoding="utf-8", newline=""
    )

    items = {
        "Top Biomarkers": "top15",
        "Integrated Ranking": "integrated_ranking",
        "ROC / AUC Results": "roc_results",
        "Validation Statistics": "validation_stats",
        "ML Importance": "rf_importance",
        "Stability Results": "stability",
        "GO Biological Process": "go_bp",
        "GO Cellular Component": "go_cc",
        "GO Molecular Function": "go_mf",
        "KEGG Pathways": "kegg",
    }
    listing = []
    for label, key in items.items():
        df = f[key]
        if df is None or df.empty:
            continue
        file_name = label.lower().replace(" ", "_").replace("/", "_") + ".csv"
        text = df.to_csv(index=False, lineterminator="\n")
        (OUT_DL / file_name).write_text(text, encoding="utf-8", newline="")
        listing.append({
            "label": label, "file": file_name, "rows": len(df),
            "cols": len(df.columns), "bytes": len(text.encode("utf-8")),
        })
    (OUT_DATA / "downloads.json").write_text(json.dumps(listing, indent=1), encoding="utf-8")

    print("exported", {k: v["rows"] for k, v in index.items()})


if __name__ == "__main__":
    main()
