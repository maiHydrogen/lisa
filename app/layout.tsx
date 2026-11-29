import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sponsorship Growth Center",
  description: "Sponsor pipeline command center for CampusFest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-navy antialiased">{children}</body>
    </html>
  );
}
