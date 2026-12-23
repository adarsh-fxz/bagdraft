import type { Metadata, Viewport } from "next";
import { Figtree, Mona_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { ConnectDialog } from "@/components/wallet/connect-dialog";

import "./globals.css";

const mona = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona",
});

/** Figures only: its digits share one width and have no slashed zero. */
const figures = Figtree({
  subsets: ["latin"],
  variable: "--font-figures",
});

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: "BAGDRAFT: fill your bag",
  description:
    "Pick three real tokens off the tree, then race five rivals on live prices. The best bag takes the pot.",
};

export const viewport: Viewport = {
  themeColor: "#0a1628",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // Next.js reads the attribute: a new page starts at its top without scrolling there.
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${mona.variable} ${figures.variable}`}
    >
      <body>
        {children}
        <ConnectDialog />
      </body>
    </html>
  );
}
