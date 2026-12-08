import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCampaign, getCreationRulesJson } from "@/features/campaigns/queries";
import { isGameMaster } from "@/features/campaigns/schema";
import { parseCreationRules } from "@/features/characters/creation-rules";
import { CreationRulesForm } from "@/features/characters/CreationRulesForm";
import { getCampaignRuleset } from "@/features/rulesets/queries";
import { RulesEditor } from "@/features/rulesets/RulesEditor";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Regras da mesa" };

type Props = { params: Promise<{ id: string }> };

export default async function RegrasPage({ params }: Props) {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/campanhas/${id}/regras`);
  const campaign = await getCampaign(supabase, id, session.userId);
  if (!campaign) notFound();

  const gm = isGameMaster(campaign.role);
  const [{ ruleset, problems }, creationJson] = await Promise.all([
    getCampaignRuleset(supabase, id),
    gm ? getCreationRulesJson(supabase, id) : Promise.resolve({}),
  ]);

  return (
    <div className="grid gap-6 py-12">
      <header>
        <Link href={`/campanhas/${id}`} className="text-sm text-white/50 hover:text-white">
          ← {campaign.name}
        </Link>
        <h1 className="mt-3 font-display text-3xl">Regras da mesa</h1>
        <p className="mt-2 max-w-2xl text-white/70">
          {gm
            ? "Esta mesa tem a própria cópia das regras. Mude ranks, estatísticas, energias, perícias e fórmulas: as outras mesas não são afetadas."
            : `Regras usadas nesta mesa: ${ruleset.name}.`}
        </p>
        {problems.length > 0 && (
          <p className="mt-3 text-sm text-ouro-400">
            As regras salvas estavam inválidas e a mesa está usando o Arcano padrão até serem
            corrigidas.
          </p>
        )}
      </header>

      {gm && (
        <section className="rounded-2xl border border-white/10 bg-breu-900/70 p-5">
          <h2 className="font-display text-xl">Criação de personagem nesta mesa</h2>
          <div className="mt-4">
            <CreationRulesForm
              campaignId={id}
              ruleset={ruleset}
              rules={parseCreationRules(creationJson)}
            />
          </div>
        </section>
      )}

      {gm ? (
        <RulesEditor campaignId={id} initial={ruleset} />
      ) : (
        <section className="overflow-x-auto rounded-2xl border border-white/10 bg-breu-900/70 p-5">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-white/50">
              <tr>
                <th className="py-1">Rank</th>
                <th>Pontos ao subir</th>
                <th>PV</th>
                <th>Energia</th>
                <th>Relíquias</th>
                <th>Espíritos</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {ruleset.ranks.map((r, i) => (
                <tr key={r.key} className="border-t border-white/5">
                  <td className="py-1">{r.name}</td>
                  <td>
                    {i === 0 ? `${ruleset.creation.points} na criação` : `+${r.attributePoints}`}
                  </td>
                  <td>+{r.pvBonus}</td>
                  <td>+{r.energyBonus}</td>
                  <td>{r.relics ?? "—"}</td>
                  <td>{r.spirits ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
