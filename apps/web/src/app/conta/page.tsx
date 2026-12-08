import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { signOut } from "@/app/entrar/actions";
import { getSession } from "@/lib/supabase/session";
import { ProfileForm } from "./ProfileForm";

export const metadata: Metadata = { title: "Minha conta" };

export default async function ContaPage() {
  // sempre por requisição: a página depende de quem está logado
  await connection();
  const session = await getSession();
  if (!session) redirect("/entrar?next=/conta");

  return (
    <section className="mx-auto grid max-w-md gap-8 py-16">
      <header>
        <h1 className="font-display text-3xl">Minha conta</h1>
        <p className="mt-2 text-white/70">{session.email}</p>
      </header>
      {!session.displayName && (
        <p className="rounded-lg border border-ouro-400/40 bg-ouro-400/10 px-3 py-2 text-sm text-ouro-400">
          Escolha como a mesa vai te chamar.
        </p>
      )}
      <ProfileForm displayName={session.displayName ?? ""} />
      <form action={signOut}>
        <button
          type="submit"
          className="press rounded-full border border-white/15 px-5 py-2 text-sm"
        >
          Sair
        </button>
      </form>
    </section>
  );
}
