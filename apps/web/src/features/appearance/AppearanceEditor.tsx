"use client";

import { useState, type ReactNode } from "react";
import { inputClass } from "@/components/styles";
import {
  ACCENT_COLORS,
  ANIMAL_EARS,
  applyPreset,
  BACKGROUND_COLORS,
  BACKGROUNDS,
  BANGS,
  BEARD_STYLES,
  BODY_TYPES,
  BROWS,
  BUSTS,
  DEFAULT_APPEARANCE,
  EARRINGS,
  EARS,
  EYE_COLORS,
  EYE_STYLES,
  EYELINERS,
  EYESHADOW_COLORS,
  FACE_ACCESSORIES,
  FACE_SHAPES,
  HAIR_COLORS,
  HAIR_STYLES,
  HEADWEAR,
  HORN_COLORS,
  HORNS,
  LASHES,
  LIP_COLORS,
  LIPS,
  MARKS,
  MOUTH_STYLES,
  NECKWEAR,
  NOSES,
  OUTERS,
  OUTFIT_COLORS,
  PRESETS,
  randomAppearance,
  SHOULDERS,
  SKIN_TONES,
  TOPS,
  WINGS,
  type Appearance,
  type Mark,
  type Option,
  type RandomLean,
  type Swatch,
} from "./model";
import { Portrait, type Crop } from "./Portrait";

type Patch = Partial<Appearance>;

const TABS = [
  { key: "corpo", title: "Corpo" },
  { key: "rosto", title: "Rosto" },
  { key: "maquiagem", title: "Maquiagem" },
  { key: "cabelo", title: "Cabelo" },
  { key: "roupa", title: "Roupa" },
  { key: "acessorios", title: "Acessórios" },
  { key: "fundo", title: "Fundo e brilho" },
  { key: "descricao", title: "Descrição" },
] as const;

type Tab = (typeof TABS)[number]["key"];

const LEANS: readonly { key: RandomLean; label: string }[] = [
  { key: "feminino", label: "Feminino" },
  { key: "masculino", label: "Masculino" },
  { key: "livre", label: "Qualquer" },
];

/** Campos que só aceitam uma das opções da lista. */
type ChoiceField = {
  [K in keyof Appearance]: Appearance[K] extends string ? K : never;
}[keyof Appearance];

/** Campos de cor; os opcionais aceitam "" (sem cor). */
type ColorField =
  | "skin"
  | "hornColor"
  | "eyeColor"
  | "lipColor"
  | "eyeshadow"
  | "hairColor"
  | "hairHighlight"
  | "topColor"
  | "outerColor"
  | "accentColor"
  | "backgroundColor"
  | "glow";

export interface AppearanceEditorProps {
  readonly appearance: Appearance;
  readonly onChange: (patch: Patch) => void;
  readonly name?: string;
  /** Cores de brilho sugeridas, normalmente uma por energia do sistema. */
  readonly glowSwatches?: readonly Swatch[];
}

/**
 * Editor do visual: o retrato grande mostra o resultado, e cada opção de estilo
 * aparece como uma miniatura do próprio personagem com aquela escolha, de perto.
 */
