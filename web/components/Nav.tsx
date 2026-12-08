"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/", "Газрын зураг"], ["/areas", "Бүсүүд"], ["/model", "Загвар турших"], ["/method", "Арга зүй"]] as const;

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="glass nav" aria-label="Үндсэн цэс">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
