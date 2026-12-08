import {
  withTechniqueDefaults,
  type Condition,
  type Ruleset,
  type Technique,
  type TechniqueInput,
} from "@arcano/rules";

export const KIND_LABEL: Readonly<Record<Technique["kind"], string>> = {
  ataque: "Ataque",
  controle: "Controle",
  suporte: "Suporte",
  defesa: "Defesa",
  utilidade: "Utilidade",
};

export const KIND_HINT: Readonly<Record<Technique["kind"], string>> = {
  ataque: "Dano direto em um alvo ou numa área.",
  controle: "Prende, atrasa, empurra: o alvo sempre tem teste.",
  suporte: "Cura, fortalece, prepara o próximo golpe.",
  defesa: "Escudos, redução de dano, reações.",
  utilidade: "Movimento, sentidos, truques fora do combate.",
};

export const ACTION_LABEL: Readonly<Record<Technique["action"], string>> = {
  acao: "Ação",
  bonus: "Ação bônus",
  reacao: "Reação",
};

export const REACH_LABEL: Readonly<Record<Technique["reach"], string>> = {
  corpo: "Corpo a corpo",
  distancia: "À distância",
  area: "Área",
};

export const SHAPE_LABEL: Readonly<Record<Technique["areaShape"], string>> = {
  circulo: "círculo",
  cone: "cone",
  linha: "linha",
};

export const CONDITION_LABEL: Readonly<Record<Condition, string>> = {
  preso: "Preso",
  lento: "Lento",
  empurrado: "Empurrado",
  derrubado: "Derrubado",
  atordoado: "Atordoado",
  cego: "Cego",
  silenciado: "Silenciado",
  enfraquecido: "Enfraquecido",
};

export const STATUS_LABEL: Readonly<Record<Technique["status"], string>> = {
  dominada: "Dominada",
  aprendendo: "Aprendendo",
  teoria: "Teoria",
};

const nameOf = (list: readonly { key: string; name: string }[], key: string | undefined) =>
  key ? (list.find((x) => x.key === key)?.name ?? key) : undefined;

/** "Elemental + Vital (Ki)" para síntese, ou só o nome da energia. */
export function energyText(ruleset: Ruleset, input: TechniqueInput): string {
  const t = withTechniqueDefaults(input);
  const main = nameOf(ruleset.energies, t.energy) ?? t.energy;
  const second = nameOf(ruleset.energies, t.synthesisWith);
  return second ? `${main} + ${second}` : main;
}

/** "À distância, 18 m" · "Área: cone de 6 m" · "Corpo a corpo". */
export function reachText(input: TechniqueInput): string {
  const t = withTechniqueDefaults(input);
  if (t.reach === "corpo") return REACH_LABEL.corpo;
  if (t.reach === "area") return `Área: ${SHAPE_LABEL[t.areaShape]} de ${t.range} m`;
  return `${REACH_LABEL.distancia}, ${t.range} m`;
}

/**
 * O que a técnica faz, em uma linha: dano, cura, dano contínuo, condições e bônus.
 * Ex.: "3d8 + bônus de PER · 1d6 por turno (3 turnos) · Lento (teste de CON)".
 */
export function effectText(ruleset: Ruleset, input: TechniqueInput): string {
  const t = withTechniqueDefaults(input);
  const attr = nameOf(ruleset.attributes, t.attribute);
  const bonus = attr ? ` + bônus de ${t.attribute}` : "";
  const parts: string[] = [];
  if (t.damage) parts.push(`${t.damage}${bonus} de dano`);
  if (t.healing) parts.push(`cura ${t.healing}${bonus}`);
  if (t.damageOverTime && t.damageOverTimeTurns > 0) {
    const turns = t.damageOverTimeTurns === 1 ? "1 turno" : `${t.damageOverTimeTurns} turnos`;
    parts.push(`${t.damageOverTime} por turno (${turns})`);
  }
  if (t.conditions.length > 0) {
    const save = t.save ? ` (teste de ${t.save})` : "";
    parts.push(`${t.conditions.map((c) => CONDITION_LABEL[c]).join(", ")}${save}`);
  }
  if (t.percent > 0) {
    const word = t.kind === "defesa" ? "redução de dano" : "bônus";
    parts.push(`${t.percent}% de ${word}`);
  }
  if (t.durationTurns > 0) {
    parts.push(t.durationTurns === 1 ? "dura 1 turno" : `dura ${t.durationTurns} turnos`);
  }
  return parts.length > 0 ? parts.join(" · ") : "Sem efeito mecânico descrito";
}

/** "Custo 20 · recarga 1" (ou "sem recarga"). */
export function costText(input: TechniqueInput): string {
  const t = withTechniqueDefaults(input);
  const cooldown = t.cooldown === 0 ? "sem recarga" : `recarga ${t.cooldown}`;
  return `Custo ${t.cost} · ${cooldown}`;
}
