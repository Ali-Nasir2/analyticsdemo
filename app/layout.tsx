import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Real-Time Analytics Dashboard", template: "%s · Real-Time Analytics" },
  description: "A premium, real-time analytics dashboard demo (V1: no database) built with Next.js.",
  openGraph: {
    title: "Real-Time Analytics Dashboard",
    description: "Live KPIs, charts, and alerts powered by a synthetic event stream.",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
