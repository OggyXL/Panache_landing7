import type { Metadata, Viewport } from "next";
import { Red_Hat_Display, Red_Hat_Text } from "next/font/google";
import "./globals.css";

const head = Red_Hat_Display({ subsets: ["latin"], variable: "--font-head" });
const text = Red_Hat_Text({ subsets: ["latin"], variable: "--font-text" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: { default: "WearWise: more outfits from clothes you own", template: "%s | WearWise" },
  description:
    "Photograph your clothes once. WearWise builds outfits from them, suggests what to wear each day, packs for trips and shows what you really use.",
  openGraph: { title: "WearWise", description: "More outfits from the clothes you already own.", type: "website" },
};
export const viewport: Viewport = { themeColor: "#651129" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${head.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
