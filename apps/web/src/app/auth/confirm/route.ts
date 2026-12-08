import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/next-path";
import { createSupabase } from "@/lib/supabase/server";

/** Destino do link do e-mail: troca o token por uma sessão e segue para a página pedida. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNextPath(url.searchParams.get("next"));
  const supabase = await createSupabase();

  if (supabase) {
    const code = url.searchParams.get("code");
    const tokenHash = url.searchParams.get("token_hash");
    const type = url.searchParams.get("type") as EmailOtpType | null;

    const { error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : tokenHash && type
        ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
        : { error: new Error("sem token") };

    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }

  const back = new URL("/entrar", url.origin);
  back.searchParams.set("erro", "link-invalido");
  back.searchParams.set("next", next);
  return NextResponse.redirect(back);
}
