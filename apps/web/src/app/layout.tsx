import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AccountLink } from "@/components/AccountLink";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Arcano RPG", template: "%s · Arcano RPG" },
  description: "Plataforma para mestres e jogadores: fichas validadas, campanhas e regras da mesa.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh antialiased">
        <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <Link href="/" className="font-display text-xl tracking-wide text-arcano-300">
            Arcano
          </Link>
          <nav className="flex gap-6 text-sm text-white/70">
            <Link href="/criar-personagem" className="hover:text-white">
              Criar personagem
            </Link>
            <Link href="/tecnicas" className="hover:text-white">
              Técnicas
            </Link>
            <Suspense fallback={null}>
              <AccountLink />
            </Suspense>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-6 pb-24">{children}</main>
      </body>
    </html>
  );
}
