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

/** Paletas que o jogador pode escolher para a animação, com nome em português. */
export const PALETTE_CHOICES: readonly { key: string; label: string }[] = [
  { key: "arcane", label: "Arcano" },
  { key: "fire", label: "Fogo" },
  { key: "lava", label: "Lava" },
  { key: "ice", label: "Gelo" },
  { key: "water", label: "Água" },
  { key: "electric", label: "Raio" },
  { key: "volt", label: "Trovão dourado" },
  { key: "earth", label: "Terra" },
  { key: "stone", label: "Pedra" },
  { key: "leaf", label: "Natureza" },
  { key: "smoke", label: "Vento e fumaça" },
  { key: "holy", label: "Sagrado" },
  { key: "gold", label: "Sol" },
  { key: "heal", label: "Vital" },
  { key: "poison", label: "Veneno" },
  { key: "blood", label: "Sangue" },
  { key: "shadow", label: "Sombra" },
  { key: "night", label: "Noite" },
  { key: "bone", label: "Osso" },
  { key: "metal", label: "Metal" },
];

/** A paleta escolhida para a técnica, ou a da energia principal. */
export function paletteForTechnique(t: { palette?: string; energy: string }): readonly string[] {
  return (t.palette && PALETTES[t.palette]) || paletteForEnergy(t.energy);
}
