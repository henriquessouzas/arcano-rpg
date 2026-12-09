import type { Metadata } from "next";
import { ForgePlayground } from "@/features/techniques/ForgePlayground";
import { arcanoRuleset } from "@/lib/ruleset";

export const metadata: Metadata = { title: "Forja de técnicas" };

export default function TecnicasPage() {
  return (
    <>
      <header className="py-10">
        <h1 className="font-display text-3xl sm:text-4xl">Forja de técnicas</h1>
        <p className="mt-2 max-w-2xl text-pergaminho/70">
          Experimente montar uma técnica: veja como cada escolha mexe no orçamento do rank e como
          ela fica em cena. Para guardar, crie a técnica na ficha do personagem.
        </p>
      </header>
      <ForgePlayground ruleset={arcanoRuleset} />
    </>
  );
}
