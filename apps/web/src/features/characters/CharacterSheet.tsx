import { computeSheet, withTechniqueDefaults, type Ruleset } from "@arcano/rules";
import { TechniqueCard } from "../techniques/TechniqueCard";
import type { Appearance } from "../appearance/model";
import { derivedLabel, masteryLabel } from "./labels";
import type { Character } from "./queries";

const card = "card rounded-xl p-5";

/** A ficha calculada pelo motor de regras a partir das escolhas guardadas. */
export function CharacterSheet({ character, ruleset }: { character: Character; ruleset: Ruleset }) {
  const sheet = computeSheet(ruleset, character.choices);
  const { story, choices } = character;
  const skillName = (key: string) => ruleset.skills.find((s) => s.key === key)?.name ?? key;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div className="grid gap-6">
        <section className={card}>
          <h2 className="font-display text-xl">Atributos</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.values(sheet.attributes).map((a) => (
              <div
                key={a.key}
                className={`rounded-xl border px-3 py-2 ${a.low ? "border-sangue-400/40" : "border-pergaminho/10"}`}
              >
                <dt className="text-xs text-pergaminho/50">{a.name}</dt>
                <dd className="flex items-baseline justify-between tabular-nums">
                  <span className="text-xl">{a.value}</span>
                  <span className="text-sm text-arcano-300">
                    {a.bonus >= 0 ? `+${a.bonus}` : a.bonus}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={card}>
          <h2 className="font-display text-xl">Perícias</h2>
          {sheet.skills.length === 0 ? (
            <p className="mt-3 text-sm text-pergaminho/50">Nenhuma perícia escolhida.</p>
          ) : (
            <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
              {sheet.skills.map((s) => (
                <li key={s.key} className="flex justify-between gap-3">
                  <span>{skillName(s.key)}</span>
                  <span className="text-pergaminho/60">
                    {masteryLabel(s.mastery)} <span className="text-arcano-300">+{s.bonus}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <h2 className="font-display text-xl">Equipamento</h2>
          {choices.startingEquipment.length === 0 ? (
            <p className="mt-3 text-sm text-pergaminho/50">Nenhum item.</p>
          ) : (
            <ul className="mt-3 grid gap-1 text-sm">
              {choices.startingEquipment.map((item, i) => (
                <li key={i}>
                  {item.name}
                  {item.rarity && <span className="ml-2 text-pergaminho/50">{item.rarity}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {choices.techniques.length > 0 && (
          <section className={card}>
            <h2 className="font-display text-xl">Técnicas</h2>
            <div className="mt-3 grid gap-3">
              {choices.techniques.map((t) => (
                <TechniqueCard
                  key={t.id}
                  ruleset={ruleset}
                  technique={withTechniqueDefaults(t)}
                  owner={{ rank: choices.rank, affinities: choices.affinities }}
                />
              ))}
            </div>
          </section>
        )}

        <AppearanceSection appearance={character.appearance} />

        {(story.origin || story.backstory) && (
          <section className={card}>
            <h2 className="font-display text-xl">História</h2>
            {story.origin && (
              <p className="mt-3 text-sm text-pergaminho/60">Origem: {story.origin}</p>
            )}
            {story.backstory && (
              <p className="mt-3 whitespace-pre-line leading-relaxed text-pergaminho/80">
                {story.backstory}
              </p>
            )}
          </section>
        )}
      </div>

      <aside className={`${card} h-fit text-sm lg:sticky lg:top-6`}>
        <p className="text-pergaminho/60">{sheet.rank.name}</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1">
          {Object.entries(sheet.derived).map(([key, value]) => (
            <Stat key={key} label={derivedLabel(key)} value={value} />
          ))}
        </dl>
        {sheet.energies.length > 0 && (
          <>
            <h3 className="mt-5 text-xs uppercase tracking-wider text-pergaminho/40">Energia</h3>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
              {sheet.energies.map((e) => (
                <Stat key={e.key} label={e.name} value={e.pool} />
              ))}
            </dl>
          </>
        )}
        {(sheet.rank.relics !== undefined || sheet.rank.spirits !== undefined) && (
          <p className="mt-5 text-pergaminho/60">
            Relíquias: {sheet.rank.relics ?? 0} · Espíritos: {sheet.rank.spirits ?? 0}
          </p>
        )}
      </aside>
    </div>
  );
}

function AppearanceSection({ appearance }: { appearance: Appearance }) {
  const facts = [
    ["Idade aparente", appearance.age],
    ["Altura", appearance.height],
    ["Porte", appearance.build],
  ].filter(([, value]) => value);
  if (facts.length === 0 && !appearance.features) return null;
  return (
    <section className={card}>
      <h2 className="font-display text-xl">Aparência</h2>
      {facts.length > 0 && (
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-pergaminho/50">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {appearance.features && (
        <p className="mt-3 whitespace-pre-line leading-relaxed text-pergaminho/80">
          {appearance.features}
        </p>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <>
      <dt className="text-pergaminho/60">{label}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </>
  );
}
