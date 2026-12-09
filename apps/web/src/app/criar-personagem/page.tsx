import type { Metadata } from "next";
import { Wizard } from "@/features/character-wizard/Wizard";
import { arcanoRuleset } from "@/lib/ruleset";

export const metadata: Metadata = { title: "Criar personagem" };

export default function CriarPersonagemPage() {
  return (
    <>
      <header className="py-10">
        <h1 className="font-display text-3xl sm:text-4xl">Criar personagem</h1>
        <p className="mt-2 text-pergaminho/70">
          Demonstração com o <strong>{arcanoRuleset.name}</strong>: as regras da sua mesa entram no
          lugar dele.
        </p>
      </header>
      <Wizard ruleset={arcanoRuleset} />
    </>
  );
}
