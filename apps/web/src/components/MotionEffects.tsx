"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Efeitos que valem para o site todo, sem mexer em cada página:
 * - luz que segue o ponteiro nos cartões (.card.lift), só com mouse;
 * - elementos com data-reveal aparecem ao entrar na tela.
 */
export function MotionEffects() {
  const pathname = usePathname();

  // luz dos cartões: a posição vai no próprio cartão, não num ancestral (não recalcula a página)
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.<HTMLElement>(".card.lift");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);

  // aparecer ao rolar: o que já está na tela aparece direto, sem piscar
  useEffect(() => {
    const items = [...document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-shown])")];
    if (items.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.shown = "";
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    for (const el of items) {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.9) el.dataset.shown = "";
      else io.observe(el);
    }
    document.documentElement.dataset.reveal = "on";
    return () => io.disconnect();
  }, [pathname]);

  return null;
}
