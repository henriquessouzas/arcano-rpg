"use client";

import { parseRuleset, type RulesetInput } from "@arcano/rules";
import { useActionState, useMemo, useState, type ReactNode } from "react";
import {
  buttonGhost,
  buttonPrimary,
  FormMessage,
  idle,
  inputClass,
  SubmitButton,
} from "@/components/form";
import { ARCANO_DEFAULTS } from "@/lib/ruleset";
import { saveCampaignRuleset } from "./actions";
import {
  addAttribute,
  addEnergy,
  addRank,
  addSkill,
  moveRank,
  removeAttribute,
  removeEnergy,
  removeRank,
  removeSkill,
  setBudget,
  setCompatibility,
  updateAttribute,
  updateEnergy,
  updateRank,
  updateSkill,
} from "./edit";

const TABS = [
  { key: "ranks", title: "Ranks" },
  { key: "atributos", title: "Atributos e fórmulas" },
  { key: "energias", title: "Energias" },
  { key: "pericias", title: "Perícias" },
  { key: "criacao", title: "Criação" },
  { key: "json", title: "JSON" },
] as const;
type Tab = (typeof TABS)[number]["key"];

interface SectionProps {
  readonly rules: RulesetInput;
  readonly set: (next: RulesetInput) => void;
}

const cell = `${inputClass} mt-0 px-2 py-1 text-sm`;

export function RulesEditor({
  campaignId,
  initial,
}: {
  campaignId: string;
  initial: RulesetInput;
}) {
  const [rules, set] = useState<RulesetInput>(initial);
  const [tab, setTab] = useState<Tab>("ranks");
  const [state, action] = useActionState(saveCampaignRuleset.bind(null, campaignId), idle);
  const check = useMemo(() => parseRuleset(rules), [rules]);
  const props = { rules, set };

  return (
    <div className="grid gap-6">
      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Seções das regras">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-current={tab === t.key ? "page" : undefined}
            onClick={() => setTab(t.key)}
            className={`press rounded-md border px-3 py-1 ${
              tab === t.key
                ? "border-arcano-400 bg-arcano-500/20 text-pergaminho"
                : "border-pergaminho/10 text-pergaminho/60 hover:text-pergaminho"
            }`}
          >
            {t.title}
          </button>
        ))}
      </nav>

      <section className="card rounded-xl p-5">
        {tab === "ranks" && <RanksSection {...props} />}
        {tab === "atributos" && <AttributesSection {...props} />}
        {tab === "energias" && <EnergiesSection {...props} />}
        {tab === "pericias" && <SkillsSection {...props} />}
        {tab === "criacao" && <CreationSection {...props} />}
        {tab === "json" && <JsonSection {...props} />}
      </section>

      {!check.ok && (
        <ul className="grid gap-1 text-sm text-sangue-400" aria-live="polite">
          {check.errors.slice(0, 8).map((e) => (
            <li key={`${e.path}-${e.message}`}>
              {e.path ? <code className="text-pergaminho/60">{e.path}</code> : null} {e.message}
            </li>
          ))}
        </ul>
      )}

      <form action={action} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="data" value={JSON.stringify(rules)} />
        <SubmitButton
          pendingText="Salvando…"
          className={check.ok ? buttonPrimary : `${buttonPrimary} opacity-50`}
        >
          Salvar regras
        </SubmitButton>
        <button type="button" className={buttonGhost} onClick={() => set(initial)}>
          Desfazer alterações
        </button>
        <button type="button" className={buttonGhost} onClick={() => set(ARCANO_DEFAULTS)}>
          Voltar ao Arcano padrão
        </button>
        <FormMessage state={state} />
      </form>
    </div>
  );
}

function Num({
  value,
  onChange,
  label,
  min,
}: {
  value: number | undefined;
  onChange: (n: number | undefined) => void;
  label: string;
  min?: number;
}) {
  return (
    <input
      type="number"
      aria-label={label}
      min={min}
      className={cell}
      value={value ?? ""}
      onChange={(e) =>
        onChange(
          Number.isFinite(e.target.valueAsNumber) ? Math.trunc(e.target.valueAsNumber) : undefined,
        )
      }
    />
  );
}

