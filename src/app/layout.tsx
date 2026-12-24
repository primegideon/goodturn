import type { Metadata } from "next";
import { Archivo_Black, DM_Sans, Geist, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const archivoBlack = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GoodTurn | Campus Peer Help",
  description:
    "Need a charger, a lift, or an extra hand? Just ask the folks around you.",
  openGraph: {
    title: "GoodTurn | Campus Peer Help",
    description:
      "Need a charger, a lift, or an extra hand? Just ask the folks around you.",
    siteName: "GoodTurn",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "GoodTurn | Campus Peer Help",
    description:
      "Need a charger, a lift, or an extra hand? Just ask the folks around you.",
  },
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "256x256" },
      { url: "/icon.png", type: "image/png", sizes: "64x64" },
    ],
    shortcut: "/favicon.png",
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geist.variable} ${jetbrainsMono.variable} ${archivoBlack.variable} ${dmSans.variable} h-full antialiased scroll-smooth`}
    >
      <body className="min-h-full flex flex-col bg-[var(--background)] text-[var(--foreground)] font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
