import { ReactNode, useEffect, useRef, useState } from "react";

export const reducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** True once the element has scrolled into view (stays true). */
export function useInView<T extends Element>(threshold = 0.15) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion() || !("IntersectionObserver" in window)) { setInView(true); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setInView(true); io.disconnect(); }
    }, { threshold, rootMargin: "0px 0px -40px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

/** 0 → 1 eased progress, starting when `active` turns true. */
export function useProgress(active: boolean, duration = 1200, delay = 0) {
  const [t, setT] = useState(() => (reducedMotion() ? 1 : 0));
  useEffect(() => {
    if (!active) return;
    if (reducedMotion()) { setT(1); return; }
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      setT(easeOut(p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, duration, delay]);
  return t;
}

/** A number that counts up when it scrolls into view, keeping the final text exact. */
export function CountUp({ text, duration = 1400 }: { text: string; duration?: number }) {
  const m = /^(#?)(-?[\d,]*\.?\d+)(%?)$/.exec(text.trim());
  const [ref, inView] = useInView<HTMLSpanElement>(0.3);
  const t = useProgress(inView && !!m, duration);
  if (!m) return <span>{text}</span>;
  const [, pre, body, post] = m;
  const target = Number(body.replace(/,/g, ""));
  const decimals = body.includes(".") ? body.split(".")[1].length : 0;
  const commas = body.includes(",");
  const v = target * t;
  const shown = t >= 1 ? body : commas
    ? Math.round(v).toLocaleString("en-US")
    : v.toFixed(decimals);
  return <span ref={ref}>{pre}{shown}{post}</span>;
}

/** Fades and lifts its content in when scrolled into view. */
export function Reveal({ children, delay = 0, className = "", as: Tag = "div" }: {
  children: ReactNode; delay?: number; className?: string; as?: "div" | "section";
}) {
  const [ref, inView] = useInView<HTMLDivElement>(0.08);
  return (
    <Tag ref={ref} className={`reveal${inView ? " in" : ""}${className ? " " + className : ""}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </Tag>
  );
}
