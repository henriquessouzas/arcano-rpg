import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { leaveCampaign } from "@/features/campaigns/actions";
import { MemberControls } from "@/features/campaigns/MemberControls";
import { MemberList } from "@/features/campaigns/MemberList";
import { InvitePanel } from "@/features/campaigns/InvitePanel";
import { PlayerPath } from "@/features/campaigns/PlayerPath";
import { getCampaign, listInvites, listMembers } from "@/features/campaigns/queries";
import { RoleBadge } from "@/features/campaigns/RoleBadge";
import { isGameMaster } from "@/features/campaigns/schema";
import { CampaignCharacters } from "@/features/characters/CampaignCharacters";
import { listCampaignCharacters } from "@/features/characters/queries";
import { getCampaignRuleset } from "@/features/rulesets/queries";
import { formatSessionDate, upcomingSession } from "@/features/sessions/model";
import { listSessions } from "@/features/sessions/queries";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}`);
  const campaign = await getCampaign(supabase, id, session.userId);
  return { title: campaign?.name ?? "Campanha" };
}

export default async function CampanhaPage({ params }: Props) {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}`);
  const campaign = await getCampaign(supabase, id, session.userId);
  // não membro e campanha inexistente dão a mesma resposta: não revela o que existe
  if (!campaign) notFound();

  const gm = isGameMaster(campaign.role);
  const [members, invites, { ruleset }, sessions] = await Promise.all([
    listMembers(supabase, id),
    gm ? listInvites(supabase, id) : Promise.resolve([]),
    getCampaignRuleset(supabase, id),
    listSessions(supabase, id),
  ]);
  const next = upcomingSession(sessions, Date.now());
  const characters = await listCampaignCharacters(supabase, id, ruleset);

  return (
    <div className="grid gap-8 py-12">
      <header>
        <Link href="/campanhas" className="text-sm text-pergaminho/50 hover:text-pergaminho">
          ← Minhas campanhas
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl">{campaign.name}</h1>
          <RoleBadge role={campaign.role} />
        </div>
        {campaign.description && (
          <p className="mt-3 max-w-2xl whitespace-pre-line text-pergaminho/70">
            {campaign.description}
          </p>
        )}
        <nav className="mt-4 flex flex-wrap gap-4 text-sm">
          <Link href={`/campanhas/${id}/sala`} className="text-arcano-300 hover:text-pergaminho">
            Entrar na sala
          </Link>
          <Link href={`/campanhas/${id}/sessoes`} className="text-arcano-300 hover:text-pergaminho">
            {gm ? "Planejar sessões" : "Sessões"}
          </Link>
          {gm && (
            <Link
              href={`/campanhas/${id}/ganchos`}
              className="text-arcano-300 hover:text-pergaminho"
            >
              Ganchos
            </Link>
          )}
          <Link
            href={`/campanhas/${id}/conversa`}
            className="text-arcano-300 hover:text-pergaminho"
          >
            Conversa da mesa
          </Link>
          <Link href={`/anotacoes?mesa=${id}`} className="text-arcano-300 hover:text-pergaminho">
            Anotações da mesa
          </Link>
          <Link href={`/campanhas/${id}/regras`} className="text-arcano-300 hover:text-pergaminho">
            {gm ? "Editar regras da mesa" : "Regras da mesa"}
          </Link>
        </nav>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="grid h-fit gap-8">
          {campaign.role === "jogador" && (
            <PlayerPath
              campaignId={id}
              mine={characters.filter((c) => c.ownerId === session.userId)}
            />
          )}
          <CampaignCharacters
            campaignId={id}
            characters={characters}
            userId={session.userId}
            gm={gm}
            canCreate={campaign.role !== "observador"}
          />
          <section className="card rounded-xl p-6">
            <h2 className="font-display text-xl">Membros ({members.length})</h2>
            <div className="mt-4">
              <MemberList
                members={members}
                currentUserId={session.userId}
                actions={
                  gm
                    ? (m) =>
                        m.userId === session.userId ? null : (
                          <MemberControls campaignId={id} member={m} />
                        )
                    : undefined
                }
              />
            </div>
          </section>
        </div>

        <aside className="grid h-fit gap-4">
          <section className="card rounded-xl p-6">
            <h2 className="text-sm text-pergaminho/50">Próxima sessão</h2>
            {next ? (
              <>
                <p className="mt-1 font-display text-lg">
                  #{next.number} · {next.title}
                </p>
                <p className="text-sm text-pergaminho/70">{formatSessionDate(next.scheduledAt)}</p>
              </>
            ) : (
              <p className="mt-1 text-sm text-pergaminho/70">Nenhuma marcada.</p>
            )}
            <Link
              href={`/campanhas/${id}/sessoes`}
              className="mt-3 inline-block text-sm text-arcano-300 hover:text-pergaminho"
            >
              {gm ? "Planejar" : "Ver sessões e resumos"}
            </Link>
          </section>
          {gm && <InvitePanel campaignId={id} invites={invites} now={Date.now()} />}
          {campaign.role !== "mestre" && (
            <form action={leaveCampaign.bind(null, id)} className="justify-self-start">
              <ConfirmButton confirmText="Confirmar saída">Sair da campanha</ConfirmButton>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
