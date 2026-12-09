import {
  labelOf,
  SESSION_STATUSES,
  THREAD_STATUSES,
  type SessionStatus,
  type ThreadStatus,
} from "./model";

const SESSION_TONE: Record<SessionStatus, string> = {
  planejada: "border-arcano-400/40 text-arcano-300",
  jogada: "border-emerald-400/40 text-emerald-300",
  cancelada: "border-pergaminho/15 text-pergaminho/50",
};

const THREAD_TONE: Record<ThreadStatus, string> = {
  aberto: "border-amber-400/40 text-amber-300",
  em_andamento: "border-arcano-400/40 text-arcano-300",
  resolvido: "border-emerald-400/40 text-emerald-300",
};

const badge = "inline-block rounded-full border px-2 py-0.5 text-xs";

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  return (
    <span className={`${badge} ${SESSION_TONE[status]}`}>{labelOf(SESSION_STATUSES, status)}</span>
  );
}

export function ThreadStatusBadge({ status }: { status: ThreadStatus }) {
  return (
    <span className={`${badge} ${THREAD_TONE[status]}`}>{labelOf(THREAD_STATUSES, status)}</span>
  );
}
