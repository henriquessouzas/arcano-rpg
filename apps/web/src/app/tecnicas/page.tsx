import type { Metadata } from "next";
import { TechniqueForge } from "@/features/technique-forge/TechniqueForge";
import { arcanoRuleset } from "@/lib/ruleset";

export const metadata: Metadata = { title: "Forja de técnicas" };

export default function TecnicasPage() {
  return (
    <>
      <header className="py-10">
        <h1 className="font-display text-3xl sm:text-4xl">Forja de técnicas</h1>
        <p className="mt-2 max-w-2xl text-white/70">
          Monte uma técnica, veja se o dano cabe no orçamento do rank e como ela fica em cena. A cor
          segue a energia escolhida.
        </p>
      </header>
      <TechniqueForge ruleset={arcanoRuleset} />
    </>
  );
}