function AddRow({ placeholder, onAdd }: { placeholder: string; onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  const add = () => {
    if (!name.trim()) return;
    onAdd(name.trim());
    setName("");
  };
  return (
    <div className="mt-4 flex gap-2">
      <input
        className={cell}
        placeholder={placeholder}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          }
        }}
      />
      <button type="button" className={buttonGhost} onClick={add}>
        Adicionar
      </button>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
  disabled,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="press rounded-md px-2 py-1 text-pergaminho/60 hover:text-pergaminho disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function RanksSection({ rules, set }: SectionProps) {
  const budget = rules.techniqueBudget ?? {};
  return (
    <div>
      <p className="text-sm text-pergaminho/70">
        O primeiro rank é o da criação (usa os pontos da aba Criação). Os outros dão os pontos de
        atributo ao subir. Fichas guardam o rank pela chave, então renomear não quebra nada.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[60rem] text-left text-sm">
          <thead className="text-xs text-pergaminho/50">
            <tr>
              <th className="py-1 pr-2">Nome</th>
              <th className="pr-2">Pontos ao subir</th>
              <th className="pr-2">PV</th>
              <th className="pr-2">Energia</th>
              <th className="pr-2">Relíquias</th>
              <th className="pr-2">Espíritos</th>
              <th className="pr-2">Dano de técnica</th>
              <th className="pr-2">Custo</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rules.ranks.map((rank, i) => {
              const b = budget[rank.key];
              return (
                <tr key={rank.key} className="border-t border-pergaminho/5">
                  <td className="py-1 pr-2">
                    <input
                      aria-label="Nome do rank"
                      className={`${cell} min-w-[11rem]`}
                      value={rank.name}
                      onChange={(e) => set(updateRank(rules, i, { name: e.target.value }))}
                    />
                  </td>
                  <td className="pr-2">
                    <Num
                      label={`Pontos ao subir para ${rank.name}`}
                      min={0}
                      value={rank.attributePoints}
                      onChange={(n) => set(updateRank(rules, i, { attributePoints: n ?? 0 }))}
                    />
                  </td>
                  <td className="pr-2">
                    <Num
                      label={`Bônus de PV de ${rank.name}`}
                      value={rank.pvBonus}
                      onChange={(n) => set(updateRank(rules, i, { pvBonus: n ?? 0 }))}
                    />
                  </td>
                  <td className="pr-2">
                    <Num
                      label={`Bônus de energia de ${rank.name}`}
                      value={rank.energyBonus}
                      onChange={(n) => set(updateRank(rules, i, { energyBonus: n ?? 0 }))}
                    />
                  </td>
                  <td className="pr-2">
                    <Num
                      label={`Relíquias de ${rank.name}`}
                      min={0}
                      value={rank.relics}
                      onChange={(n) => set(updateRank(rules, i, { relics: n }))}
                    />
                  </td>
                  <td className="pr-2">
                    <Num
                      label={`Espíritos de ${rank.name}`}
                      min={0}
                      value={rank.spirits}
                      onChange={(n) => set(updateRank(rules, i, { spirits: n }))}
                    />
                  </td>
                  <td className="pr-2">
                    <input
                      aria-label={`Dano de técnica de ${rank.name}`}
                      placeholder="—"
                      className={cell}
                      value={b?.dice ?? ""}
                      onChange={(e) =>
                        set(
                          setBudget(
                            rules,
                            rank.key,
                            e.target.value ? { dice: e.target.value, cost: b?.cost ?? 10 } : null,
                          ),
                        )
                      }
                    />
                  </td>
                  <td className="pr-2">
                    <Num
                      label={`Custo de técnica de ${rank.name}`}
                      min={1}
                      value={b?.cost}
                      onChange={(n) =>
                        set(
                          setBudget(
                            rules,
                            rank.key,
                            n ? { dice: b?.dice ?? "1d8", cost: n } : null,
                          ),
                        )
                      }
                    />
                  </td>
                  <td className="whitespace-nowrap">
                    <IconButton
                      label="Subir"
                      disabled={i === 0}
                      onClick={() => set(moveRank(rules, i, -1))}
                    >
                      ↑
                    </IconButton>
                    <IconButton
                      label="Descer"
                      disabled={i === rules.ranks.length - 1}
                      onClick={() => set(moveRank(rules, i, 1))}
                    >
                      ↓
                    </IconButton>
                    <IconButton
                      label={`Remover ${rank.name}`}
                      disabled={rules.ranks.length <= 1}
                      onClick={() => set(removeRank(rules, i))}
                    >
                      ✕
                    </IconButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <AddRow placeholder="Nome do novo rank" onAdd={(name) => set(addRank(rules, name))} />
    </div>
  );
}

function AttributesSection({ rules, set }: SectionProps) {
  const derived = Object.entries(rules.derived);
  const setFormula = (key: string, value: string) =>
    set({ ...rules, derived: { ...rules.derived, [key]: value } });
  return (
    <div className="grid gap-6">
      <div>
        <h3 className="font-display text-lg">Atributos</h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {rules.attributes.map((attr, i) => (
            <li key={attr.key} className="flex items-center gap-2">
              <code className="w-12 text-xs text-pergaminho/50">{attr.key}</code>
              <input
                aria-label={`Nome de ${attr.key}`}
                className={cell}
                value={attr.name}
                onChange={(e) => set(updateAttribute(rules, i, e.target.value))}
              />
              <IconButton
                label={`Remover ${attr.name}`}
                onClick={() => set(removeAttribute(rules, i))}
              >
                ✕
              </IconButton>
            </li>
          ))}
        </ul>
        <AddRow placeholder="Novo atributo" onAdd={(name) => set(addAttribute(rules, name))} />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-pergaminho/70">
            Valor máximo de atributo
            <Num
              label="Valor máximo de atributo"
              min={1}
              value={rules.attributeMax}
              onChange={(n) => set({ ...rules, attributeMax: n ?? 1 })}
            />
          </label>
          <label className="text-sm text-pergaminho/70">
            Abaixo de quanto dá desvantagem
            <Num
              label="Atributo baixo"
              value={rules.lowAttribute?.below}
              onChange={(n) =>
                set({
                  ...rules,
                  lowAttribute: n === undefined ? undefined : { below: n, effect: "desvantagem" },
                })
              }
            />
          </label>
        </div>
      </div>

      <div>
        <h3 className="font-display text-lg">Fórmulas</h3>
        <p className="text-sm text-pergaminho/60">
          Use os atributos (FOR, AGI…), <code>rank.pvBonus</code>, <code>rank.energyBonus</code>,{" "}
          <code>armor</code> e <code>bonus(X)</code>. Operações: + − × ÷, floor, max, min.
        </p>
        <div className="mt-3 grid gap-2">
          <FormulaRow
            label="Bônus de atributo (value = atributo)"
            value={rules.bonus}
            onChange={(v) => set({ ...rules, bonus: v })}
          />
          <FormulaRow
            label="Reserva de energia (keyAttribute = atributo-chave)"
            value={rules.energyPool}
            onChange={(v) => set({ ...rules, energyPool: v })}
          />
          {derived.map(([key, formula]) => (
            <FormulaRow
              key={key}
              label={key}
              value={formula}
              onChange={(v) => setFormula(key, v)}
              onRemove={() => {
                const { [key]: _gone, ...rest } = rules.derived;
                set({ ...rules, derived: rest });
              }}
            />
          ))}
        </div>
        <AddRow
          placeholder="Novo valor derivado (ex.: carga)"
          onAdd={(name) => {
            const key = name.replace(/[^A-Za-z0-9_]/g, "") || "novo";
            if (!(key in rules.derived)) setFormula(/^[A-Za-z]/.test(key) ? key : `v${key}`, "0");
          }}
        />
      </div>
    </div>
  );
}

function FormulaRow({
  label,
  value,
  onChange,
  onRemove,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="grid grid-cols-[12rem_1fr_auto] items-center gap-2">
      <span className="text-sm text-pergaminho/70">{label}</span>
      <input
        aria-label={`Fórmula de ${label}`}
        className={`${cell} font-mono`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {onRemove ? (
        <IconButton label={`Remover ${label}`} onClick={onRemove}>
          ✕
        </IconButton>
      ) : (
        <span />
      )}
    </div>
  );
}

function EnergiesSection({ rules, set }: SectionProps) {
  const stars = (a: string, b: string) =>
    rules.compatibility?.[a]?.[b] ?? rules.compatibility?.[b]?.[a];
  return (
    <div className="grid gap-6">
      <div>
        <h3 className="font-display text-lg">Energias</h3>
        <ul className="mt-3 grid gap-2">
          {rules.energies.map((energy, i) => (
            <li key={energy.key} className="grid grid-cols-[1fr_10rem_auto] items-center gap-2">
              <input
                aria-label="Nome da energia"
                className={cell}
                value={energy.name}
                onChange={(e) => set(updateEnergy(rules, i, { name: e.target.value }))}
              />
              <select
                aria-label={`Atributo-chave de ${energy.name}`}
                className={cell}
                value={energy.keyAttribute}
                onChange={(e) => set(updateEnergy(rules, i, { keyAttribute: e.target.value }))}
              >
                {rules.attributes.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.name}
                  </option>
                ))}
              </select>
              <IconButton
                label={`Remover ${energy.name}`}
                onClick={() => set(removeEnergy(rules, i))}
              >
                ✕
              </IconButton>
            </li>
          ))}
        </ul>
        <AddRow placeholder="Nova energia" onAdd={(name) => set(addEnergy(rules, name))} />
        <label className="mt-4 block max-w-xs text-sm text-pergaminho/70">
          Afinidades por personagem
          <Num
            label="Afinidades por personagem"
            min={1}
            value={rules.maxAffinities}
            onChange={(n) => set({ ...rules, maxAffinities: n ?? 1 })}
          />
        </label>
      </div>

      <div>
        <h3 className="font-display text-lg">Compatibilidade (estrelas)</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="text-sm">
            <thead>
              <tr>
                <th />
                {rules.energies.map((e) => (
                  <th key={e.key} className="px-1 text-xs font-normal text-pergaminho/60">
                    {e.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rules.energies.map((a, i) => (
                <tr key={a.key}>
                  <th className="pr-2 text-left text-xs font-normal text-pergaminho/60">
                    {a.name}
                  </th>
                  {rules.energies.map((b, j) => (
                    <td key={b.key} className="p-1">
                      {j <= i ? (
                        <span className="block text-center text-pergaminho/20">
                          {j === i ? "★5" : ""}
                        </span>
                      ) : (
                        <select
                          aria-label={`Compatibilidade entre ${a.name} e ${b.name}`}
                          className={cell}
                          value={stars(a.key, b.key) ?? ""}
                          onChange={(e) =>
                            set(
                              setCompatibility(
                                rules,
                                a.key,
                                b.key,
                                e.target.value ? Number(e.target.value) : null,
                              ),
                            )
                          }
                        >
                          <option value="">—</option>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {"★".repeat(n)}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SkillsSection({ rules, set }: SectionProps) {
  const skills = rules.skills ?? [];
  const [group, setGroup] = useState(skills[0]?.group ?? "Geral");
  const groups = [...new Set(skills.map((s) => s.group))];
  return (
    <div>
      <p className="text-sm text-pergaminho/70">
        {skills.length} perícias em {groups.length} grupos.
      </p>
      <ul className="mt-3 grid gap-2">
        {skills.map((skill, i) => (
          <li key={skill.key} className="grid grid-cols-[1fr_12rem_auto] items-center gap-2">
            <input
              aria-label="Nome da perícia"
              className={cell}
              value={skill.name}
              onChange={(e) => set(updateSkill(rules, i, { name: e.target.value }))}
            />
            <input
              aria-label={`Grupo de ${skill.name}`}
              list="grupos-de-pericia"
              className={cell}
              value={skill.group}
              onChange={(e) => set(updateSkill(rules, i, { group: e.target.value }))}
            />
            <IconButton label={`Remover ${skill.name}`} onClick={() => set(removeSkill(rules, i))}>
              ✕
            </IconButton>
          </li>
        ))}
      </ul>
      <datalist id="grupos-de-pericia">
        {groups.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
      <label className="mt-4 block max-w-xs text-sm text-pergaminho/70">
        Grupo da próxima perícia
        <input
          list="grupos-de-pericia"
          className={cell}
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        />
      </label>
      <AddRow
        placeholder="Nova perícia"
        onAdd={(name) => set(addSkill(rules, name, group || "Geral"))}
      />
    </div>
  );
}

function CreationSection({ rules, set }: SectionProps) {
  const c = rules.creation;
  const setCreation = (patch: Partial<RulesetInput["creation"]>) =>
    set({ ...rules, creation: { ...c, ...patch } });
  const setMap = (field: "skills" | "equipmentCost", key: string, n: number | undefined) => {
    const { [key]: _old, ...rest } = c[field] ?? {};
    setCreation({ [field]: n === undefined ? rest : { ...rest, [key]: n } });
  };
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <label className="text-sm text-pergaminho/70">
        Pontos de atributo na criação
        <Num
          label="Pontos na criação"
          min={1}
          value={c.points}
          onChange={(n) => setCreation({ points: n ?? 1 })}
        />
      </label>
      <label className="text-sm text-pergaminho/70">
        Bônus racial máximo
        <Num
          label="Bônus racial máximo"
          min={0}
          value={c.racialAttributeMax}
          onChange={(n) => setCreation({ racialAttributeMax: n ?? 0 })}
        />
      </label>

      <fieldset>
        <legend className="text-sm text-pergaminho/70">Perícias na criação (por maestria)</legend>
        {Object.keys(rules.skillMastery).map((m) => (
          <div key={m} className="mt-2 grid grid-cols-[8rem_1fr] items-center gap-2">
            <span className="capitalize">{m}</span>
            <Num
              label={`Perícias ${m} na criação`}
              min={0}
              value={c.skills[m]}
              onChange={(n) => setMap("skills", m, n)}
            />
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend className="text-sm text-pergaminho/70">Bônus de cada maestria</legend>
        {Object.entries(rules.skillMastery).map(([m, bonus]) => (
          <div key={m} className="mt-2 grid grid-cols-[8rem_1fr] items-center gap-2">
            <span className="capitalize">{m}</span>
            <Num
              label={`Bônus de ${m}`}
              value={bonus}
              onChange={(n) =>
                set({ ...rules, skillMastery: { ...rules.skillMastery, [m]: n ?? 0 } })
              }
            />
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend className="text-sm text-pergaminho/70">
          Custo de equipamento inicial (em pontos)
        </legend>
        {Object.entries(c.equipmentCost ?? {}).map(([rarity, cost]) => (
          <div key={rarity} className="mt-2 grid grid-cols-[8rem_1fr] items-center gap-2">
            <span className="capitalize">{rarity}</span>
            <Num
              label={`Custo de ${rarity}`}
              min={0}
              value={cost}
              onChange={(n) => setMap("equipmentCost", rarity, n)}
            />
          </div>
        ))}
      </fieldset>

      <label className="text-sm text-pergaminho/70">
        Raridades proibidas na criação (separe por vírgula)
        <input
          className={cell}
          defaultValue={(c.forbiddenRarities ?? []).join(", ")}
          onBlur={(e) =>
            setCreation({
              forbiddenRarities: e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
        />
      </label>
    </div>
  );
}

function JsonSection({ rules, set }: SectionProps) {
  const [text, setText] = useState(() => JSON.stringify(rules, null, 2));
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <p className="text-sm text-pergaminho/70">
        Tudo o que as outras abas não cobrem (dificuldades, empilhamento, chaves internas). Aplique
        antes de salvar.
      </p>
      <textarea
        aria-label="Regras em JSON"
        className={`${inputClass} h-[28rem] font-mono text-xs`}
        spellCheck={false}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          className={buttonGhost}
          onClick={() => {
            try {
              set(JSON.parse(text) as RulesetInput);
              setError(null);
            } catch (e) {
              setError(`JSON inválido: ${(e as Error).message}`);
            }
          }}
        >
          Aplicar JSON
        </button>
        <button
          type="button"
          className={buttonGhost}
          onClick={() => setText(JSON.stringify(rules, null, 2))}
        >
          Recarregar do editor
        </button>
        {error && <span className="text-sm text-sangue-400">{error}</span>}
      </div>
    </div>
  );
}
