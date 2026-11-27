import { Row } from "../lib/data";

/** The selectbox over top-15 genes, rendered as a rack so every option is visible. */
export function GeneRack({
  rows, value, onChange, label,
}: { rows: Row[]; value: string; onChange: (g: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label}>
      <div className="rack">
        {rows.map((r) => {
          const g = String(r.gene_name);
          return (
            <button key={g} aria-pressed={g === value} role="radio" aria-checked={g === value} onClick={() => onChange(g)}>
              <span className="r">#{r.validation_rank !== undefined && r.validation_rank !== null ? String(r.validation_rank) : "—"}</span>
              <span className="g">{g}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
