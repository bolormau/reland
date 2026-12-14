"use client";
import { useState } from "react";
import { AiInMongolian, T } from "./T";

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
          <p lang="mn">{state.text}</p>
          <p className="source"><T k="aiWrote" /> <AiInMongolian /></p>
        </>
      ) : (
        <>
          <button className="secondary" onClick={load} disabled={state.s === "loading"}>
            <T k={state.s === "loading" ? "writing" : state.s === "error" ? "retry" : "getExplain"} />
          </button>
          {state.s === "error" && <p className="source"><T k="explainFailed" /></p>}
        </>
      )}
    </div>
  );
}
