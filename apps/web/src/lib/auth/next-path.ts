/**
 * Destino depois do login. Só aceita caminhos internos ("/conta", "/tecnicas?x=1"),
 * para que um link de login não possa mandar o usuário para outro site.
 */
export function safeNextPath(value: unknown, fallback = "/conta"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
