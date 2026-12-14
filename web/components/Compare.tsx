"use client";
import { useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";

/** Two images on top of each other; a handle reveals the later one. Arrow keys move it too. */
export default function Compare({ before, after }: { before: ReactNode; after: ReactNode }) {
  const [at, setAt] = useState(50);
  const lang = useLang();
  return (
    <div className="compare" style={{ "--at": `${at}%` } as React.CSSProperties}>
      <div className="compare-layer">{before}</div>
      <div className="compare-layer compare-after" aria-hidden>{after}</div>
      <span className="compare-line" aria-hidden><i /></span>
      <span className="compare-tag left" aria-hidden>2019</span>
      <span className="compare-tag right" aria-hidden>2025</span>
      <input type="range" min={0} max={100} step={1} value={at} onChange={(e) => setAt(+e.target.value)} aria-label={t(lang, "compareAria")} />
    </div>
  );
}
