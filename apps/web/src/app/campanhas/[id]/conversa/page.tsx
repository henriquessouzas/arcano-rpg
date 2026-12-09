import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCampaign, listMembers } from "@/features/campaigns/queries";
import { isGameMaster } from "@/features/campaigns/schema";
import { ChatRoom } from "@/features/chat/ChatRoom";
import { listMessages } from "@/features/chat/queries";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}/conversa`);
  const campaign = await getCampaign(supabase, id, session.userId);
  return { title: campaign ? `Conversa · ${campaign.name}` : "Conversa" };
}

export default async function ConversaPage({ params }: Props) {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}/conversa`);
  const campaign = await getCampaign(supabase, id, session.userId);
  if (!campaign) notFound();

  const [messages, members] = await Promise.all([
    listMessages(supabase, id),
    listMembers(supabase, id),
  ]);
  const names = Object.fromEntries(members.map((m) => [m.userId, m.displayName ?? "Sem nome"]));

  return (
    <div className="grid gap-6 py-12">
      <header>
        <Link
          href={`/campanhas/${id}`}
          className="text-sm text-pergaminho/50 hover:text-pergaminho"
        >
          ← {campaign.name}
        </Link>
        <h1 className="mt-3 font-display text-3xl">Conversa</h1>
        <p className="mt-2 text-pergaminho/70">
          Só os membros da mesa leem. Para algo só seu ou só para o mestre, use{" "}
          <Link
            href={`/anotacoes/nova?mesa=${id}`}
            className="text-arcano-300 hover:text-pergaminho"
          >
            uma anotação
          </Link>
          .
        </p>
      </header>
      <ChatRoom
        campaignId={id}
        userId={session.userId}
        gm={isGameMaster(campaign.role)}
        canWrite={campaign.role !== "observador"}
        initial={messages}
        names={names}
      />
    </div>
  );
}
