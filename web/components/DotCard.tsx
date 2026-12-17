"use client";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import CountUp from "./CountUp";
import { T } from "./T";
import type { AiPoints } from "./types";

type Result = { probability: number; is_mine: boolean };
const WHERE = { in: "whereIn", out: "whereOut", ref: "whereRef" } as const;

/** Google's satellite embedding of every point and year: 64 signed bytes each, in the order of the points file.
 *  The file is read once per area, when the first point is tapped. */
const files = new Map<string, Promise<Int8Array>>();
function embedding(id: string, at: number): Promise<number[]> {
  let file = files.get(id);
  if (!file) {
    file = fetch(`/data/points/${id}.emb.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => new Int8Array(b));
    file.catch(() => files.delete(id)); // a failed download is tried again at the next tap
    files.set(id, file);
  }
  return file.then((all) => Array.from(all.subarray(at * 64, at * 64 + 64)));
}

/** The app sends this point's satellite values to the API, and the trained model answers live. */
export default function DotCard({ id, ai, index, year, onClose }: { id: string; ai: AiPoints; index: number; year: number; onClose: () => void }) {
  const [result, setResult] = useState<Result | "error" | null>(null);
  const point = ai.points[index], k = Math.max(0, ai.years.indexOf(year));
  useEffect(() => {
    const stop = new AbortController();
    const values = Object.fromEntries(ai.inputs.map((name, i) => [name, point.v[k][i]]));
    embedding(id, index * ai.years.length + k)
      .then((emb) => fetch("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...values, emb }), signal: stop.signal }))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setResult)
      .catch((e) => { if (e.name !== "AbortError") setResult("error"); });
    return () => stop.abort();
  }, [id, ai, index, point, k]);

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
