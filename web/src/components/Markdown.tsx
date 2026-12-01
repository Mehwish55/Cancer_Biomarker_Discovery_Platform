import { ReactNode } from "react";

/** Minimal renderer for the assistant's markdown (###, **bold**, "- " lists, paragraphs). */
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

export function Markdown({ text }: { text: string }) {
  const blocks = text.trim().split(/\n\s*\n/);
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines[0].startsWith("### ")) {
          const rest = lines.slice(1).join(" ").trim();
          return (
            <div key={i}>
              <h3>{inline(lines[0].slice(4))}</h3>
              {rest && <p>{inline(rest)}</p>}
            </div>
          );
        }
        if (lines.every((l) => l.startsWith("- "))) {
          const kv = lines.map((l) => l.slice(2).match(/^\*\*(.+?):\*\*\s*(.*)$/));
          if (kv.every(Boolean)) {
            return (
              <ul key={i}>
                {kv.map((m, j) => (
                  <li key={j}><b>{m![1]}</b><span>{m![2]}</span></li>
                ))}
              </ul>
            );
          }
          return (
            <ul key={i} className="plain">
              {lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}
            </ul>
          );
        }
        return <p key={i}>{inline(lines.join(" "))}</p>;
      })}
    </>
  );
}
