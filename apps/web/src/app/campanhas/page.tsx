import type { Metadata } from "next";
import Link from "next/link";
import { buttonPrimary } from "@/components/styles";
import { listMyCampaigns } from "@/features/campaigns/queries";
import { RoleBadge } from "@/features/campaigns/RoleBadge";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Minhas campanhas" };

export default async function CampanhasPage() {
  const { session, supabase } = await requireSession("/campanhas");
  const campaigns = await listMyCampaigns(supabase, session.userId);

  return (
    <section className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">Minhas campanhas</h1>
          <p className="mt-2 text-white/70">As mesas que você mestra ou joga.</p>
        </div>
        <Link href="/campanhas/nova" className={buttonPrimary}>
          Nova campanha
        </Link>
      </header>

      {campaigns.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-dashed border-white/15 p-8 text-center text-white/60">
          Você ainda não está em nenhuma campanha. Crie uma ou peça um convite ao seu mestre.
        </p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {campaigns.map((c) => (
            <li key={c.id}>
              <Link
                href={`/campanhas/${c.id}`}
                className="lift block h-full rounded-2xl border border-white/10 bg-breu-900/70 p-5 hover:border-white/25"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-xl text-arcano-300">{c.name}</h2>
                  <RoleBadge role={c.role} />
                </div>
                {c.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-white/60">{c.description}</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
