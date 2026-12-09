/** Hora do dia e clima da sala (o mestre escolhe; ligados ao tempo dentro do jogo). */

export const TIMES = [
  { key: "amanhecer", label: "Amanhecer" },
  { key: "dia", label: "Dia" },
  { key: "entardecer", label: "Entardecer" },
  { key: "noite", label: "Noite" },
] as const;
export type TimeOfDay = (typeof TIMES)[number]["key"];

export const WEATHERS = [
  { key: "limpo", label: "Limpo" },
  { key: "chuva", label: "Chuva" },
  { key: "neve", label: "Neve" },
  { key: "neblina", label: "Neblina" },
  { key: "tempestade", label: "Tempestade" },
] as const;
export type Weather = (typeof WEATHERS)[number]["key"];

export const isTimeOfDay = (v: unknown): v is TimeOfDay => TIMES.some((t) => t.key === v);
export const isWeather = (v: unknown): v is Weather => WEATHERS.some((w) => w.key === v);

export interface Sky {
  /** Cor do céu (janelas e horizonte). */
  readonly sky: string;
  readonly skyLow: string;
  /** Véu sobre a cena: cor e opacidade. */
  readonly tint: string;
  readonly tintAlpha: number;
  /** Quanto as luzes aparecem (0 a 1). */
  readonly glow: number;
}

const SKIES: Record<TimeOfDay, Sky> = {
  amanhecer: { sky: "#f2a07a", skyLow: "#ffd9a0", tint: "#ff9a70", tintAlpha: 0.12, glow: 0.25 },
  dia: { sky: "#7ec4f0", skyLow: "#c8ecff", tint: "#ffffff", tintAlpha: 0, glow: 0 },
  entardecer: { sky: "#c0507a", skyLow: "#ff9a50", tint: "#ff7040", tintAlpha: 0.18, glow: 0.5 },
  noite: { sky: "#121633", skyLow: "#2a2f5a", tint: "#0a0d2a", tintAlpha: 0.55, glow: 1 },
};

/** Céu de uma hora, escurecido pelo clima. */
export function skyOf(time: TimeOfDay, weather: Weather, outdoor: boolean): Sky {
  const base = SKIES[time];
  const cloudy = weather === "chuva" || weather === "tempestade" || weather === "neblina";
  const extra = cloudy ? 0.12 : 0;
  // dentro de casa a escuridão da noite pesa menos: as luminárias estão acesas
  const indoor = outdoor ? 1 : 0.6;
  return {
    ...base,
    sky: cloudy ? "#5a6070" : base.sky,
    skyLow: cloudy ? "#7a8090" : base.skyLow,
    tintAlpha: Math.min(0.75, (base.tintAlpha + extra) * indoor),
    glow: Math.max(base.glow, cloudy ? 0.35 : 0),
  };
}
