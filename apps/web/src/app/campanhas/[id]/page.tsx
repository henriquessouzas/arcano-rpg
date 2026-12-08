import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { leaveCampaign } from "@/features/campaigns/actions";
import { MemberControls } from "@/features/campaigns/MemberControls";
import { MemberList } from "@/features/campaigns/MemberList";
import { InvitePanel } from "@/features/campaigns/InvitePanel";
import { getCampaign, listInvites, listMembers } from "@/features/campaigns/queries";
import { RoleBadge } from "@/features/campaigns/RoleBadge";
import { isGameMaster } from "@/features/campaigns/schema";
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
  const [members, invites] = await Promise.all([
    listMembers(supabase, id),
    gm ? listInvites(supabase, id) : Promise.resolve([]),
  ]);

  return (
    <div className="grid gap-8 py-12">
      <header>
        <Link href="/campanhas" className="text-sm text-white/50 hover:text-white">
          ← Minhas campanhas
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl">{campaign.name}</h1>
          <RoleBadge role={campaign.role} />
        </div>
        {campaign.description && (
          <p className="mt-3 max-w-2xl whitespace-pre-line text-white/70">{campaign.description}</p>
        )}
        <nav className="mt-4 flex gap-4 text-sm">
          <Link href={`/campanhas/${id}/regras`} className="text-arcano-300 hover:text-white">
            {gm ? "Editar regras da mesa" : "Regras da mesa"}
          </Link>
        </nav>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section className="rounded-2xl border border-white/10 bg-breu-900/70 p-6">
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

        <aside className="grid h-fit gap-4">
          {gm ? (
            <InvitePanel campaignId={id} invites={invites} now={Date.now()} />
          ) : (
            <section className="rounded-2xl border border-white/10 bg-breu-900/70 p-5 text-sm">
              <h2 className="font-display text-lg text-arcano-300">Sua parte</h2>
              <p className="mt-2 text-white/60">
                Em breve você cria e envia sua ficha para o mestre por aqui.
              </p>
            </section>
          )}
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
