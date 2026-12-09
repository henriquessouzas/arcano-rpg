import type { ReactNode } from "react";

/** Cada página chega subindo um pouco, como uma folha que assenta (ver .page-enter). */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
