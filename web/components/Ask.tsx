"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import { AiInMongolian, T } from "./T";

type Reply = { answer: string; answered: boolean; sources: { id: string; title: string }[] };
type Item = { id: number; q: string; reply: Reply | "error" | "unchecked" | null };
const link = (id: string) => (id.startsWith("omn-") ? `/areas/${id}` : id === "summary" || id === "order" ? "/areas" : "/method");

export default function Ask({ prepared }: { prepared: string[] }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(0);
  const lang = useLang();
  const busy = items.some((i) => i.reply === null);

  // The API sleeps when nobody uses it. This wakes it, so the first real request is fast.
  useEffect(() => { fetch("/api/health").catch(() => {}); }, []);

  async function send(q: string) {
    q = q.trim();
    if (q.length < 3 || busy) return;
    const id = next.current++;
    const done = (reply: Item["reply"]) => setItems((all) => all.map((i) => (i.id === id ? { ...i, reply } : i)));
    setItems((all) => [{ id, q, reply: null }, ...all]);
    setText("");
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q }) });
      done(r.ok ? await r.json() : r.status === 502 ? "unchecked" : "error");
    } catch {
      done("error");
    }
  }
  return (
    <>
      <form className="ask" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={t(lang, "askPlaceholder")} aria-label={t(lang, "askQuestion")} />
        <button className="primary" disabled={busy || text.trim().length < 3}><T k="askSend" /></button>
      </form>
      <p className="l-en ai-note" lang="en">{t("en", "askMongolian")}</p>
      <div className="chips" lang="mn">{prepared.map((q) => <button key={q} className="secondary" disabled={busy} onClick={() => send(q)}>{q}</button>)}</div>
      <div className="answers" aria-live="polite">
        {items.map((i) => (
          <article className="panel" key={i.id}>
            <p className="muted">{i.q}</p>
            {i.reply === null && <p className="thinking"><T k="askThinking" /></p>}
            {i.reply === "error" && <p><T k="askError" /></p>}
            {i.reply === "unchecked" && <p><T k="askUnchecked" /></p>}
            {i.reply && typeof i.reply === "object" && (
              <>
                <p className="answer" lang="mn">{i.reply.answer}</p>
                <AiInMongolian />
                {i.reply.sources.length > 0 && (
                  <p className="cites"><span><T k={i.reply.answered ? "askSources" : "askChecked"} /></span>{i.reply.sources.slice(0, 5).map((s) => <Link key={s.id} href={link(s.id)}>{s.title}</Link>)}</p>
                )}
              </>
            )}
          </article>
        ))}
      </div>
      <p className="source"><T k="askNote" /></p>
    </>
  );
}
