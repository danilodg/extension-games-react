import type { LojaId, Oferta, Sugestao } from "../tipos";
import {
  lerEpic,
  lerGog,
  lerInstantGaming,
  lerNuuvem,
  lerSteam,
  lerSugestoesSteam,
} from "./leitores";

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
        `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(t)}&l=portuguese&cc=br`,
      ),
      t,
    ),
  epic: async (t) => {
    const params = new URLSearchParams({
      query: EPIC_QUERY,
      variables: JSON.stringify({ keywords: t, country: "BR", locale: "pt-BR" }),
    });
    return lerEpic(await baixar(`https://store.epicgames.com/graphql?${params}`), t);
  },
  gog: async (t) =>
    lerGog(
      await baixar(
        `https://catalog.gog.com/v1/catalog?limit=10&query=like:${encodeURIComponent(t)}&productType=in:game,pack&countryCode=BR&currencyCode=BRL&locale=en-US`,
      ),
      t,
    ),
  nuuvem: async (t) =>
    lerNuuvem(
      await baixar(`https://www.nuuvem.com/br-pt/catalog/search/${encodeURIComponent(t)}`),
      t,
    ),
  instantgaming: async (t) =>
    lerInstantGaming(
      await baixar(`https://www.instant-gaming.com/pt/pesquisar/?q=${encodeURIComponent(t)}`),
      t,
    ),
};

/** Consulta todas as lojas em paralelo; loja que falha só fica de fora. */
export async function buscarOfertas(titulo: string): Promise<Oferta[]> {
  const resultados = await Promise.allSettled(
    Object.entries(BUSCADORES).map(([loja, buscar]) =>
      buscar(titulo).catch((erro) => {
        console.warn(`[promo-jogos] ${loja} falhou:`, erro);
        return null;
      }),
    ),
  );
  return resultados
    .map((r) => (r.status === "fulfilled" ? r.value : null))
    .filter((o): o is Oferta => o !== null)
    .sort((a, b) => a.preco - b.preco);
}

export async function sugerirJogos(termo: string): Promise<Sugestao[]> {
  return lerSugestoesSteam(
    await baixar(
      `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(termo)}&l=portuguese&cc=br`,
    ),
  );
}
