import { createRoot, type Root } from "react-dom/client";
import type { JogoDetectado } from "../tipos";
import { formatarPreco, LOJAS } from "../lojas/lojas";
import { api } from "../ui/mensageiro";
import { AvisoAfiliado, Estrela, ListaOfertas, useOfertas } from "../ui/Ofertas";
import { encontrarAncora, inserir } from "./ancoras";
import { detectarJogo } from "./detectar";
import estilos from "../ui/estilos.css?inline";

// Bloco que entra na própria página da loja, junto da caixa de compra.
function Bloco({ jogo }: { jogo: JogoDetectado }) {
  const { ofertas, erro, favorito, alternarFavorito } = useOfertas(jogo.titulo);
  const melhor = ofertas?.[0];
  const naLoja = ofertas?.find((o) => o.loja === jogo.loja);
  const economia = melhor && naLoja && melhor.loja !== jogo.loja ? naLoja.preco - melhor.preco : 0;

  return (
    <section className={`pj-bloco pj-bloco-${jogo.loja}`} aria-label="Preços em outras lojas">
      <header className="pj-bloco-topo">
        <span className="pj-marca" />
        <span className="pj-bloco-titulo">
          {melhor ? (
            economia > 0 ? (
              <>
                Mais barato na <strong>{LOJAS[melhor.loja].nome}</strong>: economize{" "}
                <strong className="pj-verde">{formatarPreco(economia)}</strong>
              </>
            ) : (
              <>Preços em reais nas lojas</>
            )
          ) : (
            <>Comparando preços…</>
          )}
        </span>
        <button
          className={`pj-icone-btn${favorito ? " pj-ativo" : ""}`}
          onClick={alternarFavorito}
          title={favorito ? "Tirar dos favoritos" : "Favoritar e avisar quando baixar"}
          aria-pressed={favorito}
        >
          <Estrela ativa={favorito} />
        </button>
      </header>
      <ListaOfertas titulo={jogo.titulo} ofertas={ofertas} erro={erro} lojaAtual={jogo.loja} />
      <AvisoAfiliado />
    </section>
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
