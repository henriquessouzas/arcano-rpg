import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCampaign } from "@/features/campaigns/queries";
import { isGameMaster } from "@/features/campaigns/schema";
import { Markdown } from "@/features/library/Markdown";
import { createSession } from "@/features/sessions/actions";
import {
  formatMinutes,
  formatSessionDate,
  nextSessionNumber,
  overdueSessions,
  plannedMinutes,
  progress,
  upcomingSession,
} from "@/features/sessions/model";
import { listPlanSummaries, listSessions, listThreads } from "@/features/sessions/queries";
import { SessionForm } from "@/features/sessions/SessionForm";
import { SessionStatusBadge } from "@/features/sessions/SessionStatusBadge";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Sessões" };

const card = "card rounded-xl p-6";

export default async function SessoesPage({ params }: Props) {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}/sessoes`);
  const campaign = await getCampaign(supabase, id, session.userId);
  if (!campaign) notFound();
  const gm = isGameMaster(campaign.role);

  const [sessions, plans, threads, pending] = await Promise.all([
    listSessions(supabase, id),
    gm ? listPlanSummaries(supabase, id) : Promise.resolve(new Map()),
    gm ? listThreads(supabase, id) : Promise.resolve([]),
    gm
      ? supabase
          .from("characters")
          .select("id", { count: "exact", head: true })
          .eq("campaign_id", id)
          .eq("status", "pendente")
          .then((r) => r.count ?? 0)
      : Promise.resolve(0),
  ]);
  const now = Date.now();
  const next = upcomingSession(sessions, now);
  const overdue = overdueSessions(sessions, now);
  const openThreads = threads.filter((t) => t.status !== "resolvido").length;

  return (
    <div className="grid gap-8 py-12">
      <header>
        <Link
          href={`/campanhas/${id}`}
          className="text-sm text-pergaminho/50 hover:text-pergaminho"
        >
          ← {campaign.name}
        </Link>
        <h1 className="mt-3 font-display text-3xl">Sessões</h1>
        <p className="mt-2 max-w-2xl text-pergaminho/70">
          {gm
            ? "Planeje cada encontro da mesa: objetivo, cenas, preparo e o resumo que os jogadores vão ler."
            : "As datas da mesa e o resumo do que já aconteceu."}
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={`${card} sm:col-span-2`}>
          <p className="text-sm text-pergaminho/50">Próxima sessão</p>
          {next ? (
            <>
              <p className="mt-1 font-display text-xl">
                {gm ? (
                  <Link
                    href={`/campanhas/${id}/sessoes/${next.id}`}
                    className="hover:text-arcano-300"
                  >
                    #{next.number} · {next.title}
                  </Link>
                ) : (
                  <>
                    #{next.number} · {next.title}
                  </>
                )}
              </p>
              <p className="text-pergaminho/70">{formatSessionDate(next.scheduledAt)}</p>
            </>
          ) : (
            <p className="mt-1 text-pergaminho/70">Nenhuma marcada.</p>
          )}
        </div>
        {gm && (
          <>
            <Link
              href={`/campanhas/${id}/ganchos`}
              className={`${card} hover:border-pergaminho/25`}
            >
              <p className="text-sm text-pergaminho/50">Ganchos em aberto</p>
              <p className="mt-1 font-display text-3xl">{openThreads}</p>
            </Link>
            <Link href={`/campanhas/${id}`} className={`${card} hover:border-pergaminho/25`}>
              <p className="text-sm text-pergaminho/50">Fichas esperando você</p>
              <p className="mt-1 font-display text-3xl">{pending}</p>
            </Link>
          </>
        )}
      </section>

      {gm && overdue.length > 0 && (
        <p
          role="status"
          className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4 text-sm text-amber-200"
        >
          {overdue.length === 1
            ? `A sessão #${overdue[0]!.number} já passou da data e continua "planejada". Marque como jogada ou cancelada.`
            : `${overdue.length} sessões já passaram da data e continuam "planejadas". Marque como jogadas ou canceladas.`}
        </p>
      )}

      {gm && (
        <details className={card} open={sessions.length === 0}>
          <summary className="cursor-pointer font-display text-xl">Nova sessão</summary>
          <div className="mt-4">
            <SessionForm
              action={createSession.bind(null, id)}
              initial={{
                number: nextSessionNumber(sessions.map((s) => s.number)),
                title: "",
                scheduledAt: null,
                status: "planejada",
              }}
              submitLabel="Criar e planejar"
              showStatus={false}
            />
          </div>
        </details>
      )}

      <section className="grid gap-3">
        <h2 className="font-display text-xl">Todas as sessões ({sessions.length})</h2>
        {sessions.length === 0 && (
          <p className="text-pergaminho/60">
            {gm ? "Crie a primeira sessão acima." : "O mestre ainda não marcou nenhuma sessão."}
          </p>
        )}
        <ul className="grid gap-3">
          {sessions.map((s) => {
            const plan = plans.get(s.id);
            const scenes = plan ? progress(plan.scenes) : null;
            const prep = plan ? progress(plan.checklist) : null;
            return (
              <li key={s.id} className={card}>
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-display text-lg">
                    {gm ? (
                      <Link
                        href={`/campanhas/${id}/sessoes/${s.id}`}
                        className="hover:text-arcano-300"
                      >
                        #{s.number} · {s.title}
                      </Link>
                    ) : (
                      <>
                        #{s.number} · {s.title}
                      </>
                    )}
                  </h3>
                  <SessionStatusBadge status={s.status} />
                  <span className="text-sm text-pergaminho/60">
                    {formatSessionDate(s.scheduledAt)}
                  </span>
                </div>
                {gm && plan && (
                  <p className="mt-2 text-sm text-pergaminho/60">
                    {scenes!.total} cenas ({scenes!.done} jogadas) ·{" "}
                    {formatMinutes(plannedMinutes(plan.scenes))}
                    {" · "}preparo {prep!.done}/{prep!.total}
                    {s.recap ? " · resumo publicado" : ""}
                  </p>
                )}
                {s.recap && (
                  <details className="mt-3" open={!gm}>
                    <summary className="cursor-pointer text-sm text-arcano-300">Resumo</summary>
                    <div className="mt-2 text-pergaminho/80">
                      <Markdown source={s.recap} />
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
