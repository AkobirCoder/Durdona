import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Figtree } from "next/font/google";
import { site } from "@/config/durdona";
import "./globals.css";

const display = Bodoni_Moda({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  variable: "--font-display",
});
const ui = Figtree({ subsets: ["latin", "latin-ext"], variable: "--font-ui" });

export const metadata: Metadata = {
  title: site.pageTitle,
  description: site.pageDescription,
  // Shaxsiy sovg‘a: qidiruv tizimlariga chiqmasin.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#060b20",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uz" className={`${display.variable} ${ui.variable}`}>
      <body>{children}</body>
    </html>
  );
}
