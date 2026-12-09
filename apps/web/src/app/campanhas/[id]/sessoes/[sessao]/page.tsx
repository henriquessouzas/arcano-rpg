import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { getCampaign } from "@/features/campaigns/queries";
import { isGameMaster } from "@/features/campaigns/schema";
import { Markdown } from "@/features/library/Markdown";
import { deleteSession, updateSession } from "@/features/sessions/actions";
import { formatSessionDate } from "@/features/sessions/model";
import { PlanEditor } from "@/features/sessions/PlanEditor";
import { getPlan, getSession, listThreads } from "@/features/sessions/queries";
import { RecapControls } from "@/features/sessions/RecapControls";
import { SessionForm } from "@/features/sessions/SessionForm";
import { SessionStatusBadge, ThreadStatusBadge } from "@/features/sessions/SessionStatusBadge";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ id: string; sessao: string }> };

export const metadata: Metadata = { title: "Sessão" };

const card = "card rounded-xl p-6";

export default async function SessaoPage({ params }: Props) {
  const { id, sessao } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}/sessoes/${sessao}`);
  const campaign = await getCampaign(supabase, id, session.userId);
  if (!campaign) notFound();
  const s = await getSession(supabase, id, sessao);
  if (!s) notFound();
  const gm = isGameMaster(campaign.role);

  const header = (
    <header>
      <Link
        href={`/campanhas/${id}/sessoes`}
        className="text-sm text-pergaminho/50 hover:text-pergaminho"
      >
        ← Sessões de {campaign.name}
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">
          #{s.number} · {s.title}
        </h1>
        <SessionStatusBadge status={s.status} />
      </div>
      <p className="mt-1 text-pergaminho/70">{formatSessionDate(s.scheduledAt)}</p>
    </header>
  );

  if (!gm) {
    return (
      <div className="grid gap-8 py-12">
        {header}
        <section className={card}>
          <h2 className="font-display text-xl">Resumo</h2>
          <div className="mt-3 text-pergaminho/80">
            {s.recap ? (
              <Markdown source={s.recap} />
            ) : (
              <p className="text-pergaminho/60">Ainda sem resumo.</p>
            )}
          </div>
        </section>
      </div>
    );
  }

  const [plan, threads] = await Promise.all([getPlan(supabase, sessao), listThreads(supabase, id)]);
  const linked = threads.filter((t) => t.sessionId === sessao);

  return (
    <div className="grid gap-8 py-12">
      {header}

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className={card}>
          <PlanEditor campaignId={id} sessionId={sessao} initial={plan} />
        </div>

        <aside className="grid h-fit gap-4">
          <section className={card}>
            <h2 className="font-display text-lg">Dados da sessão</h2>
            <div className="mt-4">
              <SessionForm
                // recria o formulário quando a sessão muda por fora (ex.: publicar o resumo)
                key={`${s.number}|${s.title}|${s.scheduledAt}|${s.status}`}
                action={updateSession.bind(null, id, sessao)}
                initial={s}
                submitLabel="Salvar"
              />
            </div>
          </section>

          <section className={card}>
            <h2 className="font-display text-lg">Resumo publicado</h2>
            <p className="mt-1 text-sm text-pergaminho/50">
              Publica o rascunho salvo no plano. Se a sessão estava planejada, ela passa a jogada.
            </p>
            <div className="mt-3">
              <RecapControls campaignId={id} sessionId={sessao} published={Boolean(s.recap)} />
            </div>
          </section>

          <section className={card}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-lg">Ganchos desta sessão</h2>
              <Link
                href={`/campanhas/${id}/ganchos`}
                className="text-sm text-arcano-300 hover:text-pergaminho"
              >
                Todos
              </Link>
            </div>
            {linked.length === 0 ? (
              <p className="mt-2 text-sm text-pergaminho/60">
                Nenhum. Em Ganchos, escolha esta sessão em &quot;Puxar na sessão&quot;.
              </p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {linked.map((t) => (
                  <li key={t.id} className="text-sm">
                    <ThreadStatusBadge status={t.status} />{" "}
                    <span className="text-pergaminho/80">{t.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <form action={deleteSession.bind(null, id, sessao)} className="justify-self-start">
            <ConfirmButton confirmText="Apagar de vez? Clique de novo">Apagar sessão</ConfirmButton>
          </form>
        </aside>
      </div>
    </div>
  );
}
