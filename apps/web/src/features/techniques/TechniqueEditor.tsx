"use client";

import { EFFECT_KEYS, EFFECTS, type EffectKey } from "@arcano/fx";
import {
  AREA_SHAPES,
  CONDITIONS,
  DiceError,
  energyStars,
  learningInfo,
  parseDice,
  ranksAbove,
  TECHNIQUE_ACTIONS,
  TECHNIQUE_KINDS,
  TECHNIQUE_REACH,
  TECHNIQUE_STATUSES,
  type Ruleset,
  type Technique,
  type TechniqueOwner,
} from "@arcano/rules";
import type { ReactNode } from "react";
import { inputClass } from "@/components/form";
import { BudgetPanel } from "./BudgetPanel";
import { EffectCanvas } from "./EffectCanvas";
import {
  ACTION_LABEL,
  CONDITION_LABEL,
  KIND_HINT,
  KIND_LABEL,
  REACH_LABEL,
  SHAPE_LABEL,
  STATUS_LABEL,
} from "./labels";
import { PALETTE_CHOICES, paletteForTechnique } from "./palette";

export interface TechniqueEditorProps {
  readonly ruleset: Ruleset;
  readonly value: Technique;
  readonly onChange: (next: Technique) => void;
  /** Personagem dono: libera síntese, aprendizado e avisos de rank. */
  readonly owner?: TechniqueOwner;
}

const diceOk = (value: string | undefined) => {
  if (!value) return true;
  try {
    parseDice(value);
    return true;
  } catch (error) {
    if (error instanceof DiceError) return false;
    throw error;
  }
};

const int = (value: number, min = 0) =>
  Number.isFinite(value) ? Math.max(min, Math.trunc(value)) : min;

/**
 * Editor completo de técnica. À esquerda, o que ela é e faz; à direita, a animação
 * e a régua do rank, atualizadas a cada mudança.
 */
