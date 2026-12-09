import { setThreadStatus } from "./actions";
import { THREAD_STATUSES, type ThreadStatus } from "./model";

/** Atalhos para mudar a situação de um gancho sem abrir o formulário. */
export function ThreadStatusButtons({
  campaignId,
  threadId,
  status,
}: {
  campaignId: string;
  threadId: string;
  status: ThreadStatus;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {THREAD_STATUSES.filter((s) => s.key !== status).map((s) => (
        <form key={s.key} action={setThreadStatus.bind(null, campaignId, threadId, s.key)}>
          <button
            type="submit"
            className="press rounded-md border border-pergaminho/10 px-2 py-0.5 text-xs text-pergaminho/60 hover:border-pergaminho/30 hover:text-pergaminho"
          >
            → {s.label}
          </button>
        </form>
      ))}
    </div>
  );
}
