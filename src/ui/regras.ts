// Regras puras do visual (sem React nem chrome.*), testadas em src/regras.test.ts.
import type { Favorito, LojaId, LowestSeen, Oferta } from "../tipos";
import { formatarPreco, LOJAS } from "../lojas/lojas";

const LOJA_DA_CHAVE: [RegExp, LojaId][] = [
  [/steam/i, "steam"],
  [/gog/i, "gog"],
  [/epic/i, "epic"],
];

/** Loja cuja chave é vendida (ex.: "GOG.com" → gog), quando é uma das conhecidas. */
export function lojaDaChave(chave: string | undefined): LojaId | null {
  if (!chave) return null;
  return LOJA_DA_CHAVE.find(([re]) => re.test(chave))?.[1] ?? null;
}

/**
 * Texto do selo "chave X" quando a loja revende chave de outra plataforma.
 * Nulo quando não há informação ou quando a chave é da própria loja.
 */
export function rotuloChave(oferta: Oferta): string | null {
  const chave = oferta.chave?.trim();
  if (!chave) return null;
  const loja = lojaDaChave(chave);
  if (loja === oferta.loja) return null;
  const nome = loja === "gog" ? "GOG" : loja === "epic" ? "Epic" : loja === "steam" ? "Steam" : chave;
  return `chave ${nome}`;
}

/** Quanto se economiza comprando na mais barata em vez da loja da página. */
export function economia(ofertas: Oferta[] | null | undefined, lojaAtual?: LojaId): number {
  const melhor = ofertas?.[0];
  if (!melhor || !lojaAtual || melhor.loja === lojaAtual) return 0;
  const aqui = ofertas.find((o) => o.loja === lojaAtual);
  if (!aqui) return 0;
  return Math.max(0, Math.round((aqui.preco - melhor.preco) * 100) / 100);
}

/** Acrescenta o preço lido na página quando a busca da loja não achou aquela edição. */
export function withPagePrice(ofertas: Oferta[], loja: LojaId, titulo: string, preco: number | null): Oferta[] {
  if (preco === null || ofertas.some((o) => o.loja === loja)) return ofertas;
  const daPagina: Oferta = { loja, titulo, preco, precoOriginal: null, desconto: 0, url: "" };
  return [...ofertas, daPagina].sort((a, b) => a.preco - b.preco);
}

/** Compara uma oferta com a mais barata da lista; no empate, todas as mais baratas contam. */
export function compareWithBest(oferta: Oferta, ofertas: Oferta[]): { menor: boolean; texto: string } {
  const minimo = Math.min(...ofertas.map((o) => o.preco));
  if (oferta.preco > minimo) {
    return { menor: false, texto: `${formatarPreco(oferta.preco - minimo)} a mais` };
  }
  const empate = ofertas.filter((o) => o.preco === minimo).length > 1;
  return { menor: true, texto: empate ? "Mesmo menor preço" : "Menor preço" };
}

/** Menor visto que vale mostrar: nulo quando o preço de agora já é o menor. */
export function lowerThanNow(menorVisto: LowestSeen | null, melhor: Oferta | undefined): LowestSeen | null {
  return menorVisto && melhor && menorVisto.preco < melhor.preco ? menorVisto : null;
}

/** Frase para as lojas que não responderam; nulo quando todas responderam. */
export function failedStoresNotice(falhas: LojaId[], temOfertas: boolean): string | null {
  if (falhas.length === 0) return null;
  const nomes = falhas.map((l) => LOJAS[l].nome);
  const uma = nomes.length === 1;
  const lista = uma ? nomes[0] : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
  const inicio = `${lista} não ${uma ? "respondeu" : "responderam"} agora.`;
  if (!temOfertas) return `${inicio} O jogo pode estar à venda ${uma ? "lá" : "nelas"}.`;
  return `${inicio} O menor preço pode estar ${uma ? "lá" : "nelas"}.`;
}

export interface ResumoFavorito {
  preco: number | null;
  loja: LojaId | null;
  /** Caiu na última verificação em relação à anterior. */
  baixou: boolean;
  /** Queda em % em relação à verificação anterior (0 quando não baixou). */
  queda: number;
}

/** O que o cartão do favorito mostra: preço atual (ou menor visto) e se baixou. */
export function resumoFavorito(f: Favorito): ResumoFavorito {
  const atual = f.ofertaAtual ?? null;
  const anterior = f.precoAnterior ?? null;
  if (!atual) {
    return { preco: f.menorPreco, loja: f.lojaMenorPreco, baixou: false, queda: 0 };
  }
  const baixou = anterior !== null && anterior > 0 && atual.preco < anterior - 0.005;
  return {
    preco: atual.preco,
    loja: atual.loja,
    baixou,
    queda: baixou && anterior ? Math.round((1 - atual.preco / anterior) * 100) : 0,
  };
}

/**
 * Favoritos para a faixa "Seus favoritos em promoção": os que baixaram na última
 * verificação ou cuja melhor oferta está com desconto. Os que baixaram vêm
 * primeiro; depois, do maior desconto para o menor.
 */
export function favoritosEmPromocao(favoritos: Favorito[]): Favorito[] {
  const pontos = (f: Favorito) => {
    const r = resumoFavorito(f);
    return { baixou: r.baixou, desconto: Math.max(f.ofertaAtual?.desconto ?? 0, r.queda) };
  };
  return favoritos
    .map((f) => ({ f, p: pontos(f) }))
    .filter(({ p }) => p.baixou || p.desconto > 0)
    .sort((a, b) => Number(b.p.baixou) - Number(a.p.baixou) || b.p.desconto - a.p.desconto)
    .map(({ f }) => f);
}
