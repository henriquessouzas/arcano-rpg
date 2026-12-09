import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/next-path";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSession } from "@/lib/supabase/session";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  "link-invalido": "Esse link expirou ou já foi usado. Peça um novo.",
};

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await getSession()) redirect(next);

  const error = typeof params.erro === "string" ? ERRORS[params.erro] : undefined;

  return (
    <section className="mx-auto max-w-sm py-16">
      <h1 className="font-display text-3xl">Entrar</h1>
      <p className="mt-2 text-pergaminho/70">Mandamos um link para o seu e-mail. Sem senha.</p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-sangue-400">
          {error}
        </p>
      )}
      <div className="mt-8">
        {supabaseEnv() ? (
          <SignInForm next={next} />
        ) : (
          <p className="rounded-lg border border-ouro-400/40 bg-ouro-400/10 px-3 py-2 text-sm text-ouro-400">
            Login desativado: configure NEXT_PUBLIC_SUPABASE_URL e
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
          </p>
        )}
      </div>
    </section>
  );
}
