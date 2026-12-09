import type { ReactNode } from "react";
import type { Member } from "./queries";
import { RoleBadge } from "./RoleBadge";

/** Lista de membros; `actions` desenha os controles de cada linha (só para o mestre). */
export function MemberList({
  members,
  currentUserId,
  actions,
}: {
  members: readonly Member[];
  currentUserId: string;
  actions?: (member: Member) => ReactNode;
}) {
  return (
    <ul className="divide-y divide-pergaminho/10">
      {members.map((m) => (
        <li key={m.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <span className="flex items-center gap-3">
            <span>{m.displayName ?? "Sem nome"}</span>
            {m.userId === currentUserId && (
              <span className="text-xs text-pergaminho/40">(você)</span>
            )}
            <RoleBadge role={m.role} />
          </span>
          {actions?.(m)}
        </li>
      ))}
    </ul>
  );
}