export function TechniqueEditor({ ruleset, value: t, onChange, owner }: TechniqueEditorProps) {
  const set = (patch: Partial<Technique>) => onChange({ ...t, ...patch });
  const above = owner ? ranksAbove(ruleset, t, owner.rank) : 0;
  const learning = owner ? learningInfo(ruleset, t, owner.affinities) : undefined;
  const attributes = ruleset.attributes;
  const effect = (t.effect && t.effect in EFFECTS ? t.effect : "projetil") as EffectKey;
  const palette = paletteForTechnique(t);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
      <div className="grid gap-6">
        <Section title="Identidade">
          <Text label="Nome">
            <input
              className={inputClass}
              maxLength={80}
              value={t.name}
              placeholder="Ex.: Trovão Oceânico"
              onChange={(e) => set({ name: e.target.value })}
            />
          </Text>
          <Text
            label="Descrição"
            hint="Como ela aparece em cena, de onde veio, o que custa ao corpo."
          >
            <textarea
              className={inputClass}
              rows={3}
              maxLength={2000}
              value={t.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Text>
          <Choice label="Tipo">
            {TECHNIQUE_KINDS.map((kind) => (
              <Pill
                key={kind}
                selected={t.kind === kind}
                onClick={() => set({ kind })}
                title={KIND_HINT[kind]}
              >
                {KIND_LABEL[kind]}
              </Pill>
            ))}
          </Choice>
          <p className="-mt-2 text-xs text-white/50">{KIND_HINT[t.kind]}</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Text label="Energia">
              <select
                className={inputClass}
                value={t.energy}
                onChange={(e) => {
                  const energy = ruleset.energies.find((x) => x.key === e.target.value);
                  set({
                    energy: e.target.value,
                    attribute: energy?.keyAttribute ?? t.attribute,
                    synthesisWith: t.synthesisWith === e.target.value ? undefined : t.synthesisWith,
                  });
                }}
              >
                {ruleset.energies.map((en) => (
                  <option key={en.key} value={en.key}>
                    {en.name}
                    {owner && !owner.affinities.includes(en.key) ? " (fora das afinidades)" : ""}
                  </option>
                ))}
              </select>
            </Text>
            <Text label="Síntese" hint="Duas energias numa técnica só.">
              <select
                className={inputClass}
                value={t.synthesisWith ?? ""}
                onChange={(e) => set({ synthesisWith: e.target.value || undefined })}
              >
                <option value="">Sem síntese</option>
                {ruleset.energies
                  .filter((en) => en.key !== t.energy)
                  .map((en) => {
                    const stars = energyStars(ruleset, t.energy, en.key);
                    return (
                      <option key={en.key} value={en.key}>
                        {en.name}
                        {stars !== undefined ? ` (${"★".repeat(stars)})` : ""}
                      </option>
                    );
                  })}
              </select>
            </Text>
            <Text label="Rank">
              <select
                className={inputClass}
                value={t.rank}
                onChange={(e) => {
                  const entry = ruleset.techniqueBudget[e.target.value];
                  set({
                    rank: e.target.value,
                    ...(entry ? { cooldown: Math.max(t.cooldown, entry.cooldown ?? 0) } : {}),
                  });
                }}
              >
                {ruleset.ranks.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.name}
                    {owner && ranksAbove(ruleset, { ...t, rank: r.key }, owner.rank) > 0
                      ? " (acima do seu rank)"
                      : ""}
                  </option>
                ))}
              </select>
            </Text>
          </div>
          <Check
            checked={t.supreme}
            onChange={(supreme) => set({ supreme })}
            label="Técnica Suprema"
            hint={`Dados ×${ruleset.techniqueRules.supreme.diceMultiplier} e custo ×${ruleset.techniqueRules.supreme.costMultiplier}; no máximo ${ruleset.techniqueRules.supreme.perCharacter} por personagem.`}
          />
        </Section>

        <Section title="Execução">
          <Choice label="Usa">
            {TECHNIQUE_ACTIONS.map((action) => (
              <Pill key={action} selected={t.action === action} onClick={() => set({ action })}>
                {ACTION_LABEL[action]}
              </Pill>
            ))}
          </Choice>
          <Choice label="Alcance">
            {TECHNIQUE_REACH.map((reach) => (
              <Pill key={reach} selected={t.reach === reach} onClick={() => set({ reach })}>
                {REACH_LABEL[reach]}
              </Pill>
            ))}
          </Choice>
          {t.reach !== "corpo" && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Text label={t.reach === "area" ? "Tamanho (m)" : "Distância (m)"}>
                <input
                  type="number"
                  min={0}
                  max={500}
                  className={inputClass}
                  value={t.range}
                  onChange={(e) => set({ range: int(e.target.valueAsNumber) })}
                />
              </Text>
              {t.reach === "area" && (
                <Text label="Forma">
                  <select
                    className={inputClass}
                    value={t.areaShape}
                    onChange={(e) => set({ areaShape: e.target.value as Technique["areaShape"] })}
                  >
                    {AREA_SHAPES.map((shape) => (
                      <option key={shape} value={shape}>
                        {SHAPE_LABEL[shape]}
                      </option>
                    ))}
                  </select>
                </Text>
              )}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <Text label="Duração (turnos)" hint="0 = instantânea">
              <input
                type="number"
                min={0}
                max={100}
                className={inputClass}
                value={t.durationTurns}
                onChange={(e) => set({ durationTurns: int(e.target.valueAsNumber) })}
              />
            </Text>
          </div>
          <Check
            checked={t.preparation}
            onChange={(preparation) => set({ preparation })}
            label="Precisa de um turno de preparação"
            hint="Rende um dado a mais, mas avisa o inimigo."
          />
        </Section>

        <Section title="Efeito">
          <div className="grid gap-4 sm:grid-cols-3">
            <DiceField label="Dano" value={t.damage} onChange={(damage) => set({ damage })} />
            <DiceField label="Cura" value={t.healing} onChange={(healing) => set({ healing })} />
            <Text label="Bônus de atributo">
              <select
                className={inputClass}
                value={t.attribute ?? ""}
                onChange={(e) => set({ attribute: e.target.value || undefined })}
              >
                <option value="">Nenhum</option>
                {attributes.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Text>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <DiceField
              label="Dano contínuo (por turno)"
              value={t.damageOverTime}
              onChange={(damageOverTime) => set({ damageOverTime })}
            />
            <Text
              label="Turnos de dano contínuo"
              hint={`Máximo ${ruleset.techniqueRules.adjustments.damageOverTimeTurns}`}
            >
              <input
                type="number"
                min={0}
                max={10}
                className={inputClass}
                value={t.damageOverTimeTurns}
                onChange={(e) => set({ damageOverTimeTurns: int(e.target.valueAsNumber) })}
              />
            </Text>
            <Text label="Bônus ou redução (%)" hint="Preparações e defesas">
              <input
                type="number"
                min={0}
                max={100}
                className={inputClass}
                value={t.percent}
                onChange={(e) => set({ percent: Math.min(100, int(e.target.valueAsNumber)) })}
              />
            </Text>
          </div>
          <Choice label="Condições no alvo">
            {CONDITIONS.map((c) => {
              const on = t.conditions.includes(c);
              return (
                <Pill
                  key={c}
                  selected={on}
                  onClick={() =>
                    set({
                      conditions: on ? t.conditions.filter((x) => x !== c) : [...t.conditions, c],
                    })
                  }
                >
                  {CONDITION_LABEL[c]}
                </Pill>
              );
            })}
          </Choice>
          {t.conditions.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Text label="Teste de resistência do alvo">
                <select
                  className={inputClass}
                  value={t.save ?? ""}
                  onChange={(e) => set({ save: e.target.value || undefined })}
                >
                  <option value="">Escolha</option>
                  {attributes.map((a) => (
                    <option key={a.key} value={a.key}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Text>
            </div>
          )}
        </Section>

        <Section title="Custo">
          <div className="grid gap-4 sm:grid-cols-3">
            <Text label="Custo de energia">
              <input
                type="number"
                min={0}
                className={inputClass}
                value={t.cost}
                onChange={(e) => set({ cost: int(e.target.valueAsNumber) })}
              />
            </Text>
            <Text
              label="Recarga (turnos)"
              hint={
                ruleset.techniqueBudget[t.rank]?.cooldown !== undefined
                  ? `Típica do rank: ${ruleset.techniqueBudget[t.rank]!.cooldown}`
                  : undefined
              }
            >
              <input
                type="number"
                min={0}
                max={20}
                className={inputClass}
                value={t.cooldown}
                onChange={(e) => set({ cooldown: int(e.target.valueAsNumber) })}
              />
            </Text>
          </div>
          {(t.reach === "area" || t.conditions.length > 0) && (
            <Choice label="Pagar a área e o controle com">
              <Pill selected={t.tradeoff === "dados"} onClick={() => set({ tradeoff: "dados" })}>
                Um dado a menos
              </Pill>
              <Pill selected={t.tradeoff === "custo"} onClick={() => set({ tradeoff: "custo" })}>
                Custo maior
              </Pill>
            </Choice>
          )}
        </Section>

        <Section title="Aprendizado">
          <Choice label="Situação">
            {TECHNIQUE_STATUSES.map((status) => (
              <Pill key={status} selected={t.status === status} onClick={() => set({ status })}>
                {STATUS_LABEL[status]}
              </Pill>
            ))}
          </Choice>
          <p className="-mt-2 text-xs text-white/50">
            {t.status === "teoria"
              ? "Estudada mas ainda não utilizável; vira prática quando o personagem alcança o rank."
              : t.status === "aprendendo"
                ? "Em treino: cada teste bem-sucedido conta um progresso."
                : above > 0
                  ? "Dominada acima do rank: conjurar custa mais e tem risco."
                  : "Pronta para usar."}
          </p>
          {t.status === "aprendendo" && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Text
                label="Progresso"
                hint={learning ? `de ${learning.progressNeeded} sucessos` : undefined}
              >
                <input
                  type="number"
                  min={0}
                  max={20}
                  className={inputClass}
                  value={t.progress}
                  onChange={(e) => set({ progress: Math.min(20, int(e.target.valueAsNumber)) })}
                />
              </Text>
            </div>
          )}
          <Check
            checked={t.custom}
            onChange={(custom) => set({ custom })}
            label="Técnica própria"
            hint={`Criada pelo personagem: aprender tem CD +${ruleset.techniqueRules.learning.customDcBonus}.`}
          />
        </Section>

        <Section title="Animação">
          <div className="grid gap-2 sm:grid-cols-3">
            {EFFECT_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={effect === key}
                onClick={() => set({ effect: key })}
                className={`press rounded-xl border px-3 py-2 text-left text-sm ${
                  effect === key
                    ? "border-arcano-400 bg-arcano-500/15"
                    : "border-white/10 hover:border-white/30"
                }`}
              >
                <span className="block font-medium">{EFFECTS[key].name}</span>
                <span className="text-xs text-white/60">{EFFECTS[key].description}</span>
              </button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Text label="Cores">
              <select
                className={inputClass}
                value={t.palette ?? ""}
                onChange={(e) => set({ palette: e.target.value || undefined })}
              >
                <option value="">Da energia</option>
                {PALETTE_CHOICES.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Text>
          </div>
        </Section>
      </div>

      <aside className="grid h-fit gap-4 xl:sticky xl:top-6">
        <EffectCanvas
          effect={effect}
          palette={palette}
          label={`Animação da técnica ${t.name || "sem nome"}`}
        />
        <BudgetPanel ruleset={ruleset} technique={t} owner={owner} />
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-4 rounded-2xl border border-white/10 p-5">
      <legend className="px-2 font-display text-lg text-arcano-300">{title}</legend>
      {children}
    </fieldset>
  );
}

function Text({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm text-white/70">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-white/40">{hint}</span>}
    </label>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <span className="text-sm text-white/70">{label}</span>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Pill({
  selected,
  onClick,
  title,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      title={title}
      onClick={onClick}
      className={`press rounded-full border px-3 py-1 text-sm ${
        selected
          ? "border-arcano-400 bg-arcano-500/20 text-white"
          : "border-white/10 text-white/60 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function Check({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 accent-arcano-500"
      />
      <span>
        {label}
        {hint && <span className="block text-xs text-white/50">{hint}</span>}
      </span>
    </label>
  );
}

function DiceField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  const ok = diceOk(value);
  return (
    <Text label={label} hint={ok ? "Ex.: 3d8+2. Vazio = nenhum." : "Dados inválidos"}>
      <input
        className={`${inputClass} ${ok ? "" : "border-sangue-400"}`}
        value={value ?? ""}
        aria-invalid={!ok}
        placeholder="—"
        onChange={(e) => onChange(e.target.value.trim() ? e.target.value : undefined)}
      />
    </Text>
  );
}
