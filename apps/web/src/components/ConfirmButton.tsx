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
      // Sempre "button": trocar o type no clique faria o navegador já enviar no primeiro clique,
      // porque o React aplica a mudança antes da ação padrão. O envio é feito à mão no segundo.
      type="button"
      disabled={pending}
      onClick={(e) => {
        if (!armed) {
          setArmed(true);
          return;
        }
        e.currentTarget.form?.requestSubmit();
      }}
      onBlur={() => setArmed(false)}
      className={`press rounded-full px-3 py-1 text-xs ${
        armed ? "bg-sangue-400/20 text-sangue-400" : "text-pergaminho/60 hover:text-sangue-400"
      } ${className}`}
    >
      {armed ? confirmText : children}
    </button>
  );
}
