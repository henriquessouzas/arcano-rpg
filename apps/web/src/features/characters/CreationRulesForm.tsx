"use client";

import type { Ruleset } from "@arcano/rules";
import { useActionState, useState } from "react";
import { Field, FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { saveCreationRules } from "../campaigns/actions";
import type { CreationRules } from "./creation-rules";

const box = "rounded-lg border border-pergaminho/10 px-3 py-2";

export function CreationRulesForm({
  campaignId,
  ruleset,
  rules,
}: {
  campaignId: string;
  ruleset: Ruleset;
  rules: CreationRules;
}) {
  const [state, action] = useActionState(saveCreationRules.bind(null, campaignId), idle);
  const [mode, setMode] = useState(rules.mode);
  const firstRank = ruleset.ranks[0]?.key;
  const startingRanks = rules.startingRanks.length > 0 ? rules.startingRanks : [firstRank];

  return (
    <form action={action} className="grid gap-5">
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm text-pergaminho/70">Liberdade na criação</legend>
        <label className={`${box} flex gap-3`}>
          <input
            type="radio"
            name="mode"
            value="restrito"
            checked={mode === "restrito"}
            onChange={() => setMode("restrito")}
          />
          <span>
            <span className="block font-medium">Com limites</span>
            <span className="text-sm text-pergaminho/60">
              Você escolhe ranks e energias permitidos.
            </span>
          </span>
        </label>
        <label className={`${box} flex gap-3`}>
          <input
            type="radio"
            name="mode"
            value="livre"
            checked={mode === "livre"}
            onChange={() => setMode("livre")}
          />
          <span>
            <span className="block font-medium">Liberdade total</span>
            <span className="text-sm text-pergaminho/60">
              Qualquer rank e energia. Bom para one-shots.
            </span>
          </span>
        </label>
      </fieldset>

      {mode === "restrito" && (
        <>
          <fieldset>
            <legend className="text-sm text-pergaminho/70">
              Ranks em que os jogadores podem criar
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {ruleset.ranks.map((r) => (
                <label key={r.key} className={`${box} flex items-center gap-2 text-sm`}>
                  <input
                    type="checkbox"
                    name="startingRanks"
                    value={r.key}
                    defaultChecked={startingRanks.includes(r.key)}
                  />
                  {r.name}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm text-pergaminho/70">
              Energias liberadas (nenhuma marcada = todas)
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {ruleset.energies.map((e) => (
                <label key={e.key} className={`${box} flex items-center gap-2 text-sm`}>
                  <input
                    type="checkbox"
                    name="energies"
                    value={e.key}
                    defaultChecked={rules.energies.includes(e.key)}
                  />
                  {e.name}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="customTechniques" defaultChecked={rules.customTechniques} />
        Jogadores podem propor técnicas próprias na criação
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="aboveRankTechniques"
          defaultChecked={rules.aboveRankTechniques}
        />
        Permitir começar com técnica um rank acima (custo dobrado e risco ao conjurar)
      </label>
      <Field label="Técnicas na criação" name="techniqueLimit" error={state.fields?.techniqueLimit}>
        <input
          type="number"
          name="techniqueLimit"
          min={0}
          max={60}
          placeholder="Sem limite"
          defaultValue={rules.techniqueLimit ?? ""}
          className={`${inputClass} max-w-[12rem]`}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <Field
          label="Personagens por jogador"
          name="charactersPerPlayer"
          error={state.fields?.charactersPerPlayer}
        >
          <input
            type="number"
            name="charactersPerPlayer"
            min={1}
            max={20}
            placeholder="Sem limite"
            defaultValue={rules.charactersPerPlayer ?? ""}
            className={inputClass}
          />
        </Field>
        <Field
          label="Orientação para os jogadores (opcional)"
          name="note"
          error={state.fields?.note}
        >
          <textarea
            name="note"
            rows={3}
            maxLength={1000}
            defaultValue={rules.note}
            placeholder="Ex.: todos começam no Vale; nada de Etérea por enquanto."
            className={inputClass}
          />
        </Field>
      </div>

      <div className="flex items-center gap-3">
        <SubmitButton pendingText="Salvando…">Salvar limites</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
