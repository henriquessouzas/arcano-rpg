import Link from "next/link";
import type { Character } from "../characters/queries";
import { pathStep } from "./path";

const STEPS = [
  { title: "Criar a ficha", text: "Monte o personagem com as regras desta mesa." },
  { title: "Enviar ao mestre", text: "Na página da ficha, toque em “Enviar ao mestre”." },
  {
    title: "Aprovação",
    text: "O mestre aprova a ficha inteira, técnicas incluídas, ou pede ajustes com uma nota.",
  },
  { title: "Jogar", text: "Ficha aprovada: ela aparece para o grupo e na sala da mesa." },
] as const;

/** Passo a passo do jogador na mesa, com o passo atual destacado. */
export function PlayerPath({
  campaignId,
  mine,
}: {
  campaignId: string;
  mine: readonly Character[];
}) {
  const { step, hint } = pathStep(mine);
  const target = mine.find((c) => c.status === "ajustes" || c.status === "rascunho");
  return (
    <section className="card rounded-xl p-6">
      <h2 className="font-display text-xl">Seu caminho nesta mesa</h2>
      <ol className="mt-5 grid gap-4 sm:grid-cols-4">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            aria-current={i === step ? "step" : undefined}
            className={`border-t-2 pt-3 ${
              i < step
                ? "border-emerald-400/60"
                : i === step
                  ? "border-arcano-400"
                  : "border-pergaminho/10"
            }`}
          >
            <span className={`text-xs ${i === step ? "text-arcano-300" : "text-pergaminho/40"}`}>
              {i < step ? "Feito" : `Passo ${i + 1}`}
            </span>
            <p className="font-display text-base">{s.title}</p>
            <p className="mt-1 text-xs text-pergaminho/55">{s.text}</p>
          </li>
        ))}
      </ol>
      <p className="mt-5 flex flex-wrap items-center gap-3 text-sm text-pergaminho/75">
        {hint}
        {step === 0 && (
          <Link
            href={`/campanhas/${campaignId}/personagens/novo`}
            className="press rounded-md bg-arcano-500 px-4 py-1.5 font-medium text-breu-950 hover:bg-arcano-400"
          >
            Criar personagem
          </Link>
        )}
        {step === 1 && target && (
          <Link href={`/personagens/${target.id}`} className="text-arcano-300 underline">
            Abrir {target.name}
          </Link>
        )}
      </p>
    </section>
  );
}
