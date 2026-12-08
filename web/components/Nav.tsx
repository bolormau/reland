"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";

const LINKS = [["/", "Газрын зураг"], ["/areas", "Бүсүүд"], ["/ask", "Асуух"], ["/method", "Арга зүй"]] as const;

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="glass nav" aria-label="Үндсэн цэс">
      <Link className="nav-logo" href="/" aria-label="ReLand, нүүр хуудас"><Logo size={22} /></Link>
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
