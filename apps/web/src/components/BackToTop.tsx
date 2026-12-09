"use client";

import { useEffect, useState } from "react";

/** Aparece depois de rolar quase duas telas; leva de volta ao topo. */
export function BackToTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      setShow(window.scrollY > window.innerHeight * 1.6);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={() => {
        window.scrollTo({ top: 0 }); // suave pelo scroll-behavior do html, se o sistema permitir
        document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
      }}
      data-show={show}
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      className="back-to-top press fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex size-11 items-center justify-center rounded-full border border-pergaminho/15 bg-breu-900/90 text-pergaminho/80 shadow-lg backdrop-blur hover:border-arcano-500/60 hover:text-pergaminho sm:right-6 sm:bottom-6"
    >
      <span className="sr-only">Voltar ao topo</span>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
        <path
          d="M8 13V3M3.5 7.5 8 3l4.5 4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
