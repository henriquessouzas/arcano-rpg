"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { Markdown } from "@/features/library/Markdown";
import { saveNote } from "./actions";
import { allowedVisibilities, VISIBILITIES, type Visibility } from "./model";

export interface NoteDraft {
  readonly title: string;
  readonly body: string;
  readonly campaignId: string | null;
  readonly characterId: string | null;
  readonly visibility: Visibility;
  readonly pinned: boolean;
  readonly shareWith: readonly string[];
}

export interface EditorOptions {
  readonly campaigns: readonly { id: string; name: string }[];
  readonly characters: readonly { id: string; name: string; campaignId: string | null }[];
  /** Outros membros de cada mesa, para "pessoas escolhidas". */
  readonly members: Readonly<Record<string, readonly { userId: string; name: string }[]>>;
}

/** Editor de anotação: onde ela mora, quem lê e o texto em Markdown com prévia. */
export function NoteEditor({
  noteId,
  initial,
  options,
}: {
  noteId: string | null;
  initial: NoteDraft;
  options: EditorOptions;
}) {
  const [state, action] = useActionState(saveNote.bind(null, noteId), idle);
  const [campaignId, setCampaignId] = useState(initial.campaignId ?? "");
  const [characterId, setCharacterId] = useState(initial.characterId ?? "");
  const [visibility, setVisibility] = useState<Visibility>(initial.visibility);
  const [body, setBody] = useState(initial.body);
  const [view, setView] = useState<"escrever" | "ver">("escrever");

  const allowed = allowedVisibilities(campaignId || null);
  const effective = allowed.includes(visibility) ? visibility : "privada";
  // personagem livre serve para qualquer nota; personagem de mesa, só para notas daquela mesa
  const characters = options.characters.filter(
    (c) => !campaignId || c.campaignId === null || c.campaignId === campaignId,
  );
  const members = campaignId ? (options.members[campaignId] ?? []) : [];

  return (
    <form action={action} className="grid gap-5">
      <Field label="Título" name="title" error={state.fields?.title}>
        <input
          name="title"
          required
          maxLength={200}
          defaultValue={initial.title}
          className={inputClass}
          placeholder="Ex.: Pistas da sessão 4"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mesa" name="campaignId" error={state.fields?.campaignId}>
          <select
            name="campaignId"
            value={campaignId}
            onChange={(e) => {
              setCampaignId(e.target.value);
              const still = options.characters.find((c) => c.id === characterId);
              if (still?.campaignId && still.campaignId !== e.target.value) setCharacterId("");
            }}
            className={inputClass}
          >
            <option value="">Nenhuma (anotação pessoal)</option>
            {options.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sobre o personagem" name="characterId" error={state.fields?.characterId}>
          <select
            name="characterId"
            value={characterId}
            onChange={(e) => setCharacterId(e.target.value)}
            className={inputClass}
          >
            <option value="">Nenhum</option>
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset>
        <legend className="text-sm text-pergaminho/70">Quem lê</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {VISIBILITIES.map((v) => {
            const disabled = !allowed.includes(v.key);
            return (
              <label
                key={v.key}
                className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm ${
                  effective === v.key
                    ? "border-arcano-400 bg-arcano-500/10"
                    : "border-pergaminho/10 hover:border-pergaminho/25"
                } ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
              >
                <input
                  type="radio"
                  name="visibility"
                  value={v.key}
                  checked={effective === v.key}
                  disabled={disabled}
                  onChange={() => setVisibility(v.key)}
                  className="mt-1 accent-arcano-400"
                />
                <span>
                  <span className="block font-medium">{v.label}</span>
                  <span className="text-pergaminho/50">{v.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
        {!campaignId && (
          <p className="mt-2 text-xs text-pergaminho/40">
            Para compartilhar, escolha uma mesa: fora de mesa a anotação é só sua.
          </p>
        )}
      </fieldset>

      {effective === "especifica" && (
        <fieldset>
          <legend className="text-sm text-pergaminho/70">Compartilhar com</legend>
          {members.length === 0 ? (
            <p className="mt-2 text-sm text-pergaminho/50">Ninguém mais nessa mesa ainda.</p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {members.map((m) => (
                <label
                  key={m.userId}
                  className="flex items-center gap-2 rounded-full border border-pergaminho/15 px-3 py-1 text-sm has-[:checked]:border-arcano-400 has-[:checked]:bg-arcano-500/15"
                >
                  <input
                    type="checkbox"
                    name="shareWith"
                    value={m.userId}
                    defaultChecked={initial.shareWith.includes(m.userId)}
                    className="accent-arcano-400"
                  />
                  {m.name}
                </label>
              ))}
            </div>
          )}
          {state.fields?.shareWith && (
            <p className="mt-1 text-sm text-sangue-400">{state.fields.shareWith}</p>
          )}
        </fieldset>
      )}

      <input type="hidden" name="body" value={body} />
      <div className="flex gap-2" role="tablist" aria-label="Modo do editor">
        {(["escrever", "ver"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            role="tab"
            aria-selected={view === mode}
            onClick={() => setView(mode)}
            className={`press rounded-md border px-4 py-1 text-sm ${
              view === mode
                ? "border-arcano-400 bg-arcano-500/20"
                : "border-pergaminho/15 text-pergaminho/60"
            }`}
          >
            {mode === "escrever" ? "Escrever" : "Ver como fica"}
          </button>
        ))}
      </div>
      {view === "escrever" ? (
        <label className="block">
          <span className="sr-only">Texto da anotação em Markdown</span>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            spellCheck
            className={`${inputClass} mt-0 min-h-[45vh] resize-y text-sm leading-relaxed`}
            placeholder={
              "O que aconteceu, o que descobri, o que quero fazer.\n\n## Pistas\n- …\n\n## Perguntas\n- …"
            }
          />
          <span className="mt-1 block text-xs text-pergaminho/40">
            Aceita Markdown: ## seção, **negrito**, - lista, | tabela |
          </span>
        </label>
      ) : (
        <div className="min-h-[45vh] rounded-xl border border-pergaminho/10 bg-breu-900/60 px-5 pb-6">
          {body.trim() ? (
            <Markdown source={body} />
          ) : (
            <p className="pt-4 text-pergaminho/40">Nada escrito ainda.</p>
          )}
        </div>
      )}
      {state.fields?.body && <p className="text-sm text-sangue-400">{state.fields.body}</p>}

      <label className="flex items-center gap-2 text-sm text-pergaminho/70">
        <input
          type="checkbox"
          name="pinned"
          defaultChecked={initial.pinned}
          className="accent-arcano-400"
        />
        Fixar no topo da minha área
      </label>

      <FormMessage state={state} />
      <SubmitButton pendingText="Salvando…">Salvar anotação</SubmitButton>
    </form>
  );
}
