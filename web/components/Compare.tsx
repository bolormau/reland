"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";

/** Two images on top of each other; a handle reveals the later one. Arrow keys move it too. */
export default function Compare({ before, after }: { before: ReactNode; after: ReactNode }) {
  const [at, setAt] = useState(96);
  const lang = useLang();
  const touched = useRef(false);
  // On load the line sweeps from right to the middle, wiping 2025 in, so it is clear the image can be dragged.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setAt(50);
    let raf = 0;
    const start = setTimeout(() => {
      const t0 = performance.now();
      const step = (now: number) => {
        if (touched.current) return;
        const k = Math.min(1, (now - t0) / 1300);
        setAt(96 - 46 * (1 - Math.pow(1 - k, 4)));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, 700);
    return () => { clearTimeout(start); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div className="compare" style={{ "--at": `${at}%` } as React.CSSProperties}>
      <div className="compare-layer">{before}</div>
      <div className="compare-layer compare-after" aria-hidden>{after}</div>
      <span className="compare-line" aria-hidden><i /></span>
      <span className="compare-tag left" aria-hidden>2019</span>
      <span className="compare-tag right" aria-hidden>2025</span>
      <input type="range" min={0} max={100} step={1} value={at} onChange={(e) => { touched.current = true; setAt(+e.target.value); }} aria-label={t(lang, "compareAria")} />
    </div>
  );
}
