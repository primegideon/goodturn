import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "GoodTurn — Campus Peer Help",
  description:
    "School-scoped peer help with claim-gated meetup details and 4-digit Safety PIN confirmation.",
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
      className="h-full antialiased scroll-smooth"
    >
      <body className="min-h-full flex flex-col bg-[#FAF9F7] text-zinc-900 font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
