"use client";
import { useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import { AiInMongolian, Both, T } from "./T";
import { changeText, type Area } from "./types";

type State = { s: "idle" | "loading" | "error" | "busy" } | { s: "done"; text: string };
// The prompt (backend/explain.py) asks for three sentences in this order.
const PARTS = ["exObserved", "exWhy", "exCheck"] as const;

/** The measured values the AI was given, so a reader can check its numbers against them. */
function facts(a: Area): ((l: Lang) => string)[] {
  const c = a.point_change;
  return [
    (l) => changeText(a, l),
    ...(a.change_range_km2 ? [(l: Lang) => t(l, "exRange", a.change_range_km2![0].toFixed(2), a.change_range_km2![1].toFixed(2))] : []),
    ...(c ? [(l: Lang) => t(l, "exNew", c.out_new_pct, c.ref_new_pct), (l: Lang) => t(l, "exStay", c.in_stay_pct)] : []),
  ];
}

export default function Explain({ id, area }: { id: string; area?: Area }) {
  const [state, setState] = useState<State>({ s: "idle" });
  const lang = useLang();
  async function load() {
    setState({ s: "loading" });
    try {
      const r = await fetch(`/api/explain/${id}`, { method: "POST" });
      if (r.status === 429) return setState({ s: "busy" });
      if (!r.ok) throw new Error(String(r.status));
      setState({ s: "done", text: (await r.json()).text });
    } catch {
      setState({ s: "error" });
    }
  }
  const parts = state.s === "done" ? state.text.split(/(?<=[.!?])\s+(?=\S)/).filter(Boolean) : [];
  return (
    <div className="explain" aria-live="polite">
      {state.s === "done" ? (
        <>
          {parts.length === PARTS.length ? (
            <ol className="ex-parts">
              {parts.map((p, i) => <li key={i}><b><T k={PARTS[i]} /></b><p lang="mn">{p}</p></li>)}
            </ol>
          ) : <p lang="mn">{state.text}</p>}
          {area && (
            <div className="ex-facts">
              <p className="ex-facts-h"><T k="exFacts" /></p>
              <ul>{facts(area).map((f, i) => <li key={i}><Both f={f} /></li>)}</ul>
            </div>
          )}
          <p className="source"><T k="aiWrote" /> <AiInMongolian /></p>
        </>
      ) : state.s === "loading" ? (
        <div className="skeleton" aria-label={t(lang, "writing")}><i /><i /><i /></div>
      ) : (
        <>
          <button className="secondary" onClick={load}><T k={state.s === "error" || state.s === "busy" ? "retry" : "getExplain"} /></button>
          <p className="source"><T k={state.s === "error" ? "explainFailed" : state.s === "busy" ? "tooMany" : "exWhat"} /></p>
        </>
      )}
    </div>
  );
}
