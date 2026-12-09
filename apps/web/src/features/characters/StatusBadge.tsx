import { STATUS_LABEL, type CharacterStatus } from "./schema";

const TONE: Readonly<Record<CharacterStatus, string>> = {
  rascunho: "border-pergaminho/15 bg-pergaminho/5 text-pergaminho/70",
  pendente: "border-arcano-400/40 bg-arcano-500/10 text-arcano-300",
  ajustes: "border-ouro-400/40 bg-ouro-400/10 text-ouro-400",
  aprovado: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  arquivado: "border-pergaminho/10 bg-transparent text-pergaminho/40",
};

export function StatusBadge({ status, livre }: { status: CharacterStatus; livre?: boolean }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 text-xs ${TONE[status]}`}>
      {livre && status === "rascunho" ? "Livre" : STATUS_LABEL[status]}
    </span>
  );
}
