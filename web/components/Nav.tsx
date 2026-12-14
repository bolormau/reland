"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { t, type Key } from "@/lib/i18n";
import { toggleLang, toggleTheme, useLang, useTheme } from "@/lib/prefs";
import Logo from "./Logo";
import { T } from "./T";

const LINKS: [string, Key][] = [["/map", "navMap"], ["/areas", "navAreas"], ["/ask", "navAsk"], ["/method", "navMethod"]];
const Svg = ({ d }: { d: string }) => (
  <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const SUN = "M9 5.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM9 1.5v1.5M9 15v1.5M1.5 9H3M15 9h1.5M3.7 3.7l1 1M13.3 13.3l1 1M3.7 14.3l1-1M13.3 4.7l1-1";
const MOON = "M15 10.5A6.5 6.5 0 017.5 3a6.5 6.5 0 107.5 7.5z";

export default function Nav() {
  const path = usePathname();
  const lang = useLang();
  const theme = useTheme();
  return (
    <nav className="glass nav" aria-label={t(lang, "navLabel")}>
      <Link className="nav-logo" href="/" aria-label={t(lang, "navHome")} aria-current={path === "/" ? "page" : undefined}><Logo size={22} /></Link>
      <div className="nav-links">
        {LINKS.map(([href, key]) => (
          <Link key={href} href={href} aria-current={path.startsWith(href) ? "page" : undefined}><T k={key} /></Link>
        ))}
      </div>
      <div className="nav-tools">
        {/* One button each: a click moves to the other language or theme. Language shows the code it switches to; theme shows only its icon. */}
        <button className="toggle" onClick={toggleLang} aria-label={t(lang, "langAria")} title={t(lang, "langAria")}>
          <T k="langNext" />
        </button>
        <button className="toggle" onClick={toggleTheme} aria-label={t(lang, theme === "dark" ? "themeAriaLight" : "themeAriaDark")} title={t(lang, theme === "dark" ? "themeAriaLight" : "themeAriaDark")}>
          <span className="t-dark"><Svg d={SUN} /></span>
          <span className="t-light"><Svg d={MOON} /></span>
        </button>
      </div>
    </nav>
  );
}
