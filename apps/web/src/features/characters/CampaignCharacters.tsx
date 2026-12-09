import Link from "next/link";
import { Portrait } from "../appearance/Portrait";
import type { Character } from "./queries";
import { StatusBadge } from "./StatusBadge";

const card = "card rounded-xl p-6";

function Row({ c, showOwner }: { c: Character; showOwner: boolean }) {
  return (
    <li>
      <Link
        href={`/personagens/${c.id}`}
        className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-pergaminho/5"
      >
        <span className="flex min-w-0 items-center gap-3">
          <Portrait appearance={c.appearance} className="size-9 rounded-md" />
          {c.name}
          {showOwner && c.ownerName && (
            <span className="ml-2 text-sm text-pergaminho/50">{c.ownerName}</span>
          )}
        </span>
        <StatusBadge status={c.status} />
      </Link>
    </li>
  );
}

/** Fichas na página da mesa: fila de revisão para o mestre, as próprias e as aprovadas. */
export function CampaignCharacters({
  campaignId,
  characters,
  userId,
  gm,
  canCreate,
}: {
  campaignId: string;
  characters: readonly Character[];
  userId: string;
  gm: boolean;
  canCreate: boolean;
}) {
  const mine = characters.filter((c) => c.ownerId === userId);
  const pending = gm ? characters.filter((c) => c.status === "pendente") : [];
  const others = characters.filter(
    (c) => c.ownerId !== userId && (gm ? c.status !== "pendente" : c.status === "aprovado"),
  );

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl">Personagens</h2>
        {canCreate && (
          <Link
            href={`/campanhas/${campaignId}/personagens/novo`}
            className="press rounded-md bg-arcano-500 text-breu-950 px-4 py-1.5 text-sm font-medium hover:bg-arcano-400"
          >
            Criar personagem
          </Link>
        )}
      </div>

      {gm && (
        <div className="mt-5">
          <h3 className="text-xs uppercase tracking-wider text-arcano-300">
            Para revisar ({pending.length})
          </h3>
          {pending.length === 0 ? (
            <p className="mt-2 text-sm text-pergaminho/50">Nenhuma ficha esperando você.</p>
          ) : (
            <ul className="mt-2 grid gap-1">
              {pending.map((c) => (
                <Row key={c.id} c={c} showOwner />
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-5">
        <h3 className="text-xs uppercase tracking-wider text-pergaminho/40">Seus</h3>
        {mine.length === 0 ? (
          <p className="mt-2 text-sm text-pergaminho/50">
            Você ainda não tem personagem nesta mesa.
          </p>
        ) : (
          <ul className="mt-2 grid gap-1">
            {mine.map((c) => (
              <Row key={c.id} c={c} showOwner={false} />
            ))}
          </ul>
        )}
      </div>

      {others.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs uppercase tracking-wider text-pergaminho/40">
            {gm ? "Dos jogadores" : "Do grupo"}
          </h3>
          <ul className="mt-2 grid gap-1">
            {others.map((c) => (
              <Row key={c.id} c={c} showOwner />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
