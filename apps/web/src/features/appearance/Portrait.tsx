import type { Appearance } from "./model";
import { PORTRAIT_GRID, renderPortrait } from "./render";

/** Recortes para as miniaturas do editor (na grade de desenho): mostram de perto a parte que muda. */
export const CROPS = {
  inteiro: [0, 0, 48, 48],
  rosto: [11, 8, 26, 26],
  cabeca: [4, 0, 40, 40],
  tronco: [6, 22, 36, 26],
} as const;

export type Crop = keyof typeof CROPS;

/**
 * Retrato do personagem em SVG. Sem estado e sem efeitos: serve no servidor e no cliente.
 * O tamanho vem da classe (por exemplo `size-48`); os pixels continuam nítidos em qualquer escala.
 */
export function Portrait({
  appearance,
  name,
  className = "size-32",
  crop = "inteiro",
}: {
  appearance: Appearance;
  name?: string;
  className?: string;
  crop?: Crop;
}) {
  const { size, background, rects } = renderPortrait(appearance);
  return (
    <svg
      viewBox={CROPS[crop].map((v) => (v * size) / PORTRAIT_GRID).join(" ")}
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="crispEdges"
      role="img"
      aria-label={name ? `Retrato de ${name}` : "Retrato do personagem"}
      className={`shrink-0 rounded-xl ${className}`}
    >
      {background && <rect width={size} height={size} fill={background} />}
      {rects.map((r, i) => (
        <rect
          key={i}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          fill={r.fill}
          fillOpacity={r.opacity}
        />
      ))}
    </svg>
  );
}
