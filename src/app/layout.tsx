import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GoodTurn — Campus Peer Help",
  description: "School-scoped peer help confirmed by a 4-digit Safety PIN.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-950 font-sans">
        {children}
      </body>
    </html>
  );
}
