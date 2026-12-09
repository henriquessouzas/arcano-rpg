import { getMode } from "@/features/mode/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSession } from "@/lib/supabase/session";
import { HeaderNav, type NavItem } from "./HeaderNav";

const VISITOR: readonly NavItem[] = [
  { href: "/criar-personagem", label: "Criar personagem" },
  { href: "/tecnicas", label: "Técnicas" },
];

const PLAYER: readonly NavItem[] = [
  { href: "/jogador", label: "Início" },
  { href: "/personagens", label: "Personagens" },
  { href: "/campanhas", label: "Mesas" },
  { href: "/biblioteca", label: "Biblioteca" },
];

const GAME_MASTER: readonly NavItem[] = [
  { href: "/mestre", label: "Painel" },
  { href: "/campanhas", label: "Mesas" },
  { href: "/biblioteca", label: "Biblioteca" },
  { href: "/tecnicas", label: "Forja de técnicas" },
];

/** Cabeçalho do site: visitantes veem a demonstração; quem entrou vê a área escolhida. */
export async function SiteHeader() {
  const session = supabaseEnv() ? await getSession() : null;
  if (!session) {
    return (
      <HeaderNav
        items={VISITOR}
        account={supabaseEnv() ? { href: "/entrar", label: "Entrar" } : null}
        mode={null}
      />
    );
  }
  const mode = await getMode();
  return (
    <HeaderNav
      items={mode === "mestrar" ? GAME_MASTER : PLAYER}
      account={{ href: "/conta", label: session.displayName ?? "Minha conta" }}
      mode={mode}
    />
  );
}
