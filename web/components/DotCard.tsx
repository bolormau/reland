"use client";
import { useEffect, useState } from "react";
import CountUp from "./CountUp";
import type { AiPoints } from "./types";

type Result = { probability: number; is_mine: boolean };
const WHERE = { in: "2019 оны хил дотор", out: "Хилээс гадна, 1 км дотор", ref: "Уурхайгаас хол, жишиг газар" };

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

  const dotSays = point.p[k] >= ai.cutoff;
  return (
    <div className="glass dot-card" role="status">
      <button className="dot-close" onClick={onClose} aria-label="Хаах">×</button>
      <p className="muted">Уурхай байх магадлал, {year}</p>
      {result === null && <p className="hero">…</p>}
      {result === "error" && <p>Загварын серверт холбогдсонгүй.</p>}
      {result && result !== "error" && (
        <>
          <p className="hero"><CountUp value={100 * result.probability} digits={0} /><small>%</small></p>
          <span className="bar" aria-hidden><i style={{ width: `${100 * result.probability}%` }} /></span>
          <p className="muted">{WHERE[point.part]}</p>
          {result.is_mine !== dotSays && (
            <p className="muted">Энэ бүсийг огт үзээгүй загвар {Math.round(100 * point.p[k])}% гэж өгсөн. Цэг үүнийг харуулж байна.</p>
          )}
        </>
      )}
    </div>
  );
}
