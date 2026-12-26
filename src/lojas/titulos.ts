// Palavras que só indicam edição/versão do mesmo jogo. Um candidato que é
// "<título> + só essas palavras" conta como o mesmo jogo (ex.: "Ultimate Edition").
const PALAVRAS_EDICAO = new Set([
  "edition", "edicao", "standard", "deluxe", "ultimate", "gold", "complete",
  "goty", "game", "of", "the", "year", "definitive", "premium", "digital",
  "enhanced", "pc", "steam", "padrao", "completa", "definitiva",
]);

export function normalizar(titulo: string): string {
  return titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[™®©]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Nome como vai para a busca das lojas. Travessão faz a Steam não achar nada e
 * "™" faz o mesmo na Instant Gaming, então os dois saem.
 */
export function toSearchTerm(titulo: string): string {
  return titulo
    .replace(/[™®©]/g, "")
    .replace(/[\u2010-\u2015]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** 100 = mesmo título; 80 = mesmo jogo em outra edição; 0 = outro produto. */
export function pontuar(alvo: string, candidato: string): number {
  const a = normalizar(alvo);
  const c = normalizar(candidato);
  if (!a || !c) return 0;
  if (a === c) return 100;
  if (c.startsWith(a + " ")) {
    const resto = c.slice(a.length + 1).split(" ");
    if (resto.every((p) => PALAVRAS_EDICAO.has(p))) return 80;
  }
  return 0;
}

/** Escolhe o item com melhor pontuação; no empate, o mais barato. */
export function escolherMelhor<T>(
  alvo: string,
  itens: T[],
  titulo: (item: T) => string,
  preco: (item: T) => number,
): T | null {
  let melhor: T | null = null;
  let melhorPontos = 0;
  for (const item of itens) {
    const pontos = pontuar(alvo, titulo(item));
    if (pontos === 0) continue;
    if (
      pontos > melhorPontos ||
      (pontos === melhorPontos && melhor !== null && preco(item) < preco(melhor))
    ) {
      melhor = item;
      melhorPontos = pontos;
    }
  }
  return melhor;
}
