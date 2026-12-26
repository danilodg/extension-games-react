import type { JogoDetectado, LojaId } from "../tipos";
import { editionTitle, priceFromCents, priceFromJsonLd, priceFromText } from "./edicoes";

/** Caixa de compra que recebe a faixa de preço em cima. */
export interface PriceTarget {
  elemento: Element;
  posicao: "antes" | "dentroInicio";
  titulo: string;
  /** Preço que a própria página mostra, quando dá para ler. */
  precoNaPagina: number | null;
}

const LARGURA_COLUNA_EPIC = 460;
/** Cada edição da Steam consulta todas as lojas: limita para não pesar. */
const MAXIMO_EDICOES = 4;
const BOTAO_EPIC =
  /^(compre agora|comprar agora|buy now|obter|obtenha|get|pré-compra|pré-compre|pre-purchase|no carrinho|adicionar ao carrinho|add to cart)$/i;

function visivel(el: Element): boolean {
  return el.getBoundingClientRect().width > 0;
}

function unico(
  elemento: Element | null | undefined,
  posicao: PriceTarget["posicao"],
  jogo: JogoDetectado,
  lerPreco: (caixa: Element) => number | null,
): PriceTarget[] {
  return elemento ? [{ elemento, posicao, titulo: jogo.titulo, precoNaPagina: lerPreco(elemento) }] : [];
}

/** Uma faixa por edição à venda, com o nome e o preço da própria caixa. */
function steam(doc: Document): PriceTarget[] {
  const alvos: PriceTarget[] = [];
  for (const caixa of doc.querySelectorAll("#game_area_purchase .game_area_purchase_game")) {
    const titulo = editionTitle(caixa.querySelector("h1, h2")?.textContent);
    const centavos = caixa.querySelector("[data-price-final]")?.getAttribute("data-price-final");
    const preco = priceFromCents(centavos);
    if (!titulo || preco === null || alvos.some((a) => a.titulo === titulo)) continue;
    alvos.push({ elemento: caixa, posicao: "antes", titulo, precoNaPagina: preco });
  }
  return alvos.slice(0, MAXIMO_EDICOES);
}

// A Epic muda as classes com frequência: parte do botão de compra e sobe até o
// grupo que também traz o preço, sem sair da coluna lateral.
function epic(doc: Document, jogo: JogoDetectado): PriceTarget[] {
  const botao = [...doc.querySelectorAll("button")].find(
    (b) => BOTAO_EPIC.test((b.textContent ?? "").trim()) && visivel(b),
  );
  if (!botao) return [];
  let grupo: Element = botao;
  while (
    grupo.parentElement &&
    grupo.parentElement.getBoundingClientRect().width <= LARGURA_COLUNA_EPIC &&
    !/R\$|grátis|free/i.test(grupo.textContent ?? "")
  ) {
    grupo = grupo.parentElement;
  }
  return unico(grupo, "antes", jogo, (g) => priceFromText(g.textContent));
}

const BUSCADORES: Record<LojaId, (doc: Document, jogo: JogoDetectado) => PriceTarget[]> = {
  steam,
  epic,
  gog: (doc, jogo) =>
    unico(doc.querySelector(".product-actions"), "dentroInicio", jogo, () =>
      priceFromJsonLd([...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent)),
    ),
  // a Nuuvem tem duas caixas (celular e computador): usa o cartão da que aparece
  nuuvem: (doc, jogo) =>
    unico(
      [...doc.querySelectorAll(".product-buttons-box")].find(visivel)?.closest(".product-widget-container"),
      "dentroInicio",
      jogo,
      () => {
        // o preço fica em outro bloco do mesmo cartão, em centavos: {"v":16990,...}
        const preco = [...doc.querySelectorAll(".product-widget-container .product-price[data-price]")].find(visivel);
        return priceFromCents(preco?.getAttribute("data-price")?.match(/"v":(\d+)/)?.[1]);
      },
    ),
  instantgaming: (doc, jogo) =>
    unico(doc.querySelector(".panel.item.wide") ?? doc.querySelector(".panel.item"), "dentroInicio", jogo, (c) =>
      priceFromText(c.querySelector(".total")?.textContent),
    ),
};

export function findPriceTargets(jogo: JogoDetectado, doc: Document): PriceTarget[] {
  return BUSCADORES[jogo.loja](doc, jogo);
}

export function inserir(hospedeiro: Element, alvo: PriceTarget): void {
  if (alvo.posicao === "antes") alvo.elemento.before(hospedeiro);
  else alvo.elemento.prepend(hospedeiro);
}
