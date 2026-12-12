// Leitores puros das vitrines de promoção (tela inicial da aba Buscar).
// Recebem a resposta da loja (texto) e devolvem ofertas em reais. Testados com
// respostas reais em __fixtures__/promocoes-*.json.
import type { LojaId, Oferta } from "../tipos";

/** Lojas que têm vitrine de promoções, na ordem em que aparecem intercaladas. */
export const LOJAS_PROMOCAO = ["steam", "epic", "gog"] as const satisfies readonly LojaId[];
export type LojaPromocao = (typeof LOJAS_PROMOCAO)[number];

export const URL_PROMOCOES: Record<LojaPromocao, string> = {
  steam: "https://store.steampowered.com/api/featuredcategories?cc=br&l=brazilian",
  epic: "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR&allowCountries=BR",
  gog: "https://catalog.gog.com/v1/catalog?limit=20&order=desc:trending&discounted=eq:true&productType=in:game&countryCode=BR&currencyCode=BRL&locale=en-US",
};

/** Resultado que o service worker devolve ao popup. */
export interface Promocoes {
  /** Vitrine de cada loja, na ordem da loja. */
  porLoja: Record<LojaPromocao, Oferta[]>;
  /** Lojas cuja vitrine não respondeu (as outras continuam). */
  falhas: LojaPromocao[];
  em: number;
}

function arred(valor: number): number {
  return Math.round(valor * 100) / 100;
}

function montar(
  loja: LojaId,
  titulo: string,
  preco: number,
  original: number | null,
  url: string,
  imagem?: string,
): Oferta {
  const p = arred(preco);
  const o = original !== null && original > p ? arred(original) : null;
  const desconto = o ? Math.round((1 - p / o) * 100) : 0;
  const base: Oferta = { loja, titulo, preco: p, precoOriginal: o, desconto, url };
  if (imagem) base.imagem = imagem;
  return base;
}

// ---------- Steam (featuredcategories → specials, centavos) ----------
interface EspecialSteam {
  id: number;
  /** 0 = jogo (app), 1 = pacote (sub), 2 = bundle. */
  type: number;
  name: string;
  final_price: number;
  original_price: number | null;
  currency?: string;
  header_image?: string;
}

const CAMINHO_STEAM: Record<number, string> = { 0: "app", 1: "sub", 2: "bundle" };

export function lerPromocoesSteam(json: string): Oferta[] {
  const itens: EspecialSteam[] = JSON.parse(json)?.specials?.items ?? [];
  const vistos = new Set<string>();
  const ofertas: Oferta[] = [];
  for (const i of itens) {
    const caminho = CAMINHO_STEAM[i.type];
    if (!caminho || !i.name || typeof i.final_price !== "number") continue;
    if (i.currency && i.currency !== "BRL") continue;
    const url = `https://store.steampowered.com/${caminho}/${i.id}`;
    if (vistos.has(url)) continue;
    vistos.add(url);
    ofertas.push(
      montar(
        "steam",
        i.name,
        i.final_price / 100,
        i.original_price ? i.original_price / 100 : null,
        url,
        i.header_image,
      ),
    );
  }
  return ofertas;
}

// ---------- Epic (jogos grátis da semana) ----------
interface PromocaoEpic {
  startDate: string;
  endDate: string;
}

interface GratisEpic {
  title: string;
  productSlug?: string | null;
  urlSlug?: string | null;
  catalogNs?: { mappings?: { pageSlug: string; pageType?: string }[] | null } | null;
  offerMappings?: { pageSlug: string; pageType?: string }[] | null;
  keyImages?: { type: string; url: string }[] | null;
  price?: { totalPrice?: { discountPrice: number; originalPrice: number } } | null;
  promotions?: { promotionalOffers?: { promotionalOffers?: PromocaoEpic[] }[] } | null;
}

function ativaAgora(p: PromocaoEpic, agora: number): boolean {
  const inicio = Date.parse(p.startDate);
  const fim = Date.parse(p.endDate);
  return (Number.isNaN(inicio) || inicio <= agora) && (Number.isNaN(fim) || agora < fim);
}

