"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * Botão de envio em dois passos para ações destrutivas: o primeiro clique pede confirmação,
 * o segundo envia. Sem modal, e o foco continua no mesmo botão.
 */
export function ConfirmButton({
  children,
  confirmText,
  className = "",
}: {
  children: ReactNode;
  confirmText: string;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();

  return (
    <button
      type={armed ? "submit" : "button"}
      disabled={pending}
      onClick={() => {
        if (!armed) setArmed(true);
      }}
      onBlur={() => setArmed(false)}
      className={`press rounded-full px-3 py-1 text-xs ${
        armed ? "bg-sangue-400/20 text-sangue-400" : "text-white/60 hover:text-sangue-400"
      } ${className}`}
    >
      {armed ? confirmText : children}
    </button>
  );
}
