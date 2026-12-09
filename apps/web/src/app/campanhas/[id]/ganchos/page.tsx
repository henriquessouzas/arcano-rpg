import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { getCampaign } from "@/features/campaigns/queries";
import { isGameMaster } from "@/features/campaigns/schema";
import { deleteThread } from "@/features/sessions/actions";
import { THREAD_STATUSES } from "@/features/sessions/model";
import { listSessions, listThreads } from "@/features/sessions/queries";
import { ThreadStatusBadge } from "@/features/sessions/SessionStatusBadge";
import { EMPTY_THREAD, ThreadForm } from "@/features/sessions/ThreadForm";
import { ThreadStatusButtons } from "@/features/sessions/ThreadStatusButtons";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Ganchos" };

const card = "card rounded-xl p-6";

export default async function GanchosPage({ params }: Props) {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}/ganchos`);
  const campaign = await getCampaign(supabase, id, session.userId);
  // jogadores não sabem que esta página existe
  if (!campaign || !isGameMaster(campaign.role)) notFound();

  const [threads, sessions, characters] = await Promise.all([
    listThreads(supabase, id),
    listSessions(supabase, id),
    supabase
      .from("characters")
      .select("id, name")
      .eq("campaign_id", id)
      .neq("status", "arquivado")
      .order("name")
      .returns<{ id: string; name: string }[]>()
      .then((r) => r.data ?? []),
  ]);
  const sessionOptions = sessions.map((s) => ({ id: s.id, label: `#${s.number} · ${s.title}` }));
  const characterName = new Map(characters.map((c) => [c.id, c.name]));
  const sessionLabel = new Map(sessionOptions.map((s) => [s.id, s.label]));

  return (
    <div className="grid gap-8 py-12">
      <header>
        <Link
          href={`/campanhas/${id}`}
          className="text-sm text-pergaminho/50 hover:text-pergaminho"
        >
          ← {campaign.name}
        </Link>
        <h1 className="mt-3 font-display text-3xl">Ganchos e fios soltos</h1>
        <p className="mt-2 max-w-2xl text-pergaminho/70">
          O que ficou pendente na história: mistérios, promessas, inimigos que escaparam, o passado
          de cada personagem. Só você e os co-mestres veem esta página.
        </p>
      </header>

      <details className={card} open={threads.length === 0}>
        <summary className="cursor-pointer font-display text-xl">Novo gancho</summary>
        <div className="mt-4">
          <ThreadForm
            campaignId={id}
            threadId={null}
            initial={EMPTY_THREAD}
            characters={characters}
            sessions={sessionOptions}
          />
        </div>
      </details>

      <div className="grid gap-6 lg:grid-cols-3">
        {THREAD_STATUSES.map((col) => {
          const list = threads.filter((t) => t.status === col.key);
          return (
            <section key={col.key} className="grid h-fit gap-3">
              <h2 className="font-display text-xl">
                {col.label} <span className="text-pergaminho/40">({list.length})</span>
              </h2>
              {list.length === 0 && <p className="text-sm text-pergaminho/50">Nada aqui.</p>}
              {list.map((t) => (
                <article
                  key={t.id}
                  className="rounded-xl border border-pergaminho/10 bg-breu-900/70 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium">{t.title}</h3>
                    <ThreadStatusBadge status={t.status} />
                  </div>
                  {t.details && (
                    <p className="mt-2 whitespace-pre-line text-sm text-pergaminho/70">
                      {t.details}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-pergaminho/50">
                    {t.characterId && characterName.has(t.characterId)
                      ? `De ${characterName.get(t.characterId)}`
                      : "Da mesa toda"}
                    {t.sessionId && sessionLabel.has(t.sessionId) && (
                      <>
                        {" · puxar em "}
                        <Link
                          href={`/campanhas/${id}/sessoes/${t.sessionId}`}
                          className="text-arcano-300 hover:text-pergaminho"
                        >
                          {sessionLabel.get(t.sessionId)}
                        </Link>
                      </>
                    )}
                  </p>
                  <div className="mt-3">
                    <ThreadStatusButtons campaignId={id} threadId={t.id} status={t.status} />
                  </div>
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs text-arcano-300">Editar</summary>
                    <div className="mt-3 grid gap-3">
                      <ThreadForm
                        campaignId={id}
                        threadId={t.id}
                        initial={t}
                        characters={characters}
                        sessions={sessionOptions}
                      />
                      <form action={deleteThread.bind(null, id, t.id)}>
                        <ConfirmButton confirmText="Apagar de vez? Clique de novo">
                          Apagar gancho
                        </ConfirmButton>
                      </form>
                    </div>
                  </details>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
