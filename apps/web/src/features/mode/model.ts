/** As duas áreas do site. O papel de verdade é por mesa; a área só decide o que aparece primeiro. */
export const MODES = ["jogar", "mestrar"] as const;
export type Mode = (typeof MODES)[number];

export const MODE_COOKIE = "modo";
export const MODE_HOME: Readonly<Record<Mode, string>> = { jogar: "/jogador", mestrar: "/mestre" };

export function parseMode(value: string | undefined): Mode {
  return value === "mestrar" ? "mestrar" : "jogar";
}

/** Extrai o código de um convite colado como link completo, caminho ou só o código. */
export function inviteCodeFrom(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const match = text.match(/convite\/([A-Za-z0-9_-]+)/);
  const code = match ? match[1]! : text;
  return /^[A-Za-z0-9_-]{4,64}$/.test(code) ? code : null;
}
