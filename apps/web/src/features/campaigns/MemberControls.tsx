"use client";

import { ConfirmButton } from "@/components/ConfirmButton";
import { changeMemberRole, removeMember } from "./actions";
import type { Member } from "./queries";
import { ASSIGNABLE_ROLES, ROLE_LABEL } from "./schema";

/** Controles do mestre numa linha da lista de membros. O dono da campanha não tem controles. */
export function MemberControls({ campaignId, member }: { campaignId: string; member: Member }) {
  if (member.role === "mestre") return null;

  return (
    <span className="flex items-center gap-2">
      <form action={changeMemberRole.bind(null, campaignId, member.userId)}>
        <label className="sr-only" htmlFor={`papel-${member.userId}`}>
          Papel de {member.displayName ?? "membro"}
        </label>
        <select
          id={`papel-${member.userId}`}
          name="role"
          defaultValue={member.role}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="rounded-lg border border-pergaminho/15 bg-breu-950 px-2 py-1 text-xs"
        >
          {ASSIGNABLE_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
      </form>
      <form action={removeMember.bind(null, campaignId, member.userId)}>
        <ConfirmButton confirmText="Confirmar remoção">Remover</ConfirmButton>
      </form>
    </span>
  );
}
