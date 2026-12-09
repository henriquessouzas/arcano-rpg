import type { Character } from "../characters/queries";

/** Em que passo o jogador está, a partir da ficha dele mais adiantada nesta mesa. */
export function pathStep(mine: readonly Character[]): { step: number; hint: string } {
  const has = (s: Character["status"]) => mine.find((c) => c.status === s);
  if (has("aprovado")) return { step: 3, hint: "Sua ficha está aprovada. Bom jogo!" };
  const fix = has("ajustes");
  if (fix) return { step: 1, hint: `O mestre pediu ajustes em ${fix.name}. Veja a nota na ficha.` };
  if (has("pendente")) return { step: 2, hint: "Ficha enviada. Agora é com o mestre." };
  if (has("rascunho")) return { step: 1, hint: "Termine a ficha e envie para o mestre." };
  return { step: 0, hint: "Comece criando seu personagem nesta mesa." };
}
