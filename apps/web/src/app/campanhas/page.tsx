import type { Metadata } from "next";
import Link from "next/link";
import { buttonGhost, buttonPrimary } from "@/components/styles";
import { listMyCampaigns } from "@/features/campaigns/queries";
import { RoleBadge } from "@/features/campaigns/RoleBadge";
import { isGameMaster } from "@/features/campaigns/schema";
import { getMode } from "@/features/mode/server";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Minhas campanhas" };

export default async function CampanhasPage() {
  const { session, supabase } = await requireSession("/campanhas");
  const [all, mode] = await Promise.all([listMyCampaigns(supabase, session.userId), getMode()]);
  const gmArea = mode === "mestrar";
  // cada área mostra primeiro as mesas do papel dela; as outras ficam num bloco abaixo
  const campaigns = all.filter((c) => isGameMaster(c.role) === gmArea);
  const elsewhere = all.length - campaigns.length;

  return (
    <section className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">
            {gmArea ? "Mesas que você mestra" : "Mesas que você joga"}
          </h1>
          <p className="mt-2 text-pergaminho/70">
            {gmArea
              ? "Crie uma mesa e convide os jogadores mandando o link do convite."
              : "Para entrar numa mesa, use o link de convite que o mestre mandou."}
          </p>
        </div>
        {gmArea ? (
          <Link href="/campanhas/nova" className={buttonPrimary}>
            Nova mesa
          </Link>
        ) : (
          <Link href="/campanhas/entrar" className={buttonPrimary}>
            Entrar numa mesa
          </Link>
        )}
      </header>

      {campaigns.length === 0 ? (
        <p className="mt-10 rounded-xl border border-dashed border-pergaminho/15 p-8 text-center text-pergaminho/60">
          {gmArea
            ? "Você ainda não mestra nenhuma mesa. Crie a primeira."
            : "Você ainda não joga em nenhuma mesa. Peça o link de convite ao seu mestre e cole em “Entrar numa mesa”."}
        </p>
      ) : (
        <ul className="stagger mt-8 grid gap-4 sm:grid-cols-2">
          {campaigns.map((c) => (
            <li key={c.id}>
              <Link
                href={`/campanhas/${c.id}`}
                className="lift block h-full card rounded-xl p-5 hover:border-pergaminho/25"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-xl text-arcano-300">{c.name}</h2>
                  <RoleBadge role={c.role} />
                </div>
                {c.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-pergaminho/60">{c.description}</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {elsewhere > 0 && (
        <p className="mt-8 text-sm text-pergaminho/55">
          Você também {gmArea ? "joga" : "mestra"} em {elsewhere} mesa{elsewhere > 1 ? "s" : ""}.{" "}
          <span className="text-pergaminho/40">
            Troque para {gmArea ? "Jogar" : "Mestrar"} no topo da página para vê-las.
          </span>
        </p>
      )}
      {!gmArea && campaigns.length > 0 && (
        <Link href="/campanhas/entrar" className={`${buttonGhost} mt-6 inline-block`}>
          Entrar em outra mesa
        </Link>
      )}
    </section>
  );
}
