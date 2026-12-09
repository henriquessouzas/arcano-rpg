import { z } from "zod";

/** Papéis que o mestre pode dar a alguém. "mestre" é só do dono da campanha. */
export const ASSIGNABLE_ROLES = ["comestre", "jogador", "observador"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];
export type CampaignRole = "mestre" | AssignableRole;

export const ROLE_LABEL: Readonly<Record<CampaignRole, string>> = {
  mestre: "Mestre",
  comestre: "Co-mestre",
  jogador: "Jogador",
  observador: "Observador",
};

/** Mestre e co-mestre administram a campanha. */
export const isGameMaster = (role: CampaignRole | null | undefined): boolean =>
  role === "mestre" || role === "comestre";

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Use no máximo ${max} caracteres.` });

export const campaignFormSchema = z.object({
  name: text(120).min(1, { error: "Dê um nome à campanha." }),
  description: text(2000).transform((value) => value || null),
});
export type CampaignForm = z.output<typeof campaignFormSchema>;

export const inviteFormSchema = z.object({
  role: z.enum(ASSIGNABLE_ROLES, { error: "Papel inválido." }),
  /** Dias até expirar: de 1 a 30. */
  days: z.coerce.number().int().min(1).max(30).default(7),
  /** Vazio = sem limite de usos. */
  maxUses: z
    .union([z.literal(""), z.coerce.number().int().min(1).max(100)])
    .transform((value) => (value === "" ? null : value))
    .default(null),
});
export type InviteForm = z.output<typeof inviteFormSchema>;

export const roleChangeSchema = z.object({
  role: z.enum(ASSIGNABLE_ROLES, { error: "Papel inválido." }),
});

/** Converte o FormData num objeto simples para os schemas acima. */
export function formFields(form: FormData, keys: readonly string[]): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [key, String(form.get(key) ?? "")]));
}

/** Primeira mensagem de erro de cada campo, para mostrar ao lado do input. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
