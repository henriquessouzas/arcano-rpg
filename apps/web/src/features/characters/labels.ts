const KNOWN: Readonly<Record<string, string>> = { pv: "PV", pe: "PE", cd: "CD" };

/** Nome legível de um valor derivado: "pv" vira "PV", "testeDeMorte" vira "Teste de morte". */
export function derivedLabel(key: string): string {
  if (KNOWN[key]) return KNOWN[key];
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
