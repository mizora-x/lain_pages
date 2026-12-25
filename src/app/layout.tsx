import type { Metadata } from "next";
import { DotGothic16 } from "next/font/google";
import localFont from "next/font/local";
import { SITE_URL } from "@/lib/metadata";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

const dotGothic16 = DotGothic16({
  subsets: ["latin"],
  variable: "--font-dot-gothic",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Locus Solus in Wired",
  description: "portfolios of the future",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body
        className={`${geistMono.variable} ${geistSans.variable} ${dotGothic16.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
