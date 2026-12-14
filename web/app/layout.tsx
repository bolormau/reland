import { ViewTransition } from "react";
import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import Nav from "@/components/Nav";
import { PREFS_SCRIPT } from "@/lib/prefs-script";
import "./globals.css";

// cyrillic-ext holds the Mongolian letters Ө and Ү.
const manrope = Manrope({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font" });

export const metadata: Metadata = {
  title: { default: "ReLand — Өмнөговь аймаг дахь уурхайн хяналт", template: "%s — ReLand" },
  description: "Өмнөговь аймаг дахь уурхайн бүсүүдийг хиймэл дагуулын зургаар харж, шалгах дарааллаа гаргана.",
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#1c1c1e" }, { media: "(prefers-color-scheme: light)", color: "#f5eee2" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script sets lang and data-theme from localStorage before the first paint, so React must accept them.
    <html lang="mn" data-theme="dark" className={manrope.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
      </head>
      <body>
        <Nav />
        {/* Route changes cross-fade and rise (CSS: ::view-transition-*(.page)). */}
        <ViewTransition default="page">{children}</ViewTransition>
      </body>
    </html>
  );
}
