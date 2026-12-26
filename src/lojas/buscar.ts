import type { LojaId, Oferta, SearchResult, Sugestao } from "../tipos";
import { toSearchTerm } from "./titulos";
import {
  lerEpic,
  lerGog,
  lerInstantGaming,
  lerNuuvem,
  lerSteam,
  lerSugestoesSteam,
} from "./leitores";
import {
  LOJAS_PROMOCAO,
  lerGratisEpic,
  lerPromocoesGog,
  lerPromocoesSteam,
  URL_PROMOCOES,
  type LojaPromocao,
  type Promocoes,
} from "./promocoes";

const TEMPO_LIMITE_MS = 10000;

async function baixar(url: string): Promise<string> {
  const resposta = await fetch(url, {
    signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    credentials: "omit",
  });
  if (!resposta.ok) throw new Error(`${resposta.status} em ${url}`);
  return resposta.text();
}

const EPIC_QUERY =
  'query searchStoreQuery($keywords:String,$country:String!,$locale:String){Catalog{searchStore(keywords:$keywords,country:$country,locale:$locale,count:10,category:"games/edition/base"){elements{title productSlug urlSlug catalogNs{mappings(pageType:"productHome"){pageSlug}} offerMappings{pageSlug} keyImages{type url} price(country:$country){totalPrice{discountPrice originalPrice currencyCode}}}}}}';

const BUSCADORES: Record<LojaId, (titulo: string) => Promise<Oferta | null>> = {
  steam: async (t) =>
    lerSteam(
      await baixar(
        `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(toSearchTerm(t))}&l=portuguese&cc=br`,
      ),
      t,
    ),
  epic: async (t) => {
    const params = new URLSearchParams({
      query: EPIC_QUERY,
      variables: JSON.stringify({ keywords: toSearchTerm(t), country: "BR", locale: "pt-BR" }),
    });
    return lerEpic(await baixar(`https://store.epicgames.com/graphql?${params}`), t);
  },
  gog: async (t) =>
    lerGog(
      await baixar(
        `https://catalog.gog.com/v1/catalog?limit=10&query=like:${encodeURIComponent(toSearchTerm(t))}&productType=in:game,pack&countryCode=BR&currencyCode=BRL&locale=en-US`,
      ),
      t,
    ),
  nuuvem: async (t) =>
    lerNuuvem(
      await baixar(`https://www.nuuvem.com/br-pt/catalog/search/${encodeURIComponent(toSearchTerm(t))}`),
      t,
    ),
  instantgaming: async (t) =>
    lerInstantGaming(
      await baixar(`https://www.instant-gaming.com/pt/pesquisar/?q=${encodeURIComponent(toSearchTerm(t))}`),
      t,
    ),
};

/** Consulta todas as lojas em paralelo; a que falha entra em `falhas` e as outras continuam. */
export async function buscarOfertas(titulo: string): Promise<SearchResult> {
  const ofertas: Oferta[] = [];
  const falhas: LojaId[] = [];
  await Promise.all(
    (Object.keys(BUSCADORES) as LojaId[]).map(async (loja) => {
      try {
        const oferta = await BUSCADORES[loja](titulo);
        if (oferta) ofertas.push(oferta);
      } catch (erro) {
        console.warn(`[promo-jogos] ${loja} falhou:`, erro);
        falhas.push(loja);
      }
    }),
  );
  // no empate vale a ordem fixa das lojas, não a de quem respondeu primeiro
  const ordem = Object.keys(BUSCADORES);
  ofertas.sort((a, b) => a.preco - b.preco || ordem.indexOf(a.loja) - ordem.indexOf(b.loja));
  return { ofertas, falhas };
}

export async function sugerirJogos(termo: string): Promise<Sugestao[]> {
  return lerSugestoesSteam(
    await baixar(
      `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(toSearchTerm(termo))}&l=portuguese&cc=br`,
    ),
  );
}

const LEITORES_PROMOCAO: Record<LojaPromocao, (texto: string, agora: number) => Oferta[]> = {
  steam: (t) => lerPromocoesSteam(t),
  epic: (t, agora) => lerGratisEpic(t, agora),
  gog: (t) => lerPromocoesGog(t),
};

/** Vitrines de promoção das lojas; a que falha entra em `falhas` e as outras continuam. */
export async function buscarPromocoes(): Promise<Promocoes> {
  const agora = Date.now();
  const porLoja = { steam: [], epic: [], gog: [] } as Record<LojaPromocao, Oferta[]>;
  const falhas: LojaPromocao[] = [];
  await Promise.all(
    LOJAS_PROMOCAO.map(async (loja) => {
      try {
        porLoja[loja] = LEITORES_PROMOCAO[loja](await baixar(URL_PROMOCOES[loja]), agora);
      } catch (erro) {
        console.warn(`[promo-jogos] promoções da ${loja} falharam:`, erro);
        falhas.push(loja);
      }
    }),
  );
  return { porLoja, falhas, em: agora };
}
