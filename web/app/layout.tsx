import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import Nav from "@/components/Nav";
import "./globals.css";

// cyrillic-ext holds the Mongolian letters Ө and Ү.
const manrope = Manrope({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font" });

export const metadata: Metadata = {
  title: { default: "ReLand — Өмнөговийн уурхайн хяналт", template: "%s — ReLand" },
  description: "Өмнөговийн уурхайн бүсүүдийг хиймэл дагуулын зургаар харж, шалгах дарааллаа гаргана.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" className={manrope.variable}>
      <body>
        <Nav />
        {children}
      </body>
    </html>
  );
}