function imagemGratisEpic(item: GratisEpic): string | undefined {
  const img =
    item.keyImages?.find((k) => k.type === "OfferImageWide") ??
    item.keyImages?.find((k) => k.type === "DieselStoreFrontWide") ??
    item.keyImages?.find((k) => k.type === "Thumbnail");
  return img ? `${img.url}?resize=1&w=480&h=270&quality=medium` : undefined;
}

/** Jogos grátis agora na Epic (promoção ativa e preço final zero). */
export function lerGratisEpic(json: string, agora: number): Oferta[] {
  const itens: GratisEpic[] = JSON.parse(json)?.data?.Catalog?.searchStore?.elements ?? [];
  const ofertas: Oferta[] = [];
  for (const i of itens) {
    if (!i.title || /^mystery game/i.test(i.title.trim())) continue;
    const promocoes = i.promotions?.promotionalOffers?.flatMap((g) => g.promotionalOffers ?? []) ?? [];
    if (!promocoes.some((p) => ativaAgora(p, agora))) continue;
    const total = i.price?.totalPrice;
    if (!total || total.discountPrice !== 0) continue;
    // urlSlug do item grátis costuma ser o da campanha; productSlug é o da página do jogo
    const slug =
      i.productSlug?.replace(/\/home$/, "") ||
      i.catalogNs?.mappings?.[0]?.pageSlug ||
      i.offerMappings?.[0]?.pageSlug;
    if (!slug) continue;
    ofertas.push(
      montar(
        "epic",
        i.title,
        0,
        total.originalPrice > 0 ? total.originalPrice / 100 : null,
        `https://store.epicgames.com/pt-BR/p/${slug}`,
        imagemGratisEpic(i),
      ),
    );
  }
  return ofertas;
}

// ---------- GOG (catálogo com desconto, em alta, valores em reais) ----------
interface ProdutoGog {
  title: string;
  storeLink: string;
  coverHorizontal?: string;
  price?: {
    final?: string;
    base?: string;
    finalMoney?: { amount: string; currency: string };
    baseMoney?: { amount: string; currency: string };
  } | null;
}

/** "R$ 1.234,56" → 1234.56 (resposta antiga sem finalMoney). */
function lerReais(texto: string | undefined): number | null {
  if (!texto) return null;
  const n = Number(texto.replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) && texto.match(/\d/) ? n : null;
}

export function lerPromocoesGog(json: string): Oferta[] {
  const itens: ProdutoGog[] = JSON.parse(json)?.products ?? [];
  const ofertas: Oferta[] = [];
  for (const i of itens) {
    const pr = i.price;
    if (!pr || !i.title || !i.storeLink) continue;
    if (pr.finalMoney && pr.finalMoney.currency !== "BRL") continue;
    const preco = pr.finalMoney ? Number(pr.finalMoney.amount) : lerReais(pr.final);
    const base = pr.baseMoney ? Number(pr.baseMoney.amount) : lerReais(pr.base);
    if (preco === null || !Number.isFinite(preco)) continue;
    ofertas.push(
      montar(
        "gog",
        i.title,
        preco,
        base !== null && Number.isFinite(base) ? base : null,
        i.storeLink.replace("gog.com/en/", "gog.com/pt/"),
        i.coverHorizontal,
      ),
    );
  }
  return ofertas;
}

/** Junta as vitrines alternando as lojas (Steam, Epic, GOG, Steam…), até `maximo`. */
export function intercalar(listas: Oferta[][], maximo = 20): Oferta[] {
  const resultado: Oferta[] = [];
  const maior = Math.max(0, ...listas.map((l) => l.length));
  for (let i = 0; i < maior && resultado.length < maximo; i++) {
    for (const lista of listas) {
      if (i < lista.length && resultado.length < maximo) resultado.push(lista[i]);
    }
  }
  return resultado;
}

export type FiltroPromocao = "todas" | LojaPromocao;

/** Ofertas de um filtro: "todas" intercala as lojas (até 20); uma loja mostra a vitrine dela. */
export function filtrarPromocoes(promocoes: Pick<Promocoes, "porLoja">, filtro: FiltroPromocao): Oferta[] {
  if (filtro !== "todas") return promocoes.porLoja[filtro] ?? [];
  return intercalar(LOJAS_PROMOCAO.map((l) => promocoes.porLoja[l] ?? []));
}
