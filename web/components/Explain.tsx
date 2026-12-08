"use client";
import { useState } from "react";

type State = { s: "idle" | "loading" | "error" } | { s: "done"; text: string };

export default function Explain({ id }: { id: string }) {
  const [state, setState] = useState<State>({ s: "idle" });
  async function load() {
    setState({ s: "loading" });
    try {
      const r = await fetch(`/api/explain/${id}`, { method: "POST" });
      if (!r.ok) throw new Error(String(r.status));
      setState({ s: "done", text: (await r.json()).text });
    } catch {
      setState({ s: "error" });
    }
  }
  return (
    <div className="explain" aria-live="polite">
      {state.s === "done" ? (
        <>
          <p>{state.text}</p>
          <p className="source">AI бичсэн. Текст дэх тоо бүрийг хэмжилтийн өгөгдөлтэй автоматаар тулгасан.</p>
        </>
      ) : (
        <>
          <button className="secondary" onClick={load} disabled={state.s === "loading"}>
            {state.s === "loading" ? "Бичиж байна…" : state.s === "error" ? "Дахин оролдох" : "AI тайлбар авах"}
          </button>
          {state.s === "error" && <p className="source">AI тайлбар одоогоор бэлэн биш байна.</p>}
        </>
      )}
    </div>
  );
}
