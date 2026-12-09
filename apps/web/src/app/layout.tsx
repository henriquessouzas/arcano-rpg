import type { Metadata, Viewport } from "next";
import { Fraunces, Instrument_Sans } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { BackToTop } from "@/components/BackToTop";
import { HeaderNav } from "@/components/HeaderNav";
import { MotionEffects } from "@/components/MotionEffects";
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
    <html
      lang="pt-BR"
      data-scroll-behavior="smooth"
      className={`${titulo.variable} ${texto.variable}`}
    >
      <body className="min-h-dvh font-sans antialiased">
        <Suspense fallback={<HeaderNav items={[]} account={null} mode={null} />}>
          <SiteHeader />
        </Suspense>
        <main
          tabIndex={-1}
          className="mx-auto outline-none max-w-6xl px-5 pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-10"
        >
          {children}
        </main>
        <BackToTop />
        <MotionEffects />
      </body>
    </html>
  );
}
