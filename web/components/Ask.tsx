"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { TOPICS } from "@/lib/ask-questions";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import { AiInMongolian, Both, T } from "./T";

type Reply = { answer: string; answered: boolean; sources: { id: string; title: string }[]; notice?: string };
type Item = { id: number; q: string; reply: Reply | "error" | "unchecked" | "busy" | null };
const link = (id: string) => (id.startsWith("omn-") ? `/areas/${id}` : id === "summary" || id === "order" ? "/areas" : "/method");

export default function Ask({ prepared }: { prepared: string[] }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [topic, setTopic] = useState(0);
  const [copied, setCopied] = useState<number | null>(null);
  const next = useRef(0);
  const lang = useLang();
  const busy = items.some((i) => i.reply === null);
  // The cached questions from the data come first in their topic, so they answer instantly.
  const topics = TOPICS.map((g, i) => (i === 0 ? { ...g, qs: [...new Set([...prepared.slice(0, 1), ...g.qs])] } : g));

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
      done(r.ok ? await r.json() : r.status === 502 ? "unchecked" : r.status === 429 ? "busy" : "error");
    } catch {
      done("error");
    }
  }
  const copy = (i: Item) => {
    if (!i.reply || typeof i.reply !== "object") return;
    navigator.clipboard?.writeText(`${i.q}\n\n${i.reply.answer}\n\n${i.reply.sources.map((s) => s.title).join(", ")}`);
    setCopied(i.id);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <>
      <form className="ask" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={t(lang, "askPlaceholder")} aria-label={t(lang, "askQuestion")} />
        <button className="primary" disabled={busy || text.trim().length < 3}><T k="askSend" /></button>
      </form>
      <p className="ask-basis"><T k="askBasis" /></p>
      <p className="l-en ai-note" lang="en">{t("en", "askMongolian")}</p>

      <section className="ask-try" aria-labelledby="ask-try">
        <h2 id="ask-try" className="ask-h"><T k="askTry" /></h2>
        <div className="ask-topics" role="tablist">
          {topics.map((g, i) => (
            <button key={g.en} role="tab" aria-selected={i === topic} onClick={() => setTopic(i)}><Both f={(l) => g[l]} /></button>
          ))}
        </div>
        <div className="chips" lang="mn" role="tabpanel" key={topic}>
          {topics[topic].qs.map((q) => <button key={q} className="secondary chip" disabled={busy} onClick={() => send(q)}>{q}</button>)}
        </div>
      </section>

      <div className="answers" aria-live="polite">
        {items.map((i) => (
          <article className={`panel answer-card${i.reply === null ? " is-loading" : ""}`} key={i.id}>
            <p className="ask-q">{i.q}</p>
            {i.reply === null && <div className="skeleton" aria-label={t(lang, "askThinking")}><i /><i /><i /></div>}
            {(i.reply === "error" || i.reply === "unchecked" || i.reply === "busy") && (
              <div className="ask-fail">
                <p><T k={i.reply === "error" ? "askError" : i.reply === "busy" ? "tooMany" : "askUnchecked"} /></p>
                <button className="secondary" disabled={busy} onClick={() => send(i.q)}><T k="askAgain" /></button>
              </div>
            )}
            {i.reply && typeof i.reply === "object" && (
              <>
                {!i.reply.answered && <p className="tag warn"><T k="askNoAnswer" /></p>}
                <p className="answer" lang="mn">{i.reply.answer}</p>
                {i.reply.notice && <p className="ask-notice" lang="mn"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M8 7v4.5M8 4.6v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>{i.reply.notice}</p>}
                <AiInMongolian />
                <div className="answer-foot">
                  {i.reply.sources.length > 0 && (
                    <p className="cites"><span><T k={i.reply.answered ? "askSources" : "askChecked"} /></span>{i.reply.sources.slice(0, 5).map((s) => <Link key={s.id} href={link(s.id)}>{s.title}</Link>)}</p>
                  )}
                  <button className="toggle copy" onClick={() => copy(i)}><T k={copied === i.id ? "askCopied" : "askCopy"} /></button>
                </div>
              </>
            )}
          </article>
        ))}
      </div>

      <div className="ask-scope">
        <div><h3><T k="askCan" /></h3><p><T k="askCanText" /></p></div>
        <div><h3><T k="askCannot" /></h3><p><T k="askCannotText" /></p></div>
      </div>
      <p className="source"><T k="askNote" /></p>
    </>
  );
}
