import type { RulesetInput } from "../src/ruleset/schema";

/**
 * Regras do sistema Arcano, a partir do Manual do Jogador.
 * É o ponto de partida de toda mesa nova: o mestre copia e ajusta o que quiser
 * (ranks, pontos, fórmulas, energias, perícias). Só números de regra, sem lore.
 */
export const rulesetArcano: RulesetInput = {
  id: "arcano",
  name: "Arcano",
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
    testeDeMorte: "max(bonus(CON), bonus(VON))",
  },

  energies: [
    { key: "arcana", name: "Arcana", keyAttribute: "INT" },
    { key: "elemental", name: "Elemental", keyAttribute: "PER" },
    { key: "divina", name: "Divina", keyAttribute: "VON" },
    { key: "vital", name: "Vital (Ki)", keyAttribute: "CON" },
    { key: "eterea", name: "Etérea", keyAttribute: "VON" },
  ],
  energyPool: "2 * keyAttribute + rank.energyBonus",
  compatibility: {
    arcana: { elemental: 3, divina: 3, vital: 3, eterea: 3 },
    elemental: { vital: 4, divina: 2 },
  },
  maxAffinities: 2,

  ranks: [
    {
      key: "iniciante",
      name: "Iniciante",
      attributePoints: 0,
      pvBonus: 0,
      energyBonus: 20,
      relics: 1,
      spirits: 0,
    },
    {
      key: "intermediario",
      name: "Intermediário",
      attributePoints: 20,
      pvBonus: 20,
      energyBonus: 40,
      relics: 2,
      spirits: 1,
    },
    {
      key: "avancado",
      name: "Avançado",
      attributePoints: 25,
      pvBonus: 50,
      energyBonus: 80,
      relics: 3,
      spirits: 1,
    },
    {
      key: "santo",
      name: "Santo",
      attributePoints: 30,
      pvBonus: 90,
      energyBonus: 130,
      relics: 3,
      spirits: 2,
    },
    {
      key: "rei",
      name: "Rei",
      attributePoints: 35,
      pvBonus: 140,
      energyBonus: 200,
      relics: 4,
      spirits: 2,
    },
    {
      key: "imperador",
      name: "Imperador",
      attributePoints: 40,
      pvBonus: 200,
      energyBonus: 280,
      relics: 4,
      spirits: 3,
    },
    {
      key: "semiTranscendente",
      name: "Semi-transcendente",
      attributePoints: 45,
      pvBonus: 270,
      energyBonus: 370,
      relics: 5,
      spirits: 3,
    },
    // Transcendente é regra narrativa: repete os números do rank anterior até o mestre decidir.
    {
      key: "transcendente",
      name: "Transcendente",
      attributePoints: 0,
      pvBonus: 270,
      energyBonus: 370,
      relics: 5,
      spirits: 3,
    },
  ],

  // Conjunto inicial; o Manual tem cerca de 120 perícias em 7 grupos, que o mestre completa no editor.
  skills: [
    { key: "atletismo", name: "Atletismo", group: "Físico" },
    { key: "acrobacia", name: "Acrobacia", group: "Físico" },
    { key: "resistencia", name: "Resistência", group: "Físico" },
    { key: "furtividade", name: "Furtividade", group: "Físico" },
    { key: "rastreio", name: "Rastreio", group: "Exploração" },
    { key: "sobrevivencia", name: "Sobrevivência", group: "Exploração" },
    { key: "investigacao", name: "Investigação", group: "Exploração" },
    { key: "persuasao", name: "Persuasão", group: "Social" },
    { key: "enganacao", name: "Enganação", group: "Social" },
    { key: "intimidacao", name: "Intimidação", group: "Social" },
    { key: "leituraCorporal", name: "Leitura Corporal", group: "Social" },
    { key: "historia", name: "História", group: "Conhecimento" },
    { key: "religiao", name: "Religião", group: "Conhecimento" },
    { key: "reliquias", name: "Relíquias", group: "Conhecimento" },
    { key: "controle", name: "Controle de Energia", group: "Energias" },
    { key: "sentirEnergia", name: "Sentir Energia", group: "Energias" },
    { key: "forja", name: "Forja", group: "Ofícios" },
    { key: "alquimia", name: "Alquimia", group: "Ofícios" },
    { key: "armasLeves", name: "Armas Leves", group: "Combate" },
    { key: "armasPesadas", name: "Armas Pesadas", group: "Combate" },
    { key: "armasDistancia", name: "Armas à Distância", group: "Combate" },
  ],
  skillMastery: { treinado: 2, avancado: 4, mestre: 6 },

  creation: {
    points: 150,
    racialAttributeMax: 20,
    skills: { avancado: 2, treinado: 4 },
    equipmentCost: { raro: 10, epico: 20, lendario: 30 },
    forbiddenRarities: ["mitico", "transcendente"],
  },

  techniqueBudget: {
    iniciante: { dice: "2d8", cost: 10, cooldown: 0 },
    intermediario: { dice: "3d8", cost: 20, cooldown: 1 },
    avancado: { dice: "5d8", cost: 35, cooldown: 2 },
    santo: { dice: "7d8", cost: 55, cooldown: 3 },
    rei: { dice: "10d8", cost: 80, cooldown: 3 },
    imperador: { dice: "13d8", cost: 110, cooldown: 4 },
    semiTranscendente: { dice: "16d8", cost: 150, cooldown: 4 },
  },

  techniqueRules: {
    adjustments: {
      areaDice: 1,
      areaCostMultiplier: 1.5,
      controlDice: 1,
      controlCost: 5,
      bonusActionDice: 1,
      noCooldownCostMultiplier: 1.25,
      preparationDice: 1,
      synthesisDice: 1,
      damageOverTimeFraction: 0.5,
      damageOverTimeTurns: 3,
    },
    supreme: { diceMultiplier: 2, costMultiplier: 3, perCharacter: 1 },
    synthesis: {
      minStars: 4,
      neutralStars: 3,
      unstableCostMultiplier: 1.25,
      unstableDc: { "2": 13, "1": 16 },
    },
    learning: {
      dc: {
        iniciante: 12,
        intermediario: 15,
        avancado: 18,
        santo: 21,
        rei: 24,
        imperador: 24,
        semiTranscendente: 24,
        transcendente: 24,
      },
      customDcBonus: 3,
      progress: 3,
      progressOtherAffinity: 5,
    },
    aboveRank: { maxRanks: 1, costMultiplier: 2, risk: "1d4: no 1, Exaustão 2" },
  },

  stacking: {
    damagePercentCap: 100,
    damageReductionCap: { padrao: 50, avancado: 60, santo: 60, rei: 75 },
  },

  difficulty: { facil: 10, moderada: 13, dificil: 16, muitoDificil: 19, heroica: 22, lendaria: 25 },
};
