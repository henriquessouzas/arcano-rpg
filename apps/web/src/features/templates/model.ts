import type { WizardDraft } from "../character-wizard/state";
import { fromStoredChoices } from "../characters/schema";

/** Um modelo de personagem da mesa, como a tela usa. */
export interface CharacterTemplate {
  readonly id: string;
  readonly campaignId: string;
  readonly name: string;
  readonly summary: string;
  readonly draft: WizardDraft;
}

export interface TemplateRow {
  id: string;
  campaign_id: string;
  name: string;
  summary: string;
  choices: unknown;
}

/**
 * O modelo vira o rascunho inicial do assistente. As escolhas usam o mesmo JSON da ficha;
 * um modelo malformado vira um rascunho vazio com o nome do modelo, sem quebrar a tela.
 */
export function toTemplate(row: TemplateRow, fallbackRank: string): CharacterTemplate {
  const { choices, story, appearance } = fromStoredChoices(row.choices, fallbackRank);
  return {
    id: row.id,
    campaignId: row.campaign_id,
    name: row.name,
    summary: row.summary,
    draft: { name: row.name, story, appearance, choices },
  };
}

/** Resumo curto do modelo a partir da ficha: o conceito, cortado no limite da coluna. */
export function summaryFromConcept(concept: string): string {
  const text = concept.trim().replace(/\s+/g, " ");
  return text.length <= 280 ? text : `${text.slice(0, 279)}…`;
}
