"use client";
import { useState } from "react";
import { failKey } from "@/lib/api";
import { t, type Key, type Lang } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import { AiInMongolian, Both, T } from "./T";
import { changeText, LAST, type Area } from "./types";

type Parts = { observed: string; why: string; check: string };
type State = { s: "idle" | "loading" } | { s: "failed"; key: Key } | { s: "done"; text: string; parts?: Parts };
// The API returns the three parts (backend/explain.py); older APIs return only the text, which is split into sentences.
const LABELS = ["exObserved", "exWhy", "exCheck"] as const;
function partsOf(s: { text: string; parts?: Parts }): string[] | null {
  if (s.parts && s.parts.observed && s.parts.why && s.parts.check) return [s.parts.observed, s.parts.why, s.parts.check];
  const p = s.text.split(/(?<=[.!?])\s+(?=\S)/).filter(Boolean);
  return p.length === LABELS.length ? p : null;
}

/** The measured values the AI was given, so a reader can check its numbers against them. */
function facts(a: Area): ((l: Lang) => string)[] {
  const c = a.point_change;
  return [
    (l) => changeText(a, l),
    ...(a.change_range_km2 ? [(l: Lang) => t(l, "exRange", a.change_range_km2![0].toFixed(2), a.change_range_km2![1].toFixed(2))] : []),
    ...(a.size_check && a.model_area_km2 ? [(l: Lang) => t(l, "exSize", a.model_area_km2![LAST].toFixed(1), a.size_check!.by_eye_km2.toFixed(1), a.size_check!.points)] : []),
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
      if (!r.ok) return setState({ s: "failed", key: await failKey(r, "explainFailed", "explainFailed") });
      const b = await r.json();
      setState({ s: "done", text: b.text, parts: b.parts ?? undefined });
    } catch {
      setState({ s: "failed", key: "explainFailed" });
    }
  }
  const parts = state.s === "done" ? partsOf(state) : null;
  return (
    <div className="explain" aria-live="polite">
      {state.s === "done" ? (
        <>
          {parts ? (
            <ol className="ex-parts">
              {parts.map((p, i) => <li key={i}><b><T k={LABELS[i]} /></b><p lang="mn">{p}</p></li>)}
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
          <button className="secondary" onClick={load}><T k={state.s === "failed" ? "retry" : "getExplain"} /></button>
          <p className="source"><T k={state.s === "failed" ? state.key : "exWhat"} /></p>
        </>
      )}
    </div>
  );
}
