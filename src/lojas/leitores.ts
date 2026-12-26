// Leitores puros: recebem a resposta de cada loja (texto) e devolvem a oferta
// do jogo procurado. Separados da busca para poderem ser testados sem rede.
import type { Oferta, Sugestao } from "../tipos";
import { escolherMelhor } from "./titulos";

function arred(valor: number): number {
  return Math.round(valor * 100) / 100;
}

function desconto(preco: number, original: number | null): number {
  if (!original || original <= preco) return 0;
  return Math.round((1 - preco / original) * 100);
}

function oferta(
  loja: Oferta["loja"],
  titulo: string,
  preco: number,
  original: number | null,
  url: string,
  imagem?: string,
  chave?: string,
): Oferta {
  const p = arred(preco);
  const o = original !== null && original > p ? arred(original) : null;
  const base: Oferta = { loja, titulo, preco: p, precoOriginal: o, desconto: desconto(p, o), url };
  if (imagem) base.imagem = imagem;
  if (chave?.trim()) base.chave = chave.trim();
  return base;
}

// ---------- Steam (api/storesearch, cc=br, valores em centavos) ----------
interface ItemSteam {
  type: string;
  name: string;
  id: number;
  tiny_image?: string;
  price?: { currency: string; initial: number; final: number };
}

export function lerSteam(json: string, alvo: string): Oferta | null {
  const itens: ItemSteam[] = JSON.parse(json)?.items ?? [];
  const pagos = itens.filter((i) => i.type === "app" && i.price?.currency === "BRL");
  const item = escolherMelhor(alvo, pagos, (i) => i.name, (i) => i.price!.final);
  if (!item?.price) return null;
  return oferta(
    "steam",
    item.name,
    item.price.final / 100,
    item.price.initial / 100,
    `https://store.steampowered.com/app/${item.id}/`,
    `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${item.id}/header.jpg`,
  );
}

export function lerSugestoesSteam(json: string): Sugestao[] {
  const itens: ItemSteam[] = JSON.parse(json)?.items ?? [];
  return itens
    .filter((i) => i.type === "app")
    .slice(0, 8)
    .map((i) => ({ titulo: i.name, imagem: i.tiny_image ?? "" }));
}

// ---------- Epic (GraphQL searchStore, country=BR, centavos) ----------
interface ItemEpic {
  title: string;
  productSlug?: string | null;
  urlSlug?: string | null;
  catalogNs?: { mappings?: { pageSlug: string }[] | null } | null;
  offerMappings?: { pageSlug: string }[] | null;
  price?: { totalPrice?: { discountPrice: number; originalPrice: number; currencyCode: string } } | null;
  keyImages?: { type: string; url: string }[] | null;
}

function imagemEpic(item: ItemEpic): string | undefined {
  const img =
    item.keyImages?.find((k) => k.type === "OfferImageWide") ??
    item.keyImages?.find((k) => k.type === "DieselStoreFrontWide");
  // a CDN da Epic redimensiona pela URL; a original passa de 2000 px
  return img ? `${img.url}?resize=1&w=480&h=270&quality=medium` : undefined;
}

export function lerEpic(json: string, alvo: string): Oferta | null {
  const itens: ItemEpic[] = JSON.parse(json)?.data?.Catalog?.searchStore?.elements ?? [];
  const comPreco = itens.filter((i) => i.price?.totalPrice?.currencyCode === "BRL");
  const item = escolherMelhor(alvo, comPreco, (i) => i.title, (i) => i.price!.totalPrice!.discountPrice);
  const total = item?.price?.totalPrice;
  if (!item || !total) return null;
  const slug =
    item.offerMappings?.[0]?.pageSlug ??
    item.catalogNs?.mappings?.[0]?.pageSlug ??
    item.productSlug ??
    item.urlSlug;
  if (!slug) return null;
  return oferta(
    "epic",
    item.title,
    total.discountPrice / 100,
    total.originalPrice / 100,
    `https://store.epicgames.com/pt-BR/p/${slug}`,
    imagemEpic(item),
  );
}

// ---------- GOG (catalog.gog.com, currencyCode=BRL, valores em reais) ----------
interface ItemGog {
  title: string;
  storeLink: string;
  coverHorizontal?: string;
  price?: {
    finalMoney?: { amount: string; currency: string };
    baseMoney?: { amount: string; currency: string };
  } | null;
}

