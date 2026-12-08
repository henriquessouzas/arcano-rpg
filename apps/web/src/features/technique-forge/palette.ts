import { PALETTES } from "@arcano/fx";

/**
 * Cor de cada energia do ruleset de exemplo. Quando os rulesets vierem do banco,
 * a paleta passa a ser um campo da energia; até lá, energias desconhecidas usam "arcane".
 */
const BY_ENERGY: Readonly<Record<string, string>> = {
  mana: "arcane",
  ki: "fire",
  fe: "holy",
};

export function paletteForEnergy(energy: string): readonly string[] {
  return PALETTES[BY_ENERGY[energy] ?? "arcane"] ?? PALETTES.arcane!;
}