export function AppearanceEditor({
  appearance,
  onChange,
  name,
  glowSwatches = [],
}: AppearanceEditorProps) {
  const [tab, setTab] = useState<Tab>("corpo");
  const [lean, setLean] = useState<RandomLean>("livre");

  const styles = <K extends ChoiceField>(
    label: string,
    field: K,
    list: readonly Option<Appearance[K] & string>[],
    crop: Crop = "rosto",
  ) => (
    <StylePicker
      label={label}
      appearance={appearance}
      field={field}
      options={list}
      crop={crop}
      onChange={onChange}
    />
  );
  const colors = (
    label: string,
    field: ColorField,
    swatches: readonly Swatch[],
    optional = false,
  ) => (
    <ColorPicker
      label={label}
      value={appearance[field]}
      swatches={swatches}
      optional={optional}
      onChange={(hex) => onChange({ [field]: hex })}
    />
  );
  const toggle = (label: string, field: "eyeGlow" | "blush", hint: string) => (
    <label className="flex items-center gap-3 text-sm">
      <input
        type="checkbox"
        checked={appearance[field]}
        onChange={(e) => onChange({ [field]: e.target.checked })}
        className="size-4 accent-arcano-500"
      />
      <span>
        {label} <span className="text-pergaminho/50">{hint}</span>
      </span>
    </label>
  );

  return (
    <div className="grid gap-6 md:grid-cols-[15rem_1fr]">
      <div className="grid h-fit justify-items-center gap-3 md:sticky md:top-6">
        <Portrait appearance={appearance} name={name} className="size-60" />
        <div className="grid w-full gap-2">
          <div className="flex justify-center gap-1" role="group" aria-label="Sortear traços">
            {LEANS.map((l) => (
              <button
                key={l.key}
                type="button"
                aria-pressed={lean === l.key}
                onClick={() => setLean(l.key)}
                className={`press rounded-full px-2.5 py-0.5 text-xs ${
                  lean === l.key
                    ? "bg-pergaminho/15 text-pergaminho"
                    : "text-pergaminho/50 hover:text-pergaminho"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              className="press rounded-md border border-pergaminho/15 px-4 py-1.5 text-sm hover:border-arcano-400"
              onClick={() => onChange(randomAppearance(Date.now(), appearance, lean))}
            >
              Sortear visual
            </button>
            <button
              type="button"
              className="press rounded-full px-4 py-1.5 text-sm text-pergaminho/60 hover:text-pergaminho"
              onClick={() =>
                onChange({
                  ...DEFAULT_APPEARANCE,
                  glow: appearance.glow,
                  age: appearance.age,
                  height: appearance.height,
                  build: appearance.build,
                  features: appearance.features,
                })
              }
            >
              Recomeçar
            </button>
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <Group label="Começar de um modelo">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => onChange(applyPreset(appearance, p))}
                className="press grid w-20 shrink-0 justify-items-center gap-1 rounded-xl border border-pergaminho/10 p-1.5 text-xs text-pergaminho/70 hover:border-pergaminho/30 hover:text-pergaminho"
              >
                <Portrait
                  appearance={applyPreset(appearance, p)}
                  crop="cabeca"
                  className="size-16 rounded-lg"
                />
                {p.label}
              </button>
            ))}
          </div>
        </Group>

        <div role="tablist" aria-label="Partes da aparência" className="mt-4 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`press rounded-md border px-3 py-1 text-sm ${
                tab === t.key
                  ? "border-arcano-400 bg-arcano-500/20 text-pergaminho"
                  : "border-pergaminho/10 text-pergaminho/60 hover:text-pergaminho"
              }`}
            >
              {t.title}
            </button>
          ))}
        </div>

        <div role="tabpanel" className="mt-5 grid gap-6">
          {tab === "corpo" && (
            <>
              {colors("Tom de pele", "skin", SKIN_TONES)}
              {styles("Formato do rosto", "face", FACE_SHAPES, "cabeca")}
              {styles("Porte", "body", BODY_TYPES, "inteiro")}
              {styles("Busto", "bust", BUSTS, "tronco")}
              {styles("Orelhas", "ears", EARS, "cabeca")}
              {styles("Orelhas de animal", "animalEars", ANIMAL_EARS, "cabeca")}
              {styles("Chifres", "horns", HORNS, "cabeca")}
              {styles("Asas", "wings", WINGS, "inteiro")}
              {colors("Cor de chifres, asas e escamas", "hornColor", HORN_COLORS)}
            </>
          )}
          {tab === "rosto" && (
            <>
              {styles("Olhos", "eyes", EYE_STYLES)}
              {colors("Cor dos olhos", "eyeColor", EYE_COLORS)}
              {toggle("Olhos brilhando", "eyeGlow", "(na cor da energia)")}
              {styles("Cílios", "lashes", LASHES)}
              {styles("Sobrancelhas", "brows", BROWS)}
              {styles("Nariz", "nose", NOSES)}
              {styles("Boca", "mouth", MOUTH_STYLES)}
              {styles("Lábios", "lips", LIPS)}
              <MarksPicker appearance={appearance} onChange={onChange} />
            </>
          )}
          {tab === "maquiagem" && (
            <>
              {colors("Batom", "lipColor", LIP_COLORS, true)}
              {colors("Sombra", "eyeshadow", EYESHADOW_COLORS, true)}
              {styles("Delineado", "eyeliner", EYELINERS)}
              {toggle("Blush", "blush", "(bochechas coradas)")}
            </>
          )}
          {tab === "cabelo" && (
            <>
              {styles("Corte", "hair", HAIR_STYLES, "inteiro")}
              {styles("Franja", "bangs", BANGS, "cabeca")}
              {colors("Cor do cabelo", "hairColor", HAIR_COLORS)}
              {colors("Mechas", "hairHighlight", HAIR_COLORS, true)}
              {styles("Barba", "beard", BEARD_STYLES)}
            </>
          )}
          {tab === "roupa" && (
            <>
              {styles("Parte de cima", "top", TOPS, "tronco")}
              {colors("Cor da parte de cima", "topColor", OUTFIT_COLORS)}
              {styles("Por cima", "outer", OUTERS, "tronco")}
              {colors("Cor do manto ou casaco", "outerColor", OUTFIT_COLORS)}
              {styles("Ombros", "shoulders", SHOULDERS, "tronco")}
              {colors("Detalhes (metal, bordados)", "accentColor", ACCENT_COLORS)}
            </>
          )}
          {tab === "acessorios" && (
            <>
              {styles("Cabeça", "headwear", HEADWEAR, "cabeca")}
              {styles("Rosto", "faceAccessory", FACE_ACCESSORIES)}
              {styles("Pescoço", "neckwear", NECKWEAR, "tronco")}
              {styles("Brincos", "earrings", EARRINGS, "cabeca")}
            </>
          )}
          {tab === "fundo" && (
            <>
              {styles("Fundo", "background", BACKGROUNDS, "inteiro")}
              {colors("Cor do fundo", "backgroundColor", BACKGROUND_COLORS)}
              {colors("Brilho da energia (aura, olhos e marcas)", "glow", glowSwatches)}
            </>
          )}
          {tab === "descricao" && <DescriptionFields appearance={appearance} onChange={onChange} />}
        </div>
      </div>
    </div>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm text-pergaminho/70">{label}</legend>
      <div className="mt-2">{children}</div>
    </fieldset>
  );
}

function OptionButton({
  selected,
  onClick,
  preview,
  crop,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  preview: Appearance;
  crop: Crop;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`press grid w-20 justify-items-center gap-1 rounded-xl border p-1.5 text-xs ${
        selected
          ? "border-arcano-400 bg-arcano-500/15 text-pergaminho"
          : "border-pergaminho/10 text-pergaminho/60 hover:border-pergaminho/30 hover:text-pergaminho"
      }`}
    >
      <Portrait appearance={preview} crop={crop} className="size-16 rounded-lg" />
      <span className="text-center leading-tight">{label}</span>
    </button>
  );
}

function StylePicker<K extends ChoiceField>({
  label,
  appearance,
  field,
  options,
  crop,
  onChange,
}: {
  label: string;
  appearance: Appearance;
  field: K;
  options: readonly Option<Appearance[K] & string>[];
  crop: Crop;
  onChange: (patch: Patch) => void;
}) {
  return (
    <Group label={label}>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <OptionButton
            key={o.key}
            selected={appearance[field] === o.key}
            onClick={() => onChange({ [field]: o.key } as Patch)}
            preview={{ ...appearance, [field]: o.key }}
            crop={crop}
            label={o.label}
          />
        ))}
      </div>
    </Group>
  );
}

/** Marcas se somam: cada botão liga ou desliga uma. */
function MarksPicker({
  appearance,
  onChange,
}: {
  appearance: Appearance;
  onChange: (patch: Patch) => void;
}) {
  const toggle = (mark: Mark): Mark[] =>
    appearance.marks.includes(mark)
      ? appearance.marks.filter((m) => m !== mark)
      : [...appearance.marks, mark];
  return (
    <Group label="Marcas (pode escolher várias)">
      <div className="flex flex-wrap gap-2">
        {MARKS.map((o) => {
          const selected = appearance.marks.includes(o.key);
          return (
            <OptionButton
              key={o.key}
              selected={selected}
              onClick={() => onChange({ marks: toggle(o.key) })}
              preview={{
                ...appearance,
                marks: selected ? appearance.marks : [...appearance.marks, o.key],
              }}
              crop="rosto"
              label={o.label}
            />
          );
        })}
      </div>
    </Group>
  );
}

function ColorPicker({
  label,
  value,
  swatches,
  optional,
  onChange,
}: {
  label: string;
  value: string;
  swatches: readonly Swatch[];
  optional: boolean;
  onChange: (hex: string) => void;
}) {
  const custom = value !== "" && !swatches.some((s) => s.hex === value);
  return (
    <Group label={label}>
      <div className="flex flex-wrap items-center gap-2">
        {optional && (
          <button
            type="button"
            aria-pressed={value === ""}
            onClick={() => onChange("")}
            className={`press rounded-md border px-3 py-1 text-xs ${
              value === ""
                ? "border-white text-pergaminho"
                : "border-pergaminho/10 text-pergaminho/60"
            }`}
          >
            Nenhum
          </button>
        )}
        {swatches.map((s) => (
          <button
            key={s.hex}
            type="button"
            title={s.label}
            aria-label={s.label}
            aria-pressed={s.hex === value}
            onClick={() => onChange(s.hex)}
            className={`press size-8 rounded-full border-2 ${
              s.hex === value ? "border-white" : "border-pergaminho/10 hover:border-pergaminho/40"
            }`}
            style={{ backgroundColor: s.hex }}
          />
        ))}
        <label
          className={`press flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${
            custom ? "border-white text-pergaminho" : "border-pergaminho/10 text-pergaminho/60"
          }`}
        >
          <input
            type="color"
            value={value || swatches[0]?.hex || "#ffffff"}
            onChange={(e) => onChange(e.target.value)}
            className="size-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
          />
          Outra cor
        </label>
      </div>
    </Group>
  );
}

function DescriptionFields({
  appearance,
  onChange,
}: {
  appearance: Appearance;
  onChange: (patch: Patch) => void;
}) {
  const short = (label: string, field: "age" | "height" | "build", placeholder: string) => (
    <label className="block">
      <span className="text-sm text-pergaminho/70">{label}</span>
      <input
        className={inputClass}
        maxLength={40}
        placeholder={placeholder}
        value={appearance[field]}
        onChange={(e) => onChange({ [field]: e.target.value })}
      />
    </label>
  );
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {short("Idade aparente", "age", "Ex.: vinte e poucos")}
        {short("Altura", "height", "Ex.: 1,72 m")}
        {short("Porte", "build", "Ex.: magra, ágil")}
      </div>
      <label className="block">
        <span className="text-sm text-pergaminho/70">Traços marcantes</span>
        <textarea
          className={inputClass}
          rows={4}
          maxLength={600}
          placeholder="Cicatrizes, tatuagens, jeito de andar, o que as pessoas notam primeiro."
          value={appearance.features}
          onChange={(e) => onChange({ features: e.target.value })}
        />
      </label>
    </div>
  );
}