export function lerGog(json: string, alvo: string): Oferta | null {
  const itens: ItemGog[] = JSON.parse(json)?.products ?? [];
  const comPreco = itens.filter((i) => i.price?.finalMoney?.currency === "BRL");
  const item = escolherMelhor(alvo, comPreco, (i) => i.title, (i) => Number(i.price!.finalMoney!.amount));
  if (!item?.price?.finalMoney) return null;
  return oferta(
    "gog",
    item.title,
    Number(item.price.finalMoney.amount),
    item.price.baseMoney ? Number(item.price.baseMoney.amount) : null,
    item.storeLink.replace("gog.com/en/", "gog.com/pt/"),
    item.coverHorizontal,
  );
}

// ---------- Nuuvem (HTML da busca; dados do produto num atributo JSON) ----------
function decodificarEntidades(texto: string): string {
  return texto
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

interface ItemNuuvem {
  name: string;
  price: number;
  url: string;
  image_url?: string;
  /** item_category = PC/Xbox...; item_category3 = loja da chave (ex.: "Steam"). */
  ga4_item?: { item_category?: string; item_category3?: string };
}

export function lerNuuvem(html: string, alvo: string): Oferta | null {
  const itens: ItemNuuvem[] = [];
  for (const m of html.matchAll(/data-wishlist-button-product-data-value="([^"]*)"/g)) {
    try {
      itens.push(JSON.parse(decodificarEntidades(m[1])));
    } catch {
      // cartão com dados inválidos: ignora
    }
  }
  const pc = itens.filter((i) => i.ga4_item?.item_category === "PC" && i.price > 0);
  const item = escolherMelhor(alvo, pc, (i) => i.name, (i) => i.price);
  if (!item) return null;
  return oferta(
    "nuuvem",
    item.name,
    item.price,
    null,
    item.url,
    item.image_url,
    item.ga4_item?.item_category3,
  );
}

// ---------- Instant Gaming (HTML da busca com window.searchResults) ----------
/** Recorta o objeto JSON que começa em `inicio`, respeitando strings. */
function recortarJson(texto: string, inicio: number): string | null {
  let nivel = 0;
  let emString = false;
  for (let i = inicio; i < texto.length; i++) {
    const c = texto[i];
    if (emString) {
      if (c === "\\") i++;
      else if (c === '"') emString = false;
    } else if (c === '"') emString = true;
    else if (c === "{") nivel++;
    else if (c === "}" && --nivel === 0) return texto.slice(inicio, i + 1);
  }
  return null;
}

interface ItemInstantGaming {
  name: string;
  prod_id: number;
  seo_name: string;
  is_dlc: number;
  has_stock: number;
  platform_names?: string[];
  /** Loja da chave (ex.: "Steam", "GOG.com"); `type` traz o mesmo valor. */
  platform?: string;
  type?: string;
  price_converted?: string;
  retail?: string | null;
  retail_currency?: string;
}

export function lerInstantGaming(html: string, alvo: string): Oferta | null {
  const marca = html.indexOf("window.searchResults");
  // a página traz a lista mesmo sem resultado: sem ela, a loja não respondeu direito
  if (marca < 0) throw new Error("Instant Gaming: página sem a lista de resultados");
  const json = recortarJson(html, html.indexOf("{", marca));
  if (!json) throw new Error("Instant Gaming: lista de resultados incompleta");
  const itens: ItemInstantGaming[] = JSON.parse(json)?.hits ?? [];
  const validos = itens.filter(
    (i) =>
      i.is_dlc === 0 &&
      i.has_stock === 1 &&
      i.platform_names?.includes("PC") &&
      Number(i.price_converted) > 0,
  );
  const item = escolherMelhor(alvo, validos, (i) => i.name, (i) => Number(i.price_converted));
  if (!item) return null;
  const original = item.retail_currency === "BRL" && item.retail ? Number(item.retail) : null;
  return oferta(
    "instantgaming",
    item.name,
    Number(item.price_converted),
    original,
    `https://www.instant-gaming.com/pt/${item.prod_id}-comprar-${item.seo_name}/`,
    undefined,
    item.platform ?? item.type,
  );
}
