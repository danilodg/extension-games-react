import type { Favorito, Oferta } from "../tipos";
import { escolherCapa } from "../lojas/capa";
import { normalizar } from "../lojas/titulos";

/** Queda mínima (em %) para avisar que um favorito entrou em promoção. */
export const QUEDA_MINIMA_PERCENTUAL = 5;

export function novoFavorito(titulo: string, ofertas: Oferta[], agora: number): Favorito {
  const melhor = ofertas[0] ?? null;
  return {
    chave: normalizar(titulo),
    titulo,
    menorPreco: melhor?.preco ?? null,
    lojaMenorPreco: melhor?.loja ?? null,
    imagem: escolherCapa(ofertas),
    adicionadoEm: agora,
    verificadoEm: agora,
    ofertaAtual: melhor,
    precoAnterior: null,
  };
}

export interface ResultadoVerificacao {
  favorito: Favorito;
  /** Oferta que justifica o aviso de promoção, se houver. */
  aviso: Oferta | null;
}

/**
 * Compara a melhor oferta de agora com o menor preço já visto.
 * Avisa quando cai pelo menos QUEDA_MINIMA_PERCENTUAL; o menor preço visto
 * sempre acompanha a queda, então o mesmo preço não gera aviso duas vezes.
 */
export function verificarFavorito(
  favorito: Favorito,
  ofertas: Oferta[],
  agora: number,
): ResultadoVerificacao {
  const melhor = ofertas[0];
  if (!melhor) return { favorito: { ...favorito, verificadoEm: agora }, aviso: null };

  const anterior = favorito.menorPreco;
  const caiu =
    anterior !== null &&
    melhor.preco <= anterior * (1 - QUEDA_MINIMA_PERCENTUAL / 100);
  const novoMinimo = anterior === null || melhor.preco < anterior;

  return {
    favorito: {
      ...favorito,
      menorPreco: novoMinimo ? melhor.preco : anterior,
      lojaMenorPreco: novoMinimo ? melhor.loja : favorito.lojaMenorPreco,
      imagem: favorito.imagem ?? escolherCapa(ofertas),
      verificadoEm: agora,
      // guarda a oferta de agora e o preço da verificação anterior: o cartão
      // fica verde ("baixou") quando o de agora é menor que o anterior
      ofertaAtual: melhor,
      precoAnterior: favorito.ofertaAtual?.preco ?? null,
    },
    aviso: caiu ? melhor : null,
  };
}

