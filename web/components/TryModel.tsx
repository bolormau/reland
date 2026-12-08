"use client";
import { useRef, useState } from "react";
import type { Example } from "./data";

type Result = { probability: number; is_mine: boolean; cutoff: number; model: string };
const NAMES: Record<string, string> = {
  B2: "Цэнхэр (B2)", B3: "Ногоон (B3)", B4: "Улаан (B4)", B8: "Ойрын нил улаан (B8)", B11: "Богино долгион 1 (B11)", B12: "Богино долгион 2 (B12)",
  NDVI: "Ургамал (NDVI)", NDWI: "Ус (NDWI)", BSI: "Нүцгэн хөрс (BSI)", B4_tex: "Гадаргын жигд бус байдал (B4)", B11_tex: "Гадаргын жигд бус байдал (B11)",
  NDVI_tex: "Ургамлын жигд бус байдал", elev: "Өндөр, м", slope: "Налуу, °",
};

export default function TryModel({ examples, used }: { examples: Example[]; used: string[] }) {
  const [i, setI] = useState<number | null>(null);
  const [result, setResult] = useState<Result | "loading" | "error" | null>(null);
  const request = useRef(0);

  async function run(k: number) {
    const id = ++request.current;
    setI(k); setResult("loading");
    let next: Result | "error";
    try {
      const r = await fetch("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(examples[k].values) });
      next = r.ok ? await r.json() : "error";
    } catch { next = "error"; }
    if (id === request.current) setResult(next); // ignore a slow answer to an earlier click
  }

  const ex = i === null ? null : examples[i];
  return (
    <>
      <div className="choices" role="group" aria-label="Жишээ цэгүүд">
        {examples.map((e, k) => (
          <button key={k} className="choice" aria-pressed={k === i} onClick={() => run(k)}>
            <b>Цэг {k + 1}</b><span className="muted">{e.lat.toFixed(2)}° N, {e.lon.toFixed(2)}° E</span>
          </button>
        ))}
      </div>
      {ex && (
        <section className="panel" aria-live="polite">
          {result === "loading" && <p className="muted">Тооцоолж байна…</p>}
          {result === "error" && <p>Загварын серверт холбогдсонгүй. Серверээ ажиллуулаад дахин оролдоно уу.</p>}
          {result && typeof result === "object" && (
            <>
              <p className="muted">Уурхай байх магадлал</p>
              <p className="hero">{Math.round(100 * result.probability)}%</p>
              <dl className="facts">
                <div><dt>Загварын хариу</dt><dd>{result.is_mine ? "Уурхай" : "Уурхай биш"}</dd></div>
                <div><dt>2019 оны зураглал дээр</dt><dd>{ex.label ? "Уурхай" : "Уурхай биш"}</dd></div>
                <div><dt>Дүн</dt><dd>{result.is_mine === !!ex.label ? "Таарсан" : "Зөрсөн"}</dd></div>
              </dl>
            </>
          )}
          <details>
            <summary>Загварт өгсөн утгууд</summary>
            <dl className="facts">{used.map((f) => <div key={f}><dt>{NAMES[f] ?? f}</dt><dd>{ex.values[f]}</dd></div>)}</dl>
          </details>
        </section>
      )}
      <p className="source">Эдгээр цэг сургалтын өгөгдлөөс гарсан тул энэ нь үзүүлэн болохоос шалгалт биш. Загварын бодит оноог «Арга зүй» хэсгээс харна уу.</p>
    </>
  );
}
