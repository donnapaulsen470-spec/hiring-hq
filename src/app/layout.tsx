import type { Metadata } from "next";
import { Poppins } from "next/font/google";

import { MetaPageviewTracker } from "@/components/analytics/meta-pageview-tracker";
import { MetaPixelBootstrap } from "@/components/analytics/meta-pixel-bootstrap";

import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "HIRING HQ | Hiring HQ",
  description: "Hiring HQ hiring pipeline",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        {/* Stable fallback stylesheet generated at build time for non-hashed access. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/app-fallback.css" />
      </head>
      <body className={`${poppins.variable} min-h-screen`}>
        <MetaPixelBootstrap />
        <MetaPageviewTracker />
        {children}
      </body>
    </html>
  );
}
