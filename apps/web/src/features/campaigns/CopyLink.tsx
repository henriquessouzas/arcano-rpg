"use client";

import { useState } from "react";

/** Copia o link completo do convite (a origem vem do navegador, então serve em qualquer domínio). */
export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(`${window.location.origin}${path}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="press rounded-md border border-pergaminho/15 px-3 py-1 text-xs hover:border-pergaminho/30"
    >
      <span aria-live="polite">{copied ? "Copiado" : "Copiar link"}</span>
    </button>
  );
}
