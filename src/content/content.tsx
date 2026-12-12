import { createRoot, type Root } from "react-dom/client";
import type { JogoDetectado } from "../tipos";
import { api } from "../ui/mensageiro";
import { BlocoOfertas, useOfertas } from "../ui/Ofertas";
import { encontrarAncora, inserir } from "./ancoras";
import { detectarJogo } from "./detectar";
import estilos from "../ui/estilos.css?inline";

// Bloco que entra na própria página da loja, junto da caixa de compra, com o tema dela.
function Bloco({ jogo }: { jogo: JogoDetectado }) {
  const dados = useOfertas(jogo.titulo);
  return (
    <div className={`pj-pagina pj-pagina-${jogo.loja}`}>
      <BlocoOfertas {...dados} titulo={jogo.titulo} lojaAtual={jogo.loja} tema={jogo.loja} />
    </div>
  );
}

// ---------- montagem em shadow DOM (o CSS da loja não interfere) ----------
let raiz: Root | null = null;
let hospedeiro: HTMLElement | null = null;
let ultimo = "";

function criarHospedeiro(): HTMLElement {
  const h = document.createElement("div");
  h.id = "promo-jogos-bloco";
  h.style.display = "block";
  // o bloco usa container query (tamanho contido): sem largura explícita ele
  // encolhe a zero em colunas flex centradas, como a da Instant Gaming
  h.style.width = "100%";
  h.style.alignSelf = "stretch";
  // na GOG a caixa de compra é flex de altura fixa: não deixa o bloco encolher
  h.style.flex = "none";
  h.style.boxSizing = "border-box";
  const sombra = h.attachShadow({ mode: "open" });
  const estilo = document.createElement("style");
  estilo.textContent = estilos;
  const conteiner = document.createElement("div");
  conteiner.className = "pj-raiz";
  sombra.append(estilo, conteiner);
  raiz = createRoot(conteiner);
  return h;
}

function desmontar() {
  raiz?.unmount();
  hospedeiro?.remove();
  raiz = null;
  hospedeiro = null;
}

// As lojas (a Epic principalmente) trocam de página e redesenham a caixa de
// compra sem recarregar: confere sempre e recoloca o bloco se ele sumir.
function conferir() {
  const jogo = detectarJogo(location.href, document);
  const assinatura = jogo ? `${jogo.loja}|${jogo.titulo}` : "";

  if (assinatura !== ultimo) {
    ultimo = assinatura;
    desmontar();
    api.jogoDetectado(jogo).catch(() => undefined);
  }
  if (!jogo) return;

  const ancora = encontrarAncora(jogo.loja, document);
  if (!ancora) return;
  if (!hospedeiro) {
    hospedeiro = criarHospedeiro();
    raiz!.render(<Bloco jogo={jogo} />);
  }
  if (!hospedeiro.isConnected) inserir(hospedeiro, ancora);
}

conferir();
setInterval(conferir, 1000);
