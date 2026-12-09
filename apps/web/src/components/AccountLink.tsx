import Link from "next/link";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSession } from "@/lib/supabase/session";

/** Link do cabeçalho: "Entrar" para visitantes, o nome do perfil para quem está logado. */
export async function AccountLink() {
  if (!supabaseEnv()) return null;
  const session = await getSession();
  if (!session) {
    return (
      <Link href="/entrar" className="hover:text-white">
        Entrar
      </Link>
    );
  }
  return (
    <>
      <Link href="/jogador" className="hover:text-white">
        Minha área
      </Link>
      <Link href="/biblioteca" className="hover:text-white">
        Biblioteca
      </Link>
      <Link href="/campanhas" className="hover:text-white">
        Campanhas
      </Link>
      <Link href="/personagens" className="hover:text-white">
        Personagens
      </Link>
      <Link href="/conta" className="text-arcano-300 hover:text-white">
        {session.displayName ?? "Minha conta"}
      </Link>
    </>
  );
}
