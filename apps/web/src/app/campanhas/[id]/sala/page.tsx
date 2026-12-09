import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCampaign, listMembers } from "@/features/campaigns/queries";
import { isGameMaster } from "@/features/campaigns/schema";
import { listMyCharacters } from "@/features/characters/queries";
import { LobbyRoom } from "@/features/lobby/LobbyRoom";
import { lookFromAppearance } from "@/features/lobby/model";
import { getLobbyState, listNotes, listRolls } from "@/features/lobby/queries";
import { formatSessionDate, upcomingSession } from "@/features/sessions/model";
import { listSessions } from "@/features/sessions/queries";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}/sala`);
  const campaign = await getCampaign(supabase, id, session.userId);
  return { title: campaign ? `Sala · ${campaign.name}` : "Sala da mesa" };
}

/** "em 3 dias", "em 5 horas", "agora". */
function countdown(iso: string, now: number): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "agora";
  const h = Math.round(ms / 3_600_000);
  if (h < 1) return "em menos de uma hora";
  if (h < 48) return `em ${h} ${h === 1 ? "hora" : "horas"}`;
  const d = Math.round(h / 24);
  return `em ${d} dias`;
}

export default async function SalaPage({ params }: Props) {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}/sala`);
  const campaign = await getCampaign(supabase, id, session.userId);
  if (!campaign) notFound();
  const gm = isGameMaster(campaign.role);

  const [state, notes, rolls, members, characters, sessions] = await Promise.all([
    getLobbyState(supabase, id),
    listNotes(supabase, id),
    listRolls(supabase, id),
    listMembers(supabase, id),
    listMyCharacters(supabase, session.userId),
    listSessions(supabase, id),
  ]);

  const names = Object.fromEntries(members.map((m) => [m.userId, m.displayName ?? "Sem nome"]));
  // todos os seus personagens servem de avatar; os desta mesa vêm primeiro
  const avatars = characters
    .filter((c) => c.status !== "arquivado")
    .sort((a, b) => Number(b.campaignId === id) - Number(a.campaignId === id))
    .map((c) => ({ id: c.id, name: c.name, look: lookFromAppearance(c.appearance) }));

  const now = Date.now();
  const next = upcomingSession(sessions, now);
  const last = sessions.find((s) => s.status === "jogada" && s.recap);

  return (
    <div className="grid gap-6 py-10">
      <header>
        <Link
          href={`/campanhas/${id}`}
          className="text-sm text-pergaminho/50 hover:text-pergaminho"
        >
          ← {campaign.name}
        </Link>
        <h1 className="mt-3 font-display text-3xl">Sala da mesa</h1>
        <p className="mt-2 text-pergaminho/70">
          Um canto só do grupo para passar o tempo entre as sessões. Só os membros da mesa entram.
        </p>
      </header>
      <LobbyRoom
        campaignId={id}
        me={{
          userId: session.userId,
          name: names[session.userId] ?? "Você",
          gm,
          canWrite: campaign.role !== "observador",
        }}
        avatars={avatars}
        initialState={state}
        initialNotes={notes}
        initialRolls={rolls}
        names={names}
        aside={
          <section className="card rounded-xl p-4">
            <h2 className="text-sm text-pergaminho/50">Próxima sessão</h2>
            {next ? (
              <>
                <p className="mt-1 font-display text-lg">
                  #{next.number} · {next.title}
                </p>
                <p className="text-sm text-pergaminho/70">
                  {formatSessionDate(next.scheduledAt)}
                  {next.scheduledAt && (
                    <span className="text-amber-200"> · {countdown(next.scheduledAt, now)}</span>
                  )}
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-pergaminho/70">Nenhuma marcada.</p>
            )}
            {last && (
              <p className="mt-3 text-xs text-pergaminho/50">
                Última:{" "}
                <Link
                  href={`/campanhas/${id}/sessoes/${last.id}`}
                  className="text-arcano-300 hover:text-pergaminho"
                >
                  #{last.number} · {last.title}
                </Link>
              </p>
            )}
          </section>
        }
      />
    </div>
  );
}
