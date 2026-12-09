import type { Metadata } from "next";
import Link from "next/link";
import { CharacterWizard } from "@/features/characters/CharacterWizard";
import { STANDALONE_RULES } from "@/features/characters/creation-rules";
import { arcanoRuleset } from "@/lib/ruleset";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Novo personagem livre" };

export default async function NovoPersonagemLivrePage() {
  await requireSession("/personagens/novo");
  return (
    <div className="py-10">
      <header className="mb-8">
        <Link href="/personagens" className="text-sm text-pergaminho/50 hover:text-pergaminho">
          ← Meus personagens
        </Link>
        <h1 className="mt-3 font-display text-3xl sm:text-4xl">Novo personagem livre</h1>
        <p className="mt-2 max-w-2xl text-pergaminho/70">
          Fora de uma mesa a criação é limitada: só o primeiro rank e sem técnicas próprias. Para
          ter mais opções, crie o personagem dentro de uma mesa, onde o mestre define os limites.
        </p>
      </header>
      <CharacterWizard
        target={{ kind: "create", campaignId: null }}
        ruleset={arcanoRuleset}
        limits={STANDALONE_RULES}
      />
    </div>
  );
}
