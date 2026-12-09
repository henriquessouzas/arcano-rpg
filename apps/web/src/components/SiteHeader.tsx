import { supabaseEnv } from "@/lib/supabase/env";
import { getSession } from "@/lib/supabase/session";
import { HeaderNav, type NavItem } from "./HeaderNav";

const PUBLIC: readonly NavItem[] = [
  { href: "/criar-personagem", label: "Criar personagem" },
  { href: "/tecnicas", label: "Técnicas" },
];

const SIGNED_IN: readonly NavItem[] = [
  { href: "/jogador", label: "Minha área" },
  { href: "/campanhas", label: "Campanhas" },
  { href: "/personagens", label: "Personagens" },
  { href: "/biblioteca", label: "Biblioteca" },
];

/** Cabeçalho do site: o que aparece depende de quem está logado. */
export async function SiteHeader() {
  const session = supabaseEnv() ? await getSession() : null;
  const items = session ? [...SIGNED_IN, ...PUBLIC] : PUBLIC;
  const account: NavItem | null = !supabaseEnv()
    ? null
    : session
      ? { href: "/conta", label: session.displayName ?? "Minha conta" }
      : { href: "/entrar", label: "Entrar" };
  return <HeaderNav items={items} account={account} />;
}
