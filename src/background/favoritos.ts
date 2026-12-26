import type { Favorito, LojaId, Oferta } from "../tipos";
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

/** Preço da última verificação; favorito antigo, sem oferta guardada, usa o menor visto. */
export function lastKnownPrice(favorito: Favorito): number | null {
  return favorito.ofertaAtual?.preco ?? favorito.menorPreco;
}

/**
 * Compara a melhor oferta de agora com a da última verificação e avisa quando
 * cai pelo menos QUEDA_MINIMA_PERCENTUAL. Assim o preço parado não avisa duas
 * vezes, e a promoção que acabou e voltou avisa de novo.
 *
 * Se a loja da última oferta falhou e nenhuma outra está mais barata, o favorito
 * fica como estava: senão o preço "subiria" agora e "cairia" quando ela voltasse,
 * com um aviso falso.
 */
export function verificarFavorito(
  favorito: Favorito,
  ofertas: Oferta[],
  agora: number,
  falhas: LojaId[] = [],
): ResultadoVerificacao {
  const melhor = ofertas[0];
  const ultimo = lastKnownPrice(favorito);
  const ultimaLoja = favorito.ofertaAtual?.loja ?? favorito.lojaMenorPreco;
  const semResposta = ultimaLoja ? falhas.includes(ultimaLoja) : falhas.length > 0 && !melhor;
  if (semResposta && (!melhor || ultimo === null || melhor.preco >= ultimo)) {
    return { favorito, aviso: null };
  }
  if (!melhor) return { favorito: { ...favorito, verificadoEm: agora }, aviso: null };

  const anterior = favorito.menorPreco;
  const caiu =
    ultimo !== null &&
    melhor.preco <= ultimo * (1 - QUEDA_MINIMA_PERCENTUAL / 100);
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

