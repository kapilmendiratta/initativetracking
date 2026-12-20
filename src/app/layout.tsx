import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Team Tracker",
  description: "Track team activities for 1:1s, monthly progress and year-end reviews.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
