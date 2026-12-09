import Link from "next/link";
import { deleteTemplate } from "./actions";
import type { CharacterTemplate } from "./model";

/** Escolha de modelo antes do assistente: começar em branco ou a partir de uma ficha pronta. */
export function TemplatePicker({
  basePath,
  templates,
  selected,
  gm = false,
}: {
  basePath: string;
  templates: readonly CharacterTemplate[];
  selected: string | null;
  /** Mestre e co-mestre podem tirar modelos da mesa. */
  gm?: boolean;
}) {
  if (templates.length === 0) {
    return gm ? (
      <p className="mb-8 text-sm text-pergaminho/60">
        Dica: na página de uma ficha da mesa, “Salvar como modelo da mesa” deixa a ficha como ponto
        de partida para os jogadores.
      </p>
    ) : null;
  }
  const card = (active: boolean) =>
    `block rounded-lg border p-4 transition-colors ${
      active
        ? "border-arcano-400 bg-arcano-500/10"
        : "border-pergaminho/10 hover:border-pergaminho/30"
    }`;
  return (
    <section aria-labelledby="modelos" className="mb-8">
      <h2 id="modelos" className="font-display text-xl">
        Começar de um modelo
      </h2>
      <p className="mt-1 text-sm text-pergaminho/60">
        O mestre deixou fichas prontas nesta mesa. Escolha uma para começar com tudo preenchido e
        ajuste o que quiser; o modelo não muda.
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li>
          <Link
            href={basePath}
            className={card(selected === null)}
            aria-current={selected === null}
          >
            <span className="font-medium">Em branco</span>
            <span className="mt-1 block text-sm text-pergaminho/60">Criar do zero.</span>
          </Link>
        </li>
        {templates.map((t) => (
          <li key={t.id}>
            <Link
              href={`${basePath}?modelo=${t.id}`}
              className={card(selected === t.id)}
              aria-current={selected === t.id}
            >
              <span className="font-medium">{t.name}</span>
              {t.summary ? (
                <span className="mt-1 block text-sm text-pergaminho/60">{t.summary}</span>
              ) : null}
            </Link>
            {gm && (
              <form action={deleteTemplate.bind(null, t.id, t.campaignId)} className="mt-1">
                <button type="submit" className="text-xs text-pergaminho/50 hover:text-sangue-400">
                  Remover modelo
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
