export interface SupabaseEnv {
  readonly url: string;
  readonly key: string;
}

/**
 * Credenciais públicas do Supabase. Devolve null quando não configuradas:
 * o site continua funcionando, só sem login (útil no CI e em quem só quer ver a demo).
 */
export function supabaseEnv(): SupabaseEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}
