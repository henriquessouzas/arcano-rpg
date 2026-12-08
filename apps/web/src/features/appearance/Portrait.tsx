import type { Appearance } from "./model";
import { renderPortrait } from "./portrait";

/**
 * Retrato do personagem em SVG. Sem estado e sem efeitos: serve no servidor e no cliente.
 * O tamanho vem da classe (por exemplo `size-48`); os pixels continuam nítidos em qualquer escala.
 */
export function Portrait({
  appearance,
  name,
  className = "size-32",
}: {
  appearance: Appearance;
  name?: string;
  className?: string;
}) {
  const { size, background, rects } = renderPortrait(appearance);
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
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
