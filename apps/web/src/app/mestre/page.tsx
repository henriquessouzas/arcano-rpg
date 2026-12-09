import type { Metadata } from "next";
import Link from "next/link";
import { buttonGhost, buttonPrimary } from "@/components/styles";
import { listMyCampaigns } from "@/features/campaigns/queries";
import { isGameMaster } from "@/features/campaigns/schema";
import { listPendingReviews } from "@/features/characters/queries";
import { formatSessionDate, upcomingSession } from "@/features/sessions/model";
import { listSessions } from "@/features/sessions/queries";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Painel do mestre" };

/** Início da área Mestrar: o que pede atenção agora em cada mesa que a pessoa conduz. */
export default async function MestrePage() {
  const { session, supabase } = await requireSession("/mestre");
  const tables = (await listMyCampaigns(supabase, session.userId)).filter((c) =>
    isGameMaster(c.role),
  );
  const [pending, sessions] = await Promise.all([
    listPendingReviews(
      supabase,
      tables.map((t) => t.id),
    ),
    Promise.all(tables.map((t) => listSessions(supabase, t.id))),
  ]);
  const now = Date.now();

  return (
    <div className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl">Painel do mestre</h1>
          <p className="mt-2 max-w-xl text-pergaminho/70">
            As mesas que você conduz e o que está esperando por você.
          </p>
        </div>
        <Link href="/campanhas/nova" className={buttonPrimary}>
          Nova mesa
        </Link>
      </header>

      <section className="mt-10 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div>
          <h2 className="font-display text-xl">Fichas para revisar</h2>
          {pending.length === 0 ? (
            <p className="mt-3 text-sm text-pergaminho/55">
              Nenhuma ficha esperando. Quando um jogador enviar a ficha (com as técnicas dela), ela
              aparece aqui.
            </p>
          ) : (
            <ul className="stagger mt-3 grid gap-2">
              {pending.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/personagens/${c.id}`}
                    className="lift card flex items-center justify-between gap-3 rounded-lg px-4 py-3 hover:border-pergaminho/25"
                  >
                    <span>
                      <span className="font-display text-lg">{c.name}</span>
                      <span className="block text-xs text-pergaminho/50">
                        {tables.find((t) => t.id === c.campaignId)?.name}
                      </span>
                    </span>
                    <span className="text-sm text-arcano-300">Revisar →</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mt-10 font-display text-xl">Suas mesas</h2>
          {tables.length === 0 ? (
            <p className="mt-3 text-sm text-pergaminho/55">
              Você ainda não mestra nenhuma mesa. Crie uma e convide os jogadores pelo link.
            </p>
          ) : (
            <ul className="stagger mt-3 grid gap-3 sm:grid-cols-2">
              {tables.map((t, i) => {
                const next = upcomingSession(sessions[i] ?? [], now);
                const waiting = pending.filter((p) => p.campaignId === t.id).length;
                return (
                  <li key={t.id}>
                    <Link
                      href={`/campanhas/${t.id}`}
                      className="lift card block h-full rounded-xl p-5 hover:border-pergaminho/25"
                    >
                      <h3 className="font-display text-xl text-arcano-300">{t.name}</h3>
                      <p className="mt-2 text-sm text-pergaminho/60">
                        {next
                          ? `Próxima sessão: ${formatSessionDate(next.scheduledAt)}`
                          : "Nenhuma sessão marcada"}
                      </p>
                      {waiting > 0 && (
                        <p className="mt-1 text-sm text-ouro-400">
                          {waiting} ficha{waiting > 1 ? "s" : ""} para revisar
                        </p>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <aside className="card h-fit rounded-xl p-5 text-sm">
          <h2 className="font-display text-lg">Como montar a mesa</h2>
          <ol className="mt-3 grid gap-3 text-pergaminho/70">
            <li>
              <strong className="text-pergaminho">1. Crie a mesa</strong> e ajuste as regras e os
              limites de criação (rank inicial, técnicas próprias).
            </li>
            <li>
              <strong className="text-pergaminho">2. Convide</strong>: na página da mesa, gere um
              link de convite e mande para os jogadores.
            </li>
            <li>
              <strong className="text-pergaminho">3. Revise as fichas</strong>: cada jogador cria o
              personagem na mesa e envia. Você aprova a ficha inteira, técnicas incluídas, ou pede
              ajustes com uma nota.
            </li>
            <li>
              <strong className="text-pergaminho">4. Jogue</strong>: planeje sessões, use a sala e a
              conversa da mesa.
            </li>
          </ol>
          <Link href="/campanhas" className={`${buttonGhost} mt-4 inline-block`}>
            Ver todas as mesas
          </Link>
        </aside>
      </section>
    </div>
  );
}
