"use client";

import type { Ruleset } from "@arcano/rules";
import Link from "next/link";
import { useActionState } from "react";
import { buttonGhost, FormMessage, idle, SubmitButton, type ActionState } from "@/components/form";
import { toDraft, type WizardDraft, type WizardState } from "../character-wizard/state";
import { Wizard } from "../character-wizard/Wizard";
import { createCharacter, updateCharacter } from "./actions";
import type { CreationRules } from "./creation-rules";

type Target = { kind: "create"; campaignId: string | null } | { kind: "edit"; characterId: string };

/** O assistente ligado ao servidor: cria a ficha no primeiro salvamento e depois atualiza. */
export function CharacterWizard({
  target,
  ruleset,
  limits,
  initial,
  note,
  savedNotice,
}: {
  target: Target;
  ruleset: Ruleset;
  limits: CreationRules;
  initial?: WizardDraft;
  note?: string;
  savedNotice?: boolean;
}) {
  const bound =
    target.kind === "create"
      ? createCharacter.bind(null, target.campaignId)
      : updateCharacter.bind(null, target.characterId);
  const initialState: ActionState = savedNotice
    ? { status: "ok", message: "Personagem criado. Continue de onde parou." }
    : idle;
  const [state, action] = useActionState(bound, initialState);

  const saveForm = (wizard: WizardState, label: string) => (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="data" value={JSON.stringify(toDraft(wizard))} />
      <SubmitButton pendingText="Salvando…">{label}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );

  return (
    <Wizard
      ruleset={ruleset}
      limits={limits}
      initial={initial}
      note={note}
      saveBar={(wizard) => saveForm(wizard, "Salvar rascunho")}
      reviewFooter={(wizard, ready) => (
        <div className="grid gap-3">
          <p className="text-sm text-pergaminho/60">
            {ready
              ? "Tudo certo pelas regras. Salve e envie para o mestre na página da ficha."
              : "Você pode salvar o rascunho agora e terminar depois."}
          </p>
          {saveForm(wizard, "Salvar")}
          {target.kind === "edit" && (
            <Link href={`/personagens/${target.characterId}`} className={`${buttonGhost} w-fit`}>
              Ver ficha
            </Link>
          )}
        </div>
      )}
    />
  );
}
