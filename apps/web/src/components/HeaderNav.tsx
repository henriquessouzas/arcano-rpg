"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/entrar/actions";
import { setMode } from "@/features/mode/actions";
import type { Mode } from "@/features/mode/model";

export interface NavItem {
  readonly href: string;
  readonly label: string;
}

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Navegação: links em linha a partir do tablet; no celular, um botão abre a lista por baixo do
 * cabeçalho. A página atual fica marcada nos dois.
 */
export function HeaderNav({
  items,
  account,
  mode,
}: {
  items: readonly NavItem[];
  account: NavItem | null;
  /** Área atual de quem entrou; null para visitantes. */
  mode: Mode | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // trocou de página: o menu fecha sozinho
  useEffect(() => setOpen(false), [pathname]);

  // passou do topo: o cabeçalho ganha fundo e sombra
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      data-scrolled={scrolled}
      className="site-header sticky top-0 z-40 border-b border-pergaminho/8 bg-breu-950/85 pt-[env(safe-area-inset-top)] backdrop-blur-md"
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="Arcano, início">
          <Sigil />
          <span className="font-display text-xl font-medium tracking-tight text-pergaminho">
            Arcano
          </span>
        </Link>

        {mode && <ModeSwitch mode={mode} className="hidden sm:flex" />}

        <nav aria-label="Principal" className="hidden flex-1 items-center gap-1 lg:flex">
          {items.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
        </nav>

        {account &&
          (account.href === "/conta" ? (
            <AccountMenu label={account.label} />
          ) : (
            <Link
              href={account.href}
              className="press ml-auto hidden rounded-md border border-pergaminho/12 px-3 py-1.5 text-sm text-pergaminho/85 transition-colors hover:border-arcano-500/60 hover:text-pergaminho lg:block"
            >
              {account.label}
            </Link>
          ))}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="menu-celular"
          className="press ml-auto flex size-10 items-center justify-center rounded-md text-pergaminho/80 active:bg-pergaminho/10 lg:hidden"
        >
          <span className="sr-only">{open ? "Fechar menu" : "Abrir menu"}</span>
          <MenuIcon open={open} />
        </button>
      </div>

      <div
        id="menu-celular"
        data-open={open}
        hidden={!open}
        className="mobile-menu border-t border-pergaminho/8 lg:hidden"
      >
        {mode && <ModeSwitch mode={mode} className="mx-auto mt-3 flex w-fit sm:hidden" />}
        <nav aria-label="Principal" className="mx-auto grid max-w-6xl gap-0.5 px-3 py-3">
          {items.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(pathname, item.href)} large />
          ))}
          {account && <NavLink item={account} active={isActive(pathname, account.href)} large />}
        </nav>
      </div>
    </header>
  );
}

function NavLink({ item, active, large }: { item: NavItem; active: boolean; large?: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`${large ? "" : "nav-link "}relative whitespace-nowrap rounded-md transition-colors ${
        large ? "px-3 py-3 text-base" : "px-3 py-1.5 text-sm"
      } ${
        active
          ? "text-pergaminho"
          : "text-pergaminho/60 hover:text-pergaminho active:bg-pergaminho/5"
      }`}
    >
      {item.label}
      {active && (
        <span
          aria-hidden
          className={`absolute bg-arcano-400 ${
            large ? "inset-y-3 left-0 w-0.5" : "inset-x-3 -bottom-[13px] h-px"
          }`}
        />
      )}
    </Link>
  );
}

/** Marca: um losango com um ponto, como um selo de lacre. */
function Sigil() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden className="text-arcano-400">
      <path
        d="M11 1.5 20.5 11 11 20.5 1.5 11Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M11 6.5 15.5 11 11 15.5 6.5 11Z" fill="currentColor" opacity="0.25" />
      <circle cx="11" cy="11" r="1.6" fill="currentColor" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
      <g
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        className="menu-icon"
        data-open={open}
      >
        <line x1="3" y1="6" x2="17" y2="6" />
        <line x1="3" y1="14" x2="17" y2="14" />
      </g>
    </svg>
  );
}

/** Menu da conta (desktop): abre por clique, fecha com Esc, clique fora ou ao trocar de página. */
function AccountMenu({ label }: { label: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "block w-full rounded px-3 py-2 text-left text-sm text-pergaminho/75 transition-colors hover:bg-pergaminho/6 hover:text-pergaminho";

  return (
    <div ref={root} className="relative ml-auto hidden lg:block">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="press flex max-w-48 items-center gap-2 rounded-md border border-pergaminho/12 px-3 py-1.5 text-sm text-pergaminho/85 transition-colors hover:border-arcano-500/60 hover:text-pergaminho"
      >
        <span className="truncate">{label}</span>
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          aria-hidden
          className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        >
          <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          className="account-menu card absolute right-0 mt-2 w-48 rounded-lg p-1 shadow-xl"
        >
          <Link role="menuitem" href="/conta" className={item}>
            Minha conta
          </Link>
          <Link role="menuitem" href="/jogador" className={item}>
            Minha área
          </Link>
          <div className="my-1 h-px bg-pergaminho/8" />
          <form action={signOut}>
            <button role="menuitem" type="submit" className={item}>
              Sair
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/** Jogar / Mestrar: troca a área do site (o papel em cada mesa não muda). */
function ModeSwitch({ mode, className = "" }: { mode: Mode; className?: string }) {
  const option = (value: Mode, label: string) => (
    <button
      type="submit"
      name="mode"
      value={value}
      aria-pressed={mode === value}
      className={`press relative rounded-[5px] px-3 py-1 text-xs font-medium transition-colors ${
        mode === value ? "bg-arcano-500 text-breu-950" : "text-pergaminho/60 hover:text-pergaminho"
      }`}
    >
      {label}
    </button>
  );
  return (
    <form
      action={setMode}
      aria-label="Área do site"
      className={`items-center gap-0.5 rounded-md border border-pergaminho/12 p-0.5 ${className}`}
    >
      {option("jogar", "Jogar")}
      {option("mestrar", "Mestrar")}
    </form>
  );
}
