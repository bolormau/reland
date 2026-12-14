"use client";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import CountUp from "./CountUp";
import { T } from "./T";
import type { AiPoints } from "./types";

type Result = { probability: number; is_mine: boolean };
const WHERE = { in: "whereIn", out: "whereOut", ref: "whereRef" } as const;

/** The app sends this point's satellite values to the API, and the trained model answers live. */
export default function DotCard({ ai, index, year, onClose }: { ai: AiPoints; index: number; year: number; onClose: () => void }) {
  const [result, setResult] = useState<Result | "error" | null>(null);
  const point = ai.points[index], k = Math.max(0, ai.years.indexOf(year));
  useEffect(() => {
    const stop = new AbortController();
    const body = JSON.stringify(Object.fromEntries(ai.inputs.map((name, i) => [name, point.v[k][i]])));
    fetch("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setResult)
      .catch((e) => { if (e.name !== "AbortError") setResult("error"); });
    return () => stop.abort();
  }, [ai, point, k]);

  const lang = useLang();
  const dotSays = point.p[k] >= ai.cutoff;
  return (
    <div className="glass dot-card" role="status">
      <button className="dot-close" onClick={onClose} aria-label={t(lang, "close")}>×</button>
      <p className="muted"><T k="probMine" a={[year]} /></p>
      {result === null && <p className="hero">…</p>}
      {result !== null && (() => {
        // When the live model cannot be reached, show the value stored with the point.
        const live = result !== "error", prob = live ? result.probability : point.p[k];
        return (
          <>
            <p className="hero"><CountUp value={100 * prob} digits={0} /><small>%</small></p>
            <span className="bar" aria-hidden><i style={{ width: `${100 * prob}%` }} /></span>
            <p className="muted"><T k={WHERE[point.part]} /></p>
            {!live && <p className="muted"><T k="noServer" /></p>}
            {live && result.is_mine !== dotSays && <p className="muted"><T k="unseenModel" a={[Math.round(100 * point.p[k])]} /></p>}
          </>
        );
      })()}
    </div>
  );
}
