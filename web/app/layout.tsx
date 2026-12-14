import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import Nav from "@/components/Nav";
import { PREFS_SCRIPT } from "@/lib/prefs-script";
import "./globals.css";

// cyrillic-ext holds the Mongolian letters Ө and Ү.
const manrope = Manrope({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font" });

export const metadata: Metadata = {
  title: { default: "ReLand — Өмнөговийн уурхайн хяналт", template: "%s — ReLand" },
  description: "Өмнөговийн уурхайн бүсүүдийг хиймэл дагуулын зургаар харж, шалгах дарааллаа гаргана.",
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#1c1c1e" }, { media: "(prefers-color-scheme: light)", color: "#f5f5f7" }],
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
        {children}
      </body>
    </html>
  );
}
