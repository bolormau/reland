"use client";
import { useSyncExternalStore } from "react";
import type { Lang } from "./i18n";

export type Theme = "dark" | "light";

const subscribe = (cb: () => void) => {
  const o = new MutationObserver(cb);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "data-theme"] });
  return () => o.disconnect();
};

/** The current language. Use it for attributes (aria-label, placeholder); visible text uses <T>. */
export const useLang = (): Lang =>
  useSyncExternalStore(subscribe, () => (document.documentElement.lang === "en" ? "en" : "mn"), () => "mn");
export const useTheme = (): Theme =>
  useSyncExternalStore(subscribe, () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"), () => "dark");

/** True on phones, where the area card is a bottom sheet. Must match the 800px breakpoint in globals.css. */
export function useNarrow() {
  return useSyncExternalStore(
    (cb) => { const m = matchMedia("(max-width: 800px)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => matchMedia("(max-width: 800px)").matches,
    () => false,
  );
}

function save(name: string, value: string) {
  try { localStorage.setItem(name, value); } catch {}
}
export function toggleLang() {
  const next: Lang = document.documentElement.lang === "en" ? "mn" : "en";
  document.documentElement.lang = next;
  save("lang", next);
}
export function toggleTheme() {
  const next: Theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  save("theme", next);
}
