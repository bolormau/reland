import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--inter" });

export const metadata: Metadata = {
  title: "ReLand — Өмнөговийн уурхайн хяналт",
  description: "Өмнөговийн уурхайн бүсүүдийг хиймэл дагуулын зургаар харж, шалгах дарааллаа гаргана.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
