import { createRoot, type Root } from "react-dom/client";
import { api } from "../ui/mensageiro";
import { PriceStrip } from "../ui/PriceStrip";
import { findPriceTargets, inserir } from "./ancoras";
import { detectarJogo } from "./detectar";
import estilos from "../ui/estilos.css?inline";

// Faixa colada em cima de cada caixa de compra da loja, em shadow DOM (o CSS da
// loja não interfere). Na Steam há uma por edição.
interface Montada {
  hospedeiro: HTMLElement;
  raiz: Root;
  /** Preço da página já mostrado; indefinido antes do primeiro desenho. */
  preco?: number | null;
}

const montadas = new Map<string, Montada>();
let ultimo = "";

function criar(loja: string): Montada {
  const hospedeiro = document.createElement("div");
  hospedeiro.className = "promo-jogos-faixa";
  // largura e margens que colam a faixa na caixa de cada loja: estilos.css, :host
  hospedeiro.dataset.loja = loja;
  const sombra = hospedeiro.attachShadow({ mode: "open" });
  const estilo = document.createElement("style");
  estilo.textContent = estilos;
  const conteiner = document.createElement("div");
  conteiner.className = "pj-raiz";
  sombra.append(estilo, conteiner);
  return { hospedeiro, raiz: createRoot(conteiner) };
}

function desmontar(titulo: string) {
  const m = montadas.get(titulo);
  m?.raiz.unmount();
  m?.hospedeiro.remove();
  montadas.delete(titulo);
}

// As lojas (a Epic principalmente) trocam de página e redesenham a caixa de
// compra sem recarregar: confere sempre e recoloca a faixa se ela sumir.
function conferir() {
  const jogo = detectarJogo(location.href, document);
  const assinatura = jogo ? `${jogo.loja}|${jogo.titulo}` : "";
  if (assinatura !== ultimo) {
    ultimo = assinatura;
    [...montadas.keys()].forEach(desmontar);
    api.jogoDetectado(jogo).catch(() => undefined);
  }
  if (!jogo) return;

  for (const alvo of findPriceTargets(jogo, document)) {
    let m = montadas.get(alvo.titulo);
    if (!m) {
      m = criar(jogo.loja);
      montadas.set(alvo.titulo, m);
    }
    // o preço da página pode aparecer depois da faixa ou mudar com a edição escolhida
    if (m.preco === undefined || (alvo.precoNaPagina !== null && alvo.precoNaPagina !== m.preco)) {
      m.preco = alvo.precoNaPagina;
      m.raiz.render(<PriceStrip titulo={alvo.titulo} loja={jogo.loja} precoNaPagina={m.preco} />);
    }
    if (!m.hospedeiro.isConnected) inserir(m.hospedeiro, alvo);
  }
}

conferir();
setInterval(conferir, 1000);
