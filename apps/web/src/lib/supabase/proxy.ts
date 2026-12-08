import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "./env";

/** Renova o token de sessão a cada requisição e devolve a resposta com os cookies novos. */
export async function refreshSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const env = supabaseEnv();
  if (!env) return response;

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet, headers) {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers ?? {}))
          response.headers.set(name, value);
      },
    },
  });

  // getClaims confere a assinatura do token com a chave pública do projeto (JWKS, em cache),
  // sem ida ao servidor a cada requisição, e renova a sessão quando o token expira.
  // Nunca use getSession aqui: ela não valida o token.
  await supabase.auth.getClaims();
  return response;
}
