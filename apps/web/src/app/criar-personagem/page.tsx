import type { Metadata } from "next";
import Link from "next/link";
import { listMyCampaigns } from "@/features/campaigns/queries";
import { Wizard } from "@/features/character-wizard/Wizard";
import { arcanoRuleset } from "@/lib/ruleset";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSession, requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Criar personagem" };

type Props = { searchParams: Promise<{ demo?: string }> };

/**
 * Visitantes experimentam o assistente (nada é salvo). Quem entrou escolhe onde o personagem vai
 * morar: numa mesa (com as regras e a aprovação do mestre) ou livre.
 */
export default async function CriarPersonagemPage({ searchParams }: Props) {
  const { demo } = await searchParams;
  const session = supabaseEnv() ? await getSession() : null;

  if (!session || demo !== undefined) {
    return (
      <>
        <header className="py-10">
          <h1 className="font-display text-3xl sm:text-4xl">Criar personagem</h1>
          <p className="mt-2 max-w-2xl text-pergaminho/70">
            Experimente o assistente com as regras do <strong>{arcanoRuleset.name}</strong>. Nada
            aqui é salvo:{" "}
            {session ? (
              <Link href="/criar-personagem" className="text-arcano-300 underline">
                volte e escolha uma mesa
              </Link>
            ) : (
              <Link href="/entrar" className="text-arcano-300 underline">
                entre na sua conta
              </Link>
            )}{" "}
            para criar de verdade.
          </p>
        </header>
        <Wizard ruleset={arcanoRuleset} />
      </>
    );
  }

  const { supabase } = await requireSession("/criar-personagem");
  const tables = (await listMyCampaigns(supabase, session.userId)).filter(
    (c) => c.role !== "observador",
  );

  return (
    <section className="py-12">
      <h1 className="font-display text-3xl sm:text-4xl">Criar personagem</h1>
      <p className="mt-2 max-w-2xl text-pergaminho/70">
        Onde ele vai jogar? Numa mesa, o mestre define os limites e aprova a ficha antes da primeira
        sessão.
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div>
          <h2 className="font-display text-xl">Para uma mesa</h2>
          {tables.length === 0 ? (
            <p className="mt-3 text-sm text-pergaminho/60">
              Você ainda não está em nenhuma mesa.{" "}
              <Link href="/campanhas/entrar" className="text-arcano-300 underline">
                Entre com o link do convite
              </Link>{" "}
              e volte aqui.
            </p>
          ) : (
            <ul className="stagger mt-3 grid gap-3 sm:grid-cols-2">
              {tables.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/campanhas/${t.id}/personagens/novo`}
                    className="lift card block h-full rounded-xl p-5 hover:border-pergaminho/25"
                  >
                    <span className="font-display text-xl text-arcano-300">{t.name}</span>
                    <span className="mt-2 block text-sm text-pergaminho/60">
                      Criar com as regras desta mesa →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="grid h-fit gap-4">
          <Link
            href="/personagens/novo"
            className="lift card block rounded-xl p-5 hover:border-pergaminho/25"
          >
            <span className="font-display text-lg">Personagem livre</span>
            <span className="mt-1 block text-sm text-pergaminho/60">
              Fora de mesa, salvo na sua conta. Só o primeiro rank e sem técnicas próprias.
            </span>
          </Link>
          <Link
            href="/criar-personagem?demo"
            className="block rounded-xl border border-dashed border-pergaminho/15 p-5 text-sm text-pergaminho/60 hover:border-pergaminho/30 hover:text-pergaminho"
          >
            Só experimentar o assistente (não salva)
          </Link>
        </aside>
      </div>
    </section>
  );
}
