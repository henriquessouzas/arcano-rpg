import { PALETTES } from "@arcano/fx";

/**
 * Cor padrão de cada energia do Arcano. Energias criadas pelo mestre usam "arcane"
 * até a paleta virar um campo editável da energia.
 */
const BY_ENERGY: Readonly<Record<string, string>> = {
  arcana: "arcane",
  elemental: "fire",
  divina: "holy",
  vital: "heal",
  eterea: "night",
};

export function paletteForEnergy(energy: string): readonly string[] {
  return PALETTES[BY_ENERGY[energy] ?? "arcane"] ?? PALETTES.arcane!;
}
