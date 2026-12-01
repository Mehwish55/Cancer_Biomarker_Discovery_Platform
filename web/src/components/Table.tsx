import { ReactNode, useMemo, useState } from "react";
import { Frame, Row, sortRows } from "../lib/data";
import { cell, header, isNumericType } from "../lib/format";

const GENE_COLS = new Set(["gene_name", "gene", "Gene"]);

export interface ColumnRender {
  [col: string]: (v: Row[string], row: Row) => ReactNode;
}

/**
 * The equivalent of st.dataframe(..., hide_index=True): every column, sortable
 * by header click, sticky header, scrolls when long. Presentation only —
 * rows and columns are exactly what the caller passes.
 */
export function DataTable({
  frame, rows, columns, maxHeight = 520, render, onRowClick, labels, caption,
}: {
  frame: Frame;
  rows?: Row[];
  columns?: string[];
  maxHeight?: number;
  render?: ColumnRender;
  onRowClick?: (row: Row) => void;
  labels?: Record<string, string>;
  caption?: ReactNode;
}) {
  const cols = columns ?? frame.columns;
  const base = rows ?? frame.rows;
  const [sort, setSort] = useState<{ col: string; asc: boolean } | null>(null);

  const sorted = useMemo(
    () => (sort ? sortRows(base, sort.col, sort.asc) : base),
    [base, sort],
  );

  const toggle = (c: string) =>
    setSort((s) => (!s || s.col !== c ? { col: c, asc: true } : s.asc ? { col: c, asc: false } : null));

  return (
    <div>
      <div className="table-wrap">
        <div className="table-scroll" style={{ ["--maxh" as string]: `${maxHeight}px` }}>
          <table className="t">
            <thead>
              <tr>
                {cols.map((c) => {
                  const numeric = isNumericType(frame.dtypes[c]);
                  return (
                    <th key={c} className={numeric ? "r" : ""} onClick={() => toggle(c)}
                      aria-sort={sort?.col === c ? (sort.asc ? "ascending" : "descending") : "none"}
                      title={c}>
                      {labels?.[c] ?? header(c)}
                      {sort?.col === c && <span className="arrow">{sort.asc ? "↑" : "↓"}</span>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.map((r, i) => (
                <tr key={i} className={onRowClick ? "click" : ""} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                  {cols.map((c) => {
                    const dt = frame.dtypes[c];
                    const numeric = isNumericType(dt);
                    const cls = GENE_COLS.has(c) ? "g" : numeric ? "r" : c === "Description" ? "s" : c === "geneID" ? "tokens" : "";
                    const custom = render?.[c];
                    let content: ReactNode;
                    if (custom) content = custom(r[c], r);
                    else if (c === "geneID" && typeof r[c] === "string")
                      content = (r[c] as string).split("/").map((g) => <span key={g}>{g}</span>);
                    else content = cell(r[c], dt, c);
                    return <td key={c} className={cls} title={c === "Description" ? String(r[c]) : undefined}>{content}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="table-foot">
        <span>{caption}</span>
        <span>{sorted.length.toLocaleString("en-US")} rows × {cols.length} cols{sort ? ` · sorted by ${sort.col}` : ""}</span>
      </div>
    </div>
  );
}
