import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSupabase } from "./server";

export interface Session {
  readonly userId: string;
  readonly email: string | undefined;
  readonly displayName: string | null;
}

/**
 * Sessão da requisição atual: token verificado localmente (getClaims) e o perfil.
 * Memorizada por requisição, então cabeçalho e página fazem uma única consulta ao banco.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createSupabase();
  if (!supabase) return null;
  const claims = (await supabase.auth.getClaims()).data?.claims;
  if (!claims) return null;

  const { data } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", claims.sub)
    .maybeSingle<{ display_name: string }>();

  return {
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : undefined,
    displayName: data?.display_name ?? null,
  };
});

/**
 * Sessão obrigatória: sem login, manda para /entrar e volta para `next` depois.
 * Devolve também o cliente do Supabase, já autenticado como o usuário.
 */
export async function requireSession(next: string) {
  const [session, supabase] = await Promise.all([getSession(), createSupabase()]);
  if (!session || !supabase) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return { session, supabase };
}
