import type { LojaId } from "../tipos";

export interface Ancora {
  elemento: Element;
  posicao: "antes" | "depois" | "dentroFim";
}

const LARGURA_COLUNA_EPIC = 460;

function steam(doc: Document): Ancora | null {
  const compra = doc.querySelector("#game_area_purchase");
  return compra ? { elemento: compra, posicao: "antes" } : null;
}

function gog(doc: Document): Ancora | null {
  const caixa = doc.querySelector(".product-actions");
  return caixa ? { elemento: caixa, posicao: "dentroFim" } : null;
}

// A Epic muda as classes com frequência: parte do botão de compra e sobe até
// a coluna lateral; o bloco entra logo depois do grupo que contém o botão.
function epic(doc: Document): Ancora | null {
  const botao =
    doc.querySelector('[data-testid="purchase-cta-button"]') ??
    [...doc.querySelectorAll("button")].find((b) =>
      /^(comprar agora|buy now|obter|get|pré-compra|pre-purchase|no carrinho|adicionar ao carrinho|add to cart)$/i.test(
        (b.textContent ?? "").trim(),
      ),
    );
  if (!botao) return null;
  let grupo: Element = botao;
  while (
    grupo.parentElement &&
    grupo.parentElement !== doc.body &&
    grupo.parentElement.getBoundingClientRect().width <= LARGURA_COLUNA_EPIC
  ) {
    grupo = grupo.parentElement;
  }
  // `grupo` é a coluna lateral inteira; o filho dela que contém o botão é o grupo de compra.
  const filho = [...grupo.children].find((c) => c.contains(botao));
  return { elemento: filho ?? botao, posicao: "depois" };
}

function visivel(el: Element): boolean {
  return el.getBoundingClientRect().width > 0;
}

// A Nuuvem tem duas caixas de botões (celular e computador): usa a que aparece.
function nuuvem(doc: Document): Ancora | null {
  const caixa = [...doc.querySelectorAll(".product-buttons-box")].find(visivel);
  return caixa ? { elemento: caixa, posicao: "depois" } : null;
}

function instantgaming(doc: Document): Ancora | null {
  const painel = doc.querySelector(".panel.item.wide") ?? doc.querySelector(".panel.item");
  return painel ? { elemento: painel, posicao: "dentroFim" } : null;
}

const BUSCADORES: Record<LojaId, (doc: Document) => Ancora | null> = {
  steam,
  gog,
  epic,
  nuuvem,
  instantgaming,
};

export function encontrarAncora(loja: LojaId, doc: Document): Ancora | null {
  return BUSCADORES[loja](doc);
}

export function inserir(hospedeiro: Element, ancora: Ancora): void {
  if (ancora.posicao === "antes") ancora.elemento.before(hospedeiro);
  else if (ancora.posicao === "depois") ancora.elemento.after(hospedeiro);
  else ancora.elemento.append(hospedeiro);
}
