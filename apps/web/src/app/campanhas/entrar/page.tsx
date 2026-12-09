import type { Metadata } from "next";
import Link from "next/link";
import { requireSession } from "@/lib/supabase/session";
import { JoinForm } from "./JoinForm";

export const metadata: Metadata = { title: "Entrar numa mesa" };

export default async function EntrarNaMesaPage() {
  await requireSession("/campanhas/entrar");
  return (
    <section className="mx-auto max-w-lg py-16">
      <Link href="/campanhas" className="text-sm text-pergaminho/50 hover:text-pergaminho">
        ← Mesas
      </Link>
      <h1 className="mt-3 font-display text-3xl">Entrar numa mesa</h1>
      <p className="mt-3 text-pergaminho/70">
        O mestre gera um link de convite na página da mesa e manda para você. Abra o link ou cole
        ele aqui.
      </p>
      <JoinForm />
      <ol className="mt-10 grid gap-3 border-t border-pergaminho/8 pt-6 text-sm text-pergaminho/60">
        <li>
          <strong className="text-pergaminho">Depois de entrar</strong>, crie seu personagem dentro
          da mesa: o mestre define o rank inicial e o que vale.
        </li>
        <li>
          <strong className="text-pergaminho">Envie a ficha</strong> para o mestre. Ele aprova a
          ficha inteira, técnicas incluídas, ou pede ajustes com uma nota.
        </li>
      </ol>
    </section>
  );
}
