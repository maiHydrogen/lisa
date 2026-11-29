import type { Metadata } from "next";
import { Comfortaa, Unbounded } from "next/font/google";
import "./globals.css";

const comfortaa = Comfortaa({ subsets: ["latin"], variable: "--font-comfortaa" });
const unbounded = Unbounded({ subsets: ["latin"], variable: "--font-unbounded" });

export const metadata: Metadata = {
  title: "Lisa | Sponsorship Growth OS",
  description: "Sponsor pipeline command center for CampusFest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${comfortaa.variable} ${unbounded.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-navy antialiased">{children}</body>
    </html>
  );
}
