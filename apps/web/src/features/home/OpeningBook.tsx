"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export interface Chapter {
  readonly href: string;
  readonly title: string;
  readonly hint: string;
}

const NUMERALS = ["I", "II", "III", "IV", "V", "VI"];
/** Tempo da abertura até trocar de página: capa (700ms) + folhas viradas em cascata. */
const OPEN_MS = 1100;

/**
 * O índice da home: um livro fechado ao lado de um sumário. Escolher um capítulo abre a capa,
 * vira algumas folhas e só então leva à página, já pré-carregada.
 */
export function OpeningBook({ chapters }: { chapters: readonly Chapter[] }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<Chapter | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const bookRef = useRef<HTMLDivElement>(null);

  // inclinação: o livro acompanha o mouse (só com mouse; o CSS suaviza o movimento)
  function tilt(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || chosen) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    bookRef.current?.style.setProperty("--ry", `${(x * 16).toFixed(2)}deg`);
    bookRef.current?.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
  }
  function untilt() {
    bookRef.current?.style.removeProperty("--ry");
    bookRef.current?.style.removeProperty("--rx");
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function open(c: Chapter, e: React.MouseEvent) {
    // nova aba, ctrl+clique etc.: deixa o link agir normalmente
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (chosen) return;
    router.prefetch(c.href);
    setChosen(c);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = window.setTimeout(() => router.push(c.href), reduce ? 250 : OPEN_MS);
  }

  return (
    <div className="grid items-center gap-12 md:grid-cols-[1fr_1.05fr] md:gap-16">
      <div
        className="book-stage order-2 md:order-1"
        data-open={chosen !== null}
        onPointerMove={tilt}
        onPointerLeave={untilt}
      >
        <div ref={bookRef} className="book" aria-hidden>
          <div className="book-pages" />
          <div className="book-leaf" style={{ "--d": "260ms" } as React.CSSProperties} />
          <div className="book-leaf" style={{ "--d": "380ms" } as React.CSSProperties} />
          <div className="book-leaf" style={{ "--d": "480ms" } as React.CSSProperties} />
          <div className="book-spread">
            <span className="font-display text-xs tracking-wide text-[#7a5a2e]">
              {chosen ? NUMERALS[chapters.indexOf(chosen)] : ""}
            </span>
            <span className="mt-2 font-display text-2xl leading-tight text-[#3a2814]">
              {chosen?.title}
            </span>
            <span className="mt-3 h-px w-10 bg-[#b08a4e]" />
          </div>
          <div className="book-cover">
            <div className="book-cover-front">
              <svg width="44" height="44" viewBox="0 0 22 22" className="text-arcano-400">
                <path
                  d="M11 1.5 20.5 11 11 20.5 1.5 11Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                />
                <path d="M11 6.5 15.5 11 11 15.5 6.5 11Z" fill="currentColor" opacity="0.3" />
                <circle cx="11" cy="11" r="1.4" fill="currentColor" />
              </svg>
              <span className="mt-5 font-display text-3xl tracking-tight text-arcano-300">
                Arcano
              </span>
              <span className="mt-1 text-[11px] tracking-[0.2em] text-arcano-500">
                LIVRO DA MESA
              </span>
            </div>
            <div className="book-cover-back" />
          </div>
        </div>
      </div>

      <nav aria-label="Capítulos" className="order-1 md:order-2">
        <p className="font-display text-sm italic text-arcano-400">Sumário</p>
        <ol className="stagger mt-4 grid">
          {chapters.map((c, i) => (
            <li key={c.href}>
              <a
                href={c.href}
                onClick={(e) => open(c, e)}
                onPointerEnter={() => router.prefetch(c.href)}
                aria-current={chosen === c ? "page" : undefined}
                className="toc-entry group grid grid-cols-[2.25rem_1fr] items-baseline border-t border-pergaminho/8 py-4"
              >
                <span className="font-display text-sm text-arcano-500">{NUMERALS[i]}</span>
                <span>
                  <span className="flex items-baseline gap-3">
                    <span className="font-display text-xl text-pergaminho sm:text-2xl">
                      {c.title}
                    </span>
                    <span className="toc-arrow ml-auto text-arcano-400" aria-hidden>
                      →
                    </span>
                  </span>
                  <span className="mt-1 block text-sm text-pergaminho/55">{c.hint}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
