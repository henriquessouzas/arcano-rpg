import type { Metadata } from "next";
import Link from "next/link";
import { buttonGhost, buttonPrimary } from "@/components/styles";
import { Portrait } from "@/features/appearance/Portrait";
import { listMembers, listMyCampaigns } from "@/features/campaigns/queries";
import { RoleBadge } from "@/features/campaigns/RoleBadge";
import { lastMessages } from "@/features/chat/queries";
import { listMyCharacters } from "@/features/characters/queries";
import { StatusBadge } from "@/features/characters/StatusBadge";
import { filterNotes } from "@/features/notes/model";
import { NoteCard } from "@/features/notes/NoteCard";
import { listNotes } from "@/features/notes/queries";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Minha área" };

const ago = (iso: string) => {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
};

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-display text-xl">{title}</h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const empty =
  "rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm text-white/60";

export default async function JogadorPage() {
  const { session, supabase } = await requireSession("/jogador");
  const [characters, campaigns, notes] = await Promise.all([
    listMyCharacters(supabase, session.userId),
    listMyCampaigns(supabase, session.userId),
    listNotes(supabase, session.userId),
  ]);
  const [last, memberLists] = await Promise.all([
    lastMessages(
      supabase,
      campaigns.map((c) => c.id),
    ),
    Promise.all(campaigns.map((c) => listMembers(supabase, c.id))),
  ]);
  const names = new Map(memberLists.flat().map((m) => [m.userId, m.displayName ?? "Alguém"]));
  const sorted = filterNotes(notes, {});
  const pinned = sorted.filter((n) => n.pinned && n.mine);
  const recent = sorted.filter((n) => !(n.pinned && n.mine)).slice(0, 6);
  const sharedWithMe = notes.filter((n) => !n.mine).length;

  return (
    <div className="grid gap-12 py-12">
      <header>
        <h1 className="font-display text-3xl">
          Minha área{session.displayName ? `, ${session.displayName}` : ""}
        </h1>
        <p className="mt-2 text-white/70">
          Seus personagens, suas mesas e suas anotações num lugar só.
        </p>
      </header>

      <Section
        title="Personagens"
        action={
          <Link href="/personagens" className="text-sm text-arcano-300 hover:text-white">
            Ver todos
          </Link>
        }
      >
        {characters.length === 0 ? (
          <p className={empty}>
            Nenhum personagem ainda.{" "}
            <Link href="/personagens/novo" className="text-arcano-300 hover:text-white">
              Criar um personagem livre
            </Link>{" "}
            ou entre numa mesa para criar lá.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {characters.slice(0, 6).map((c) => (
              <li key={c.id}>
                <Link
                  href={`/personagens/${c.id}`}
                  className="lift flex items-center gap-3 rounded-2xl border border-white/10 bg-breu-900/70 p-3 hover:border-white/25"
                >
                  <Portrait appearance={c.appearance} name={c.name} className="size-14" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg">{c.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/50">
                      <StatusBadge status={c.status} livre={!c.campaignId} />
                      <span className="truncate">{c.campaignName ?? "Livre"}</span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Mesas"
        action={
          <Link href="/campanhas" className="text-sm text-arcano-300 hover:text-white">
            Ver todas
          </Link>
        }
      >
        {campaigns.length === 0 ? (
          <p className={empty}>
            Você ainda não está em nenhuma mesa. Peça um convite ao mestre ou{" "}
            <Link href="/campanhas/nova" className="text-arcano-300 hover:text-white">
              crie a sua
            </Link>
            .
          </p>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {campaigns.map((c) => {
              const msg = last.get(c.id);
              return (
                <li
                  key={c.id}
                  className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-breu-900/70 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      href={`/campanhas/${c.id}`}
                      className="truncate font-display text-lg hover:text-arcano-300"
                    >
                      {c.name}
                    </Link>
                    <RoleBadge role={c.role} />
                  </div>
                  <p className="line-clamp-2 min-h-10 text-sm text-white/60">
                    {msg ? (
                      <>
                        <span className="text-white/80">
                          {msg.authorId === session.userId
                            ? "Você"
                            : (names.get(msg.authorId) ?? "Alguém")}
                          :
                        </span>{" "}
                        {msg.body} <span className="text-white/30">· {ago(msg.createdAt)}</span>
                      </>
                    ) : (
                      "Ninguém escreveu na conversa ainda."
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/campanhas/${c.id}/conversa`}
                      className={`${buttonGhost} px-4 py-1`}
                    >
                      Conversa
                    </Link>
                    <Link href={`/anotacoes?mesa=${c.id}`} className={`${buttonGhost} px-4 py-1`}>
                      Anotações
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section
        title="Anotações"
        action={
          <div className="flex items-center gap-4">
            <Link href="/anotacoes" className="text-sm text-arcano-300 hover:text-white">
              Ver todas{sharedWithMe > 0 ? ` (${sharedWithMe} compartilhadas com você)` : ""}
            </Link>
            <Link href="/anotacoes/nova" className={`${buttonPrimary} px-4 py-1`}>
              Nova
            </Link>
          </div>
        }
      >
        {notes.length === 0 ? (
          <p className={empty}>
            Guarde aqui pistas, nomes, planos e o que seu personagem sabe. Só você lê, a menos que
            escolha compartilhar com a mesa.
          </p>
        ) : (
          <div className="grid gap-6">
            {pinned.length > 0 && (
              <div>
                <h3 className="text-sm uppercase tracking-wider text-white/40">Fixadas</h3>
                <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {pinned.map((n) => (
                    <li key={n.id}>
                      <NoteCard note={n} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {recent.length > 0 && (
              <div>
                <h3 className="text-sm uppercase tracking-wider text-white/40">Recentes</h3>
                <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {recent.map((n) => (
                    <li key={n.id}>
                      <NoteCard note={n} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Section>
    </div>
  );
}
