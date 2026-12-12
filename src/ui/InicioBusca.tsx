import {
  Children,
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { Favorito, Oferta } from "../tipos";
import { SUPABASE } from "../config/supabase";
import { buscarDestaques, type Destaque } from "../lojas/destaques";
import { formatarPreco, LOJAS } from "../lojas/lojas";
import {
  filtrarPromocoes,
  LOJAS_PROMOCAO,
  type FiltroPromocao,
  type LojaPromocao,
  type Promocoes,
} from "../lojas/promocoes";
import { api } from "./mensageiro";
import { IconeLoja } from "./Ofertas";
import { favoritosEmPromocao, resumoFavorito } from "./regras";

type Abrir = (titulo: string) => void;

/** Capa com troca para um fundo neutro quando a imagem não carrega. */
function Capa({ src, className }: { src?: string | null; className: string }) {
  const [falhou, setFalhou] = useState(false);
  if (!src || falhou) return <span className={`${className} pj-capa-falta`} />;
  return <img className={className} src={src} alt="" loading="lazy" onError={() => setFalhou(true)} />;
}

/** Enter/espaço num cartão que não é <button> (ele tem um botão dentro). */
function teclaAbre(e: KeyboardEvent, abrir: () => void): void {
  if (e.target !== e.currentTarget) return;
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    abrir();
  }
}

/**
 * Seção com faixa de rolagem horizontal. A barra nativa fica escondida (no
 * Windows ela aparece grossa e com setas); as setas do título rolam a faixa.
 */
function SecaoFaixa({ titulo, um = false, children }: { titulo: string; um?: boolean; children: ReactNode }) {
  const faixa = useRef<HTMLDivElement>(null);
  const [pontas, setPontas] = useState({ inicio: true, fim: true });

  const medir = useCallback(() => {
    const el = faixa.current;
    if (!el) return;
    const inicio = el.scrollLeft <= 2;
    const fim = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setPontas((p) => (p.inicio === inicio && p.fim === fim ? p : { inicio, fim }));
  }, []);

  const quantos = Children.count(children);
  useEffect(() => {
    const el = faixa.current;
    if (!el) return;
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    for (const filho of el.children) obs.observe(filho);
    return () => obs.disconnect();
  }, [medir, quantos]);

  const rolar = (lado: 1 | -1) => {
    const el = faixa.current;
    if (el) el.scrollBy({ left: lado * el.clientWidth * 0.8, behavior: "smooth" });
  };
  const rola = !(pontas.inicio && pontas.fim);

  return (
    <section className="pj-secao" aria-label={titulo}>
      <div className="pj-sec-topo">
        <div className="pj-sec-titulo">{titulo}</div>
        {rola && (
          <div className="pj-setas">
            <button className="pj-seta" onClick={() => rolar(-1)} disabled={pontas.inicio} aria-label="Anterior">
              ‹
            </button>
            <button className="pj-seta" onClick={() => rolar(1)} disabled={pontas.fim} aria-label="Próximo">
              ›
            </button>
          </div>
        )}
      </div>
      <div ref={faixa} className={`pj-faixa${um ? " pj-faixa-um" : ""}`} onScroll={medir}>
        {children}
      </div>
    </section>
  );
}

