import type { RulesetInput } from "../src/ruleset/schema.js";

/**
 * Ruleset fictício para testes e demonstração.
 * Não representa o sistema de nenhuma mesa: as regras reais ficam no banco de dados.
 */
export const rulesetExemplo: RulesetInput = {
  id: "exemplo",
  name: "Sistema de exemplo",
  version: "1.0.0",

  attributes: [
    { key: "FOR", name: "Força" },
    { key: "AGI", name: "Agilidade" },
    { key: "CON", name: "Constituição" },
    { key: "INT", name: "Inteligência" },
    { key: "PER", name: "Percepção" },
    { key: "VON", name: "Vontade" },
    { key: "CAR", name: "Carisma" },
  ],
  attributeMax: 200,
  bonus: "floor(value / 10) - 1",
  lowAttribute: { below: 10, effect: "desvantagem" },

  derived: {
    pv: "40 + 2 * CON + rank.pvBonus",
    defesa: "10 + bonus(AGI) + armor",
    deslocamento: "8 + bonus(AGI)",
    iniciativa: "bonus(AGI)",
  },

  energies: [
    { key: "mana", name: "Mana", keyAttribute: "INT" },
    { key: "ki", name: "Ki", keyAttribute: "CON" },
    { key: "fe", name: "Fé", keyAttribute: "VON" },
  ],
  energyPool: "2 * keyAttribute + rank.energyBonus",
  compatibility: {
    mana: { ki: 3, fe: 4 },
    ki: { fe: 2 },
  },
  maxAffinities: 2,

  ranks: [
    { key: "novato", name: "Novato", attributePoints: 0, pvBonus: 0, energyBonus: 20 },
    { key: "veterano", name: "Veterano", attributePoints: 20, pvBonus: 20, energyBonus: 40 },
    { key: "mestre", name: "Mestre", attributePoints: 25, pvBonus: 50, energyBonus: 80 },
  ],

  skills: [
    { key: "atletismo", name: "Atletismo", group: "Físico" },
    { key: "furtividade", name: "Furtividade", group: "Físico" },
    { key: "historia", name: "História", group: "Conhecimento" },
    { key: "persuasao", name: "Persuasão", group: "Social" },
    { key: "intimidacao", name: "Intimidação", group: "Social" },
    { key: "rastreio", name: "Rastreio", group: "Exploração" },
    { key: "controleMana", name: "Controle de Mana", group: "Energias" },
  ],
  skillMastery: { treinado: 2, avancado: 4, mestre: 6 },

  creation: {
    points: 150,
    racialAttributeMax: 20,
    skills: { avancado: 2, treinado: 4 },
    equipmentCost: { raro: 10, epico: 20, lendario: 30 },
    forbiddenRarities: ["mitico"],
  },

  techniqueBudget: {
    novato: { dice: "2d8", cost: 10 },
    veterano: { dice: "3d8", cost: 20 },
    mestre: { dice: "5d8", cost: 35 },
  },

  stacking: { damagePercentCap: 100, damageReductionCap: { padrao: 50 } },

  difficulty: { facil: 10, moderada: 13, dificil: 16, muitoDificil: 19 },
};
