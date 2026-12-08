import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { signOut } from "@/app/entrar/actions";
import { createSupabase } from "@/lib/supabase/server";
import { ProfileForm } from "./ProfileForm";

export const metadata: Metadata = { title: "Minha conta" };

export default async function ContaPage() {
  // sempre por requisição: a página depende de quem está logado
  await connection();
  const supabase = await createSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) redirect("/entrar?next=/conta");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle<{ display_name: string }>();

  return (
    <section className="mx-auto grid max-w-md gap-8 py-16">
      <header>
        <h1 className="font-display text-3xl">Minha conta</h1>
        <p className="mt-2 text-white/70">{user.email}</p>
      </header>
      {!profile && (
        <p className="rounded-lg border border-ouro-400/40 bg-ouro-400/10 px-3 py-2 text-sm text-ouro-400">
          Escolha como a mesa vai te chamar.
        </p>
      )}
      <ProfileForm displayName={profile?.display_name ?? ""} />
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