// ---------- 1. favoritos em promoção ----------
function FavoritosEmPromocao({ abrir }: { abrir: Abrir }) {
  const [favoritos, setFavoritos] = useState<Favorito[]>([]);

  useEffect(() => {
    let ativo = true;
    api
      .favoritos()
      .then((f) => ativo && setFavoritos(favoritosEmPromocao(f)))
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, []);

  if (favoritos.length === 0) return null;
  return (
    <SecaoFaixa titulo="Seus favoritos em promoção">
      {favoritos.map((f) => {
          const r = resumoFavorito(f);
          const desconto = r.baixou ? r.queda : (f.ofertaAtual?.desconto ?? 0);
          return (
            <button
              key={f.chave}
              className={`pj-fp${r.baixou ? " pj-fp-baixou" : ""}`}
              onClick={() => abrir(f.titulo)}
              title={`Comparar preços de ${f.titulo}`}
            >
              <Capa src={f.imagem} className="pj-fp-capa" />
              <span className="pj-fp-tit">{f.titulo}</span>
              <span className="pj-fp-pr">
                {r.loja && <IconeLoja loja={r.loja} tamanho="mini" />}
                {r.preco !== null && <b>{formatarPreco(r.preco)}</b>}
                {r.baixou ? (
                  <span className="pj-fp-selo">baixou {desconto}%</span>
                ) : (
                  desconto > 0 && <span className="pj-fp-selo">-{desconto}%</span>
                )}
              </span>
            </button>
          );
        })}
    </SecaoFaixa>
  );
}

// ---------- 2. destaques (Supabase) ----------
function ofertaDoDestaque(d: Destaque): Oferta | null {
  if (!d.url || !d.loja) return null;
  return { loja: d.loja, titulo: d.titulo, preco: 0, precoOriginal: null, desconto: 0, url: d.url };
}

function Destaques({ abrir }: { abrir: Abrir }) {
  const [destaques, setDestaques] = useState<Destaque[]>([]);

  useEffect(() => {
    if (!SUPABASE) return;
    let ativo = true;
    buscarDestaques(SUPABASE)
      .then((d) => ativo && setDestaques(d))
      .catch((erro) => console.warn("[promo-jogos] destaques:", erro));
    return () => {
      ativo = false;
    };
  }, []);

  if (destaques.length === 0) return null;
  return (
    <SecaoFaixa titulo="Destaques" um={destaques.length === 1}>
      {destaques.map((d) => {
          const oferta = ofertaDoDestaque(d);
          return (
            <div
              key={d.id}
              className="pj-dq"
              role="button"
              tabIndex={0}
              onClick={() => abrir(d.titulo)}
              onKeyDown={(e) => teclaAbre(e, () => abrir(d.titulo))}
              title={`Comparar preços de ${d.titulo}`}
            >
              <Capa src={d.imagem} className="pj-dq-img" />
              {d.rotulo && <span className="pj-dq-rotulo">{d.rotulo}</span>}
              <div className="pj-dq-rodape">
                {d.loja && <IconeLoja loja={d.loja} tamanho="p" />}
                <span className="pj-dq-tit">{d.titulo}</span>
                {oferta && (
                  <button
                    className="pj-ir"
                    onClick={(e) => {
                      e.stopPropagation();
                      api.abrir(oferta).catch(() => undefined);
                    }}
                    title={`Abrir na ${LOJAS[oferta.loja].nome}`}
                  >
                    Ir à loja →
                  </button>
                )}
              </div>
            </div>
          );
        })}
    </SecaoFaixa>
  );
}

// ---------- 3. promoções do momento ----------
const NOME_FILTRO: Record<FiltroPromocao, string> = {
  todas: "Todas",
  steam: "Steam",
  epic: "Epic grátis",
  gog: "GOG",
};

const NOME_LOJA_PROMO: Record<LojaPromocao, string> = { steam: "da Steam", epic: "da Epic", gog: "da GOG" };

function CartaoPromocao({ oferta, abrir }: { oferta: Oferta; abrir: Abrir }) {
  const gratis = oferta.preco === 0;
  return (
    <div
      className="pj-pc"
      role="button"
      tabIndex={0}
      onClick={() => abrir(oferta.titulo)}
      onKeyDown={(e) => teclaAbre(e, () => abrir(oferta.titulo))}
      title={`Comparar preços de ${oferta.titulo}`}
    >
      <div className="pj-pc-capa">
        <Capa src={oferta.imagem} className="pj-pc-img" />
        <IconeLoja loja={oferta.loja} tamanho="p" />
        <button
          className="pj-pc-ir"
          onClick={(e) => {
            e.stopPropagation();
            api.abrir(oferta).catch(() => undefined);
          }}
          title={`Abrir na ${LOJAS[oferta.loja].nome}`}
        >
          Ir à loja ↗
        </button>
        {/* grátis já aparece no preço, em verde */}
        {!gratis && oferta.desconto > 0 && <span className="pj-pc-dsc">-{oferta.desconto}%</span>}
      </div>
      <div className="pj-pc-tit">{oferta.titulo}</div>
      <div className="pj-pc-pr">
        {oferta.precoOriginal !== null && <s>{formatarPreco(oferta.precoOriginal)}</s>}
        <b className={gratis ? "pj-verde" : undefined}>{formatarPreco(oferta.preco)}</b>
      </div>
    </div>
  );
}

function PromocoesDoMomento({
  abrir,
  filtro,
  setFiltro,
}: {
  abrir: Abrir;
  filtro: FiltroPromocao;
  setFiltro: (f: FiltroPromocao) => void;
}) {
  const [promocoes, setPromocoes] = useState<Promocoes | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    api
      .promocoes()
      .then((p) => ativo && setPromocoes(p))
      .catch(() => ativo && setErro(true));
    return () => {
      ativo = false;
    };
  }, []);

  const filtros: FiltroPromocao[] = ["todas", ...LOJAS_PROMOCAO];
  const ofertas = promocoes ? filtrarPromocoes(promocoes, filtro) : [];
  const falhas = promocoes?.falhas ?? [];
  const falhouAqui = filtro === "todas" ? falhas.length === LOJAS_PROMOCAO.length : falhas.includes(filtro);

  let aviso: string | null = null;
  if (erro || (promocoes && falhouAqui)) {
    aviso =
      filtro === "todas" || erro
        ? "Não deu para carregar as promoções agora. Tente de novo daqui a pouco."
        : `Não deu para carregar as promoções ${NOME_LOJA_PROMO[filtro]} agora.`;
  } else if (promocoes && ofertas.length === 0) {
    aviso = filtro === "epic" ? "Nenhum jogo grátis na Epic agora." : "Nenhuma promoção para mostrar agora.";
  }
  const falhasParciais = filtro === "todas" && !falhouAqui ? falhas : [];

  return (
    <section className="pj-secao" aria-label="Promoções do momento">
      <div className="pj-sec-titulo">Promoções do momento</div>
      <div className="pj-filtros" role="group" aria-label="Filtrar por loja">
        {filtros.map((f) => (
          <button
            key={f}
            className="pj-filtro"
            aria-pressed={filtro === f}
            onClick={() => setFiltro(f)}
          >
            {f !== "todas" && <IconeLoja loja={f} tamanho="mini" />}
            {NOME_FILTRO[f]}
          </button>
        ))}
      </div>

      {!promocoes && !erro && (
        <div className="pj-pg" aria-busy="true" aria-label="Carregando promoções">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="pj-pc-esq" />
          ))}
        </div>
      )}

      {aviso && <p className="pj-aviso">{aviso}</p>}
      {falhasParciais.length > 0 && (
        <p className="pj-aviso">
          Sem as promoções {falhasParciais.map((l) => NOME_LOJA_PROMO[l]).join(" e ")} agora; mostrando
          as outras lojas.
        </p>
      )}

      {ofertas.length > 0 && !falhouAqui && (
        <div className="pj-pg">
          {ofertas.map((o) => (
            <CartaoPromocao key={o.url} oferta={o} abrir={abrir} />
          ))}
        </div>
      )}

      {promocoes && ofertas.length > 0 && (
        <p className="pj-nota">Links com afiliado: você paga o mesmo preço e ajuda a manter a extensão.</p>
      )}
    </section>
  );
}

/** Tela inicial da aba Buscar (campo vazio). */
export function InicioBusca({
  abrir,
  filtro,
  setFiltro,
}: {
  abrir: Abrir;
  filtro: FiltroPromocao;
  setFiltro: (f: FiltroPromocao) => void;
}) {
  return (
    <div className="pj-inicio">
      <FavoritosEmPromocao abrir={abrir} />
      <Destaques abrir={abrir} />
      <PromocoesDoMomento abrir={abrir} filtro={filtro} setFiltro={setFiltro} />
    </div>
  );
}
