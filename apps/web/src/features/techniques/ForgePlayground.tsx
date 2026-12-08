"use client";

import type { Ruleset } from "@arcano/rules";
import { useState } from "react";
import { newTechnique } from "./factory";
import { TechniqueEditor } from "./TechniqueEditor";

/** Forja aberta para experimentar: nada é salvo. As técnicas de verdade nascem na ficha. */
export function ForgePlayground({ ruleset }: { ruleset: Ruleset }) {
  const [technique, setTechnique] = useState(() => ({
    ...newTechnique(ruleset),
    id: "forja",
    name: "Explosão arcana",
  }));
  return <TechniqueEditor ruleset={ruleset} value={technique} onChange={setTechnique} />;
}
