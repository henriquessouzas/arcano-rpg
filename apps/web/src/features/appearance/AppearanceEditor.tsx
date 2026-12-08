"use client";

import { useState, type ReactNode } from "react";
import { inputClass } from "@/components/form";
import {
  ACCENT_COLORS,
  ACCESSORIES,
  BACKGROUND_COLORS,
  BACKGROUNDS,
  BEARD_STYLES,
  DEFAULT_APPEARANCE,
  EYE_COLORS,
  EYE_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  MARKS,
  MOUTH_STYLES,
  OUTFIT_COLORS,
  OUTFITS,
  randomAppearance,
  SKIN_TONES,
  type Appearance,
  type Swatch,
} from "./model";
import { Portrait } from "./Portrait";

type Patch = Partial<Appearance>;

const TABS = [
  { key: "rosto", title: "Rosto" },
  { key: "cabelo", title: "Cabelo" },
  { key: "roupa", title: "Roupa" },
  { key: "fundo", title: "Fundo e brilho" },
  { key: "descricao", title: "Descrição" },
] as const;

type Tab = (typeof TABS)[number]["key"];

export interface AppearanceEditorProps {
  readonly appearance: Appearance;
  readonly onChange: (patch: Patch) => void;
  readonly name?: string;
  /** Cores de brilho sugeridas, normalmente uma por energia do sistema. */
  readonly glowSwatches?: readonly Swatch[];
}

/**
 * Editor do visual: o retrato grande mostra o resultado, e cada opção de estilo
 * aparece como uma miniatura do próprio personagem com aquela escolha.
 */
export function AppearanceEditor({
  appearance,
  onChange,
  name,
  glowSwatches = [],
}: AppearanceEditorProps) {
  const [tab, setTab] = useState<Tab>("rosto");
  const styles = <K extends keyof Appearance>(
    label: string,
    field: K,
    list: readonly { key: Appearance[K]; label: string }[],
  ) => (
    <StylePicker
      label={label}
      appearance={appearance}
      field={field}
      options={list}
      onChange={onChange}
    />
  );
  const colors = (label: string, field: keyof Appearance, swatches: readonly Swatch[]) => (
    <ColorPicker
      label={label}
      value={appearance[field] as string}
      swatches={swatches}
      onChange={(hex) => onChange({ [field]: hex })}
    />
  );

  return (
    <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
      <div className="grid h-fit justify-items-center gap-3 md:sticky md:top-6">
        <Portrait appearance={appearance} name={name} className="size-56" />
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="press rounded-full border border-white/15 px-4 py-1.5 text-sm hover:border-arcano-400"
            onClick={() => onChange(randomAppearance(Date.now(), appearance))}
          >
            Sortear visual
          </button>
          <button
            type="button"
            className="press rounded-full px-4 py-1.5 text-sm text-white/60 hover:text-white"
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

      <div className="min-w-0">
        <div role="tablist" aria-label="Partes da aparência" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`press rounded-full border px-3 py-1 text-sm ${
                tab === t.key
                  ? "border-arcano-400 bg-arcano-500/20 text-white"
                  : "border-white/10 text-white/60 hover:text-white"
              }`}
            >
              {t.title}
            </button>
          ))}
        </div>

        <div role="tabpanel" className="mt-5 grid gap-6">
          {tab === "rosto" && (
            <>
              {colors("Tom de pele", "skin", SKIN_TONES)}
              {styles("Olhos", "eyes", EYE_STYLES)}
              {colors("Cor dos olhos", "eyeColor", EYE_COLORS)}
              {styles("Boca", "mouth", MOUTH_STYLES)}
              {styles("Marcas", "marks", MARKS)}
            </>
          )}
          {tab === "cabelo" && (
            <>
              {styles("Corte", "hair", HAIR_STYLES)}
              {colors("Cor do cabelo", "hairColor", HAIR_COLORS)}
              {styles("Barba", "beard", BEARD_STYLES)}
            </>
          )}
          {tab === "roupa" && (
            <>
              {styles("Traje", "outfit", OUTFITS)}
              {colors("Cor do traje", "outfitColor", OUTFIT_COLORS)}
              {styles("Acessório", "accessory", ACCESSORIES)}
              {colors("Detalhes (metal, bordados, cachecol)", "accentColor", ACCENT_COLORS)}
            </>
          )}
          {tab === "fundo" && (
            <>
              {styles("Fundo", "background", BACKGROUNDS)}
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
    <fieldset>
      <legend className="text-sm text-white/70">{label}</legend>
      <div className="mt-2">{children}</div>
    </fieldset>
  );
}

function StylePicker<K extends keyof Appearance>({
  label,
  appearance,
  field,
  options,
  onChange,
}: {
  label: string;
  appearance: Appearance;
  field: K;
  options: readonly { key: Appearance[K]; label: string }[];
  onChange: (patch: Patch) => void;
}) {
  return (
    <Group label={label}>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const selected = appearance[field] === o.key;
          return (
            <button
              key={String(o.key)}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange({ [field]: o.key } as Patch)}
              className={`press grid w-20 justify-items-center gap-1 rounded-xl border p-1.5 text-xs ${
                selected
                  ? "border-arcano-400 bg-arcano-500/15 text-white"
                  : "border-white/10 text-white/60 hover:border-white/30 hover:text-white"
              }`}
            >
              <Portrait
                appearance={{ ...appearance, [field]: o.key }}
                className="size-16 rounded-lg"
              />
              {o.label}
            </button>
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
  onChange,
}: {
  label: string;
  value: string;
  swatches: readonly Swatch[];
  onChange: (hex: string) => void;
}) {
  const custom = !swatches.some((s) => s.hex === value);
  return (
    <Group label={label}>
      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((s) => (
          <button
            key={s.hex}
            type="button"
            title={s.label}
            aria-label={s.label}
            aria-pressed={s.hex === value}
            onClick={() => onChange(s.hex)}
            className={`press size-8 rounded-full border-2 ${
              s.hex === value ? "border-white" : "border-white/10 hover:border-white/40"
            }`}
            style={{ backgroundColor: s.hex }}
          />
        ))}
        <label
          className={`press flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${
            custom ? "border-white text-white" : "border-white/10 text-white/60"
          }`}
        >
          <input
            type="color"
            value={value}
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
      <span className="text-sm text-white/70">{label}</span>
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
        <span className="text-sm text-white/70">Traços marcantes</span>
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
