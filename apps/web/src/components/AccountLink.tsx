import Link from "next/link";
import { createSupabase } from "@/lib/supabase/server";

/** Link do cabeçalho: "Entrar" para visitantes, o nome do perfil para quem está logado. */
export async function AccountLink() {
  const supabase = await createSupabase();
  if (!supabase) return null;
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) {
    return (
      <Link href="/entrar" className="hover:text-white">
        Entrar
      </Link>
    );
  }
  const { data } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle<{ display_name: string }>();
  return (
    <Link href="/conta" className="text-arcano-300 hover:text-white">
      {data?.display_name ?? "Minha conta"}
    </Link>
  );
}
