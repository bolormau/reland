import type { ReactNode } from "react";
import { t, type Args, type Key, type Lang } from "@/lib/i18n";

/** Renders text in both languages; CSS shows the one that matches <html lang>.
 *  The inline script in the layout sets lang before the first paint, so the page never flashes the wrong language.
 *  Works in Server and Client Components. */
export function Both({ f }: { f: (lang: Lang) => ReactNode }) {
  return <><span className="l-mn" lang="mn">{f("mn")}</span><span className="l-en" lang="en">{f("en")}</span></>;
}

export function T<K extends Key>({ k, a }: { k: K; a?: Args<K> }) {
  return <Both f={(lang) => t(lang, k, ...((a ?? []) as Args<K>))} />;
}

/** Shown only in English mode, next to texts the AI writes in Mongolian. */
export function AiInMongolian() {
  return <span className="l-en ai-note" lang="en">{t("en", "aiInMongolian")}</span>;
}
