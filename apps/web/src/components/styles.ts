// Classes compartilhadas dos formulários. Ficam fora de form.tsx ("use client") porque
// constantes importadas de um módulo de cliente chegam às páginas do servidor como
// referências de cliente, não como texto, e a classe sai quebrada.

export const inputClass =
  "mt-1 w-full rounded-lg border border-pergaminho/15 bg-breu-950 px-3 py-2 outline-none focus:border-arcano-400";

export const buttonPrimary =
  "press rounded-md bg-arcano-500 text-breu-950 px-5 py-2 text-sm font-medium hover:bg-arcano-400 disabled:opacity-50";

export const buttonGhost =
  "press rounded-md border border-pergaminho/15 px-5 py-2 text-sm hover:border-pergaminho/30 disabled:opacity-50";
