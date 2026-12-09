"use client";

import { withTechniqueDefaults, type Technique } from "@arcano/rules";
import { useState } from "react";
import { buttonGhost, buttonPrimary } from "@/components/form";
import type { CreationRules } from "@/features/characters/creation-rules";
import { newTechnique, techniqueFormatError } from "@/features/techniques/factory";
import { TechniqueCard } from "@/features/techniques/TechniqueCard";
import { TechniqueEditor } from "@/features/techniques/TechniqueEditor";
import type { StepProps } from "./steps";

/**
 * Lista de técnicas do personagem com um editor de cada vez. Nada vai para a ficha
 * até o jogador guardar; cancelar descarta o rascunho.
 */
export function TechniquesStep({
  ruleset,
  state,
  dispatch,
  limits,
}: StepProps & { limits?: CreationRules }) {
  const techniques = (state.choices.techniques ?? []).map((t) => withTechniqueDefaults(t));
  const owner = { rank: state.choices.rank, affinities: state.choices.affinities ?? [] };
  const [draft, setDraft] = useState<Technique | null>(null);
  const [error, setError] = useState<string | null>(null);
  const limit = limits?.techniqueLimit ?? null;
  const full = limit !== null && techniques.length >= limit;

  const save = () => {
    if (!draft) return;
    const problem = draft.name.trim() ? techniqueFormatError(draft) : "Dê um nome à técnica";
    if (problem) {
      setError(problem);
      return;
    }
    dispatch({ type: "save-technique", technique: { ...draft, name: draft.name.trim() } });
    setDraft(null);
    setError(null);
  };

  if (draft) {
    return (
      <div className="grid gap-4">
        <TechniqueEditor ruleset={ruleset} value={draft} onChange={setDraft} owner={owner} />
        {error && (
          <p role="alert" className="text-sm text-sangue-400">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonPrimary} onClick={save}>
            Guardar técnica
          </button>
          <button
            type="button"
            className={buttonGhost}
            onClick={() => {
              setDraft(null);
              setError(null);
            }}
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-pergaminho/70">
        Técnicas que o personagem domina, está aprendendo ou estuda como teoria.
        {limit !== null && ` Nesta criação: até ${limit}.`}
        {limits && !limits.customTechniques && " Esta mesa não aceita técnicas próprias."}
        {limits && !limits.aboveRankTechniques && " Acima do rank, só como Teoria."}
      </p>
      {techniques.length === 0 && (
        <p className="rounded-xl border border-dashed border-pergaminho/15 p-4 text-sm text-pergaminho/50">
          Nenhuma técnica ainda.
        </p>
      )}
      <div className="grid gap-3">
        {techniques.map((t) => (
          <TechniqueCard
            key={t.id}
            ruleset={ruleset}
            technique={t}
            owner={owner}
            showBudget
            actions={
              <>
                <button
                  type="button"
                  className="press rounded-md border border-pergaminho/15 px-3 py-1 text-xs hover:border-arcano-400"
                  onClick={() => setDraft(t)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="press rounded-md border border-pergaminho/15 px-3 py-1 text-xs text-sangue-400 hover:border-sangue-400"
                  onClick={() => dispatch({ type: "remove-technique", id: t.id })}
                >
                  Remover
                </button>
              </>
            }
          />
        ))}
      </div>
      <div>
        <button
          type="button"
          className={buttonPrimary}
          disabled={full}
          onClick={() =>
            setDraft({
              ...newTechnique(ruleset, owner),
              custom: limits?.customTechniques ?? true,
            })
          }
        >
          Nova técnica
        </button>
        {full && (
          <span className="ml-3 text-sm text-pergaminho/50">Limite da criação alcançado.</span>
        )}
      </div>
    </div>
  );
}
