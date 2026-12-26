import type { LowestSeen, Oferta } from "../tipos";

/** Menor preço visto depois de uma comparação; empate renova a data. */
export function updateLowestSeen(
  anterior: LowestSeen | null | undefined,
  melhor: Oferta | undefined,
  agora: number,
): LowestSeen | null {
  if (!melhor) return anterior ?? null;
  if (anterior && melhor.preco > anterior.preco) return anterior;
  return { loja: melhor.loja, preco: melhor.preco, em: agora, desde: anterior?.desde ?? agora };
}
