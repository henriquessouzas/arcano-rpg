import type { Metadata, Viewport } from "next";
import { Fraunces, Instrument_Sans } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { HeaderNav } from "@/components/HeaderNav";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const titulo = Fraunces({
  subsets: ["latin", "latin-ext"],
  variable: "--font-titulo",
  axes: ["SOFT", "opsz"],
});

const texto = Instrument_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-texto",
});

export const metadata: Metadata = {
  title: { default: "Arcano RPG", template: "%s · Arcano RPG" },
  description: "Plataforma para mestres e jogadores: fichas validadas, campanhas e regras da mesa.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#100e0c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${texto.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        <Suspense fallback={<HeaderNav items={[]} account={null} />}>
          <SiteHeader />
        </Suspense>
        <main className="mx-auto max-w-6xl px-5 pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-10">
          {children}
        </main>
      </body>
    </html>
  );
}
