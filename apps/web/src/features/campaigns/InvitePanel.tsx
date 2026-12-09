"use client";

import { useActionState } from "react";
import { Field, FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { createInvite, revokeInvite } from "./actions";
import { CopyLink } from "./CopyLink";
import type { Invite } from "./queries";
import { ASSIGNABLE_ROLES, ROLE_LABEL } from "./schema";

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });

function inviteStatus(invite: Invite, now: number): string | null {
  if (new Date(invite.expiresAt).getTime() < now) return "expirado";
  if (invite.maxUses !== null && invite.uses >= invite.maxUses) return "esgotado";
  return null;
}

export function InvitePanel({
  campaignId,
  invites,
  now,
}: {
  campaignId: string;
  invites: readonly Invite[];
  /** Momento da renderização no servidor, para o status não mudar na hidratação. */
  now: number;
}) {
  const [state, action] = useActionState(createInvite.bind(null, campaignId), idle);

  return (
    <section className="rounded-xl border border-ouro-400/30 bg-breu-900/70 p-5 text-sm">
      <h2 className="font-display text-lg text-ouro-400">Convidar jogadores</h2>
      <p className="mt-1 text-pergaminho/60">
        Gere um link e mande para quem vai jogar (WhatsApp, Discord…). Quem abrir o link entra na
        mesa com o papel escolhido. Também dá para colar o link em “Entrar numa mesa”.
      </p>

      <form action={action} className="mt-4 grid gap-3">
        <div className="grid grid-cols-3 gap-2">
          <Field label="Papel" name="role">
            <select name="role" defaultValue="jogador" className={inputClass}>
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Dias" name="days" error={state.fields?.days}>
            <input
              name="days"
              type="number"
              min={1}
              max={30}
              defaultValue={7}
              className={inputClass}
            />
          </Field>
          <Field label="Usos" name="maxUses" error={state.fields?.maxUses}>
            <input
              name="maxUses"
              type="number"
              min={1}
              max={100}
              placeholder="∞"
              className={inputClass}
            />
          </Field>
        </div>
        <SubmitButton pendingText="Gerando…">Gerar convite</SubmitButton>
        <FormMessage state={state} />
      </form>

      {invites.length > 0 && (
        <ul className="mt-5 grid gap-2">
          {invites.map((invite) => {
            const status = inviteStatus(invite, now);
            return (
              <li
                key={invite.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-pergaminho/10 px-3 py-2"
              >
                <span className={status ? "text-pergaminho/40" : undefined}>
                  {ROLE_LABEL[invite.role]} · {invite.uses}
                  {invite.maxUses !== null ? `/${invite.maxUses}` : ""} usos ·{" "}
                  {status ?? `até ${dateFormat.format(new Date(invite.expiresAt))}`}
                </span>
                <span className="flex gap-2">
                  {!status && <CopyLink path={`/convite/${invite.code}`} />}
                  <form action={revokeInvite.bind(null, campaignId, invite.id)}>
                    <button
                      type="submit"
                      className="press rounded-full px-3 py-1 text-xs text-sangue-400 hover:bg-sangue-400/10"
                    >
                      Revogar
                    </button>
                  </form>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
