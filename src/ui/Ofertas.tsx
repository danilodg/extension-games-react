import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { LojaId, LowestSeen, Oferta } from "../tipos";
import { formatarPreco, LOJAS } from "../lojas/lojas";
import { normalizar } from "../lojas/titulos";
import { hasAffiliateLinks } from "../config/afiliados";
import { api } from "./mensageiro";
import { economia, failedStoresNotice, lojaDaChave, rotuloChave } from "./regras";

/** Tema do bloco: o da loja da página, ou "padrao" no popup. */
export type Tema = LojaId | "padrao";

/** Ícone oficial da loja (public/lojas/*.png, liberado às páginas no manifest). */
export function IconeLoja({ loja, tamanho = "m" }: { loja: LojaId; tamanho?: "p" | "m" | "g" | "mini" | "f" }) {
  return (
    <img
      className={`pj-ic pj-ic-${tamanho}`}
      src={chrome.runtime.getURL(`lojas/${loja}.png`)}
      alt={LOJAS[loja].nome}
      title={LOJAS[loja].nome}
      draggable={false}
    />
  );
}

export function Estrela({ ativa }: { ativa: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"
        fill={ativa ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface UseOfertas {
  ofertas: Oferta[] | null;
  /** Lojas que não responderam nesta comparação. */
  falhas: LojaId[];
  menorVisto: LowestSeen | null;
  erro: boolean;
  tentando: boolean;
  tentarDeNovo: () => void;
  favorito: boolean;
  alternarFavorito: () => void;
}

export function useOfertas(titulo: string | null): UseOfertas {
  const [ofertas, setOfertas] = useState<Oferta[] | null>(null);
  const [falhas, setFalhas] = useState<LojaId[]>([]);
  const [menorVisto, setMenorVisto] = useState<LowestSeen | null>(null);
  const [erro, setErro] = useState(false);
  const [tentando, setTentando] = useState(false);
  // resposta de um pedido antigo (outro jogo, tentativa anterior) é ignorada
  const pedido = useRef(0);
  const [favorito, setFavorito] = useState(false);

  const carregar = useCallback(
    (forcar: boolean) => {
      if (!titulo) return;
      const meu = ++pedido.current;
      setTentando(true);
      api
        .buscar(titulo, forcar)
        .then((r) => {
          if (meu !== pedido.current) return;
          const nenhumaRespondeu = r.falhas.length === Object.keys(LOJAS).length;
          setErro(nenhumaRespondeu);
          // sem resposta de ninguém, os preços que já estavam na tela continuam
          if (!nenhumaRespondeu) setOfertas(r.ofertas);
          setFalhas(r.falhas);
          setMenorVisto(r.menorVisto ?? null);
        })
        .catch(() => {
          if (meu === pedido.current) setErro(true);
        })
        .finally(() => {
          if (meu === pedido.current) setTentando(false);
        });
    },
    [titulo],
  );

  const tentarDeNovo = useCallback(() => carregar(true), [carregar]);

  useEffect(() => {
    if (!titulo) return;
    let ativo = true;
    setOfertas(null);
    setFalhas([]);
    setMenorVisto(null);
    setErro(false);
    carregar(false);
    api
      .favoritos()
      .then((f) => ativo && setFavorito(f.some((x) => x.chave === normalizar(titulo))))
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [titulo, carregar]);

  const alternarFavorito = useCallback(() => {
    if (!titulo) return;
    api
      .alternarFavorito(titulo, ofertas ?? [])
      .then((f) => setFavorito(f.some((x) => x.chave === normalizar(titulo))))
      .catch(() => undefined);
  }, [titulo, ofertas]);

  return { ofertas, falhas, menorVisto, erro, tentando, tentarDeNovo, favorito, alternarFavorito };
}

/** Selo "chave Steam" quando a loja revende chave de outra plataforma. */
function SeloChave({ oferta }: { oferta: Oferta }) {
  const rotulo = rotuloChave(oferta);
  if (!rotulo) return null;
  const loja = lojaDaChave(oferta.chave);
  return (
    <span className="pj-chave" title={`Você recebe uma chave para ativar na ${oferta.chave}`}>
      {loja && <IconeLoja loja={loja} tamanho="mini" />}
      {rotulo}
    </span>
  );
}

interface BlocoOfertasProps extends UseOfertas {
  titulo: string;
  lojaAtual?: LojaId;
  tema: Tema;
}

/** Bloco de preços: usado na página da loja (tema dela) e no popup (tema padrão). */
export function BlocoOfertas({
  titulo,
  ofertas,
  falhas,
  erro,
  tentando,
  tentarDeNovo,
  favorito,
  alternarFavorito,
  lojaAtual,
  tema,
}: BlocoOfertasProps) {
  const alvo = normalizar(titulo);
  const melhor = ofertas?.[0];
  const resto = ofertas?.slice(1) ?? [];
  const eco = economia(ofertas, lojaAtual);

  const aviso = erro
    ? "Não deu para consultar as lojas agora."
    : ofertas && failedStoresNotice(falhas, ofertas.length > 0);

  let cabecalho: ReactNode;
  if (erro || ofertas?.length === 0) cabecalho = <>Preços em reais</>;
  else if (!ofertas) cabecalho = <>Comparando preços…</>;
  else if (ofertas.length === 1) cabecalho = <><b>Preço</b> em 1 loja</>;
  else cabecalho = <><b>Menor preço</b> em {ofertas.length} lojas</>;

  return (
    <section className={`pj-nv pj-t-${tema}`} aria-label="Preços em outras lojas">
      <header className="pj-nv-topo">
        <span className="pj-marca">R$</span>
        <span className="pj-nv-titulo">{cabecalho}</span>
        <button
          className={`pj-nv-fav${favorito ? " pj-ativo" : ""}`}
          onClick={alternarFavorito}
          title={favorito ? "Tirar dos favoritos" : "Favoritar e avisar quando baixar"}
          aria-pressed={favorito}
        >
          <Estrela ativa={favorito} />
          <span>{favorito ? "Favoritado" : "Favoritar"}</span>
        </button>
      </header>

      {!erro && !ofertas && (
        <div className="pj-nv-corpo">
          <div className="pj-esqueleto pj-esqueleto-g" />
          <div className="pj-esqueleto" />
          <div className="pj-esqueleto" />
        </div>
      )}
      {!erro && ofertas?.length === 0 && falhas.length === 0 && (
        <p className="pj-vazio">Nenhuma loja vende este jogo para o Brasil agora.</p>
      )}

      {melhor && (
        <div
          className="pj-nv-melhor"
          onClick={() => api.abrir(melhor)}
          title={`Abrir na ${LOJAS[melhor.loja].nome}`}
        >
          <IconeLoja loja={melhor.loja} tamanho="g" />
          <div className="pj-nv-info">
            <div className="pj-nv-rot">
              {melhor.loja === lojaAtual ? "Mais barato · você está aqui" : "Mais barato"}
            </div>
            <div className="pj-nv-loja">
              <span>{LOJAS[melhor.loja].nome}</span>
              <SeloChave oferta={melhor} />
            </div>
            {normalizar(melhor.titulo) !== alvo && (
              <div className="pj-edicao" title={melhor.titulo}>
                {melhor.titulo}
              </div>
            )}
            {eco > 0 && (
              <div className="pj-nv-eco">
                <b>{formatarPreco(eco)}</b> a menos que aqui
              </div>
            )}
          </div>
          <div className="pj-nv-pr">
            {melhor.precoOriginal !== null && <s>{formatarPreco(melhor.precoOriginal)}</s>}
            <b>{formatarPreco(melhor.preco)}</b>
          </div>
          <button className="pj-nv-ir">Ir à loja →</button>
        </div>
      )}

      {resto.length > 0 && (
        <div className="pj-nv-lista">
          {resto.map((o) => (
            <button
              key={o.loja}
              className="pj-nv-l"
              onClick={() => api.abrir(o)}
              title={
                normalizar(o.titulo) !== alvo
                  ? `${o.titulo} na ${LOJAS[o.loja].nome}`
                  : `Abrir na ${LOJAS[o.loja].nome}`
              }
            >
              <IconeLoja loja={o.loja} tamanho="p" />
              <span className="pj-nv-n">
                <span className="pj-nv-n-txt">{LOJAS[o.loja].nome}</span>
                {o.loja === lojaAtual && <span className="pj-aqui">· aqui</span>}
                {rotuloChave(o) && lojaDaChave(o.chave) && (
                  <span className="pj-chave-mini" title={rotuloChave(o) ?? ""}>
                    <IconeLoja loja={lojaDaChave(o.chave)!} tamanho="mini" />
                  </span>
                )}
              </span>
              {o.desconto > 0 && <span className="pj-dsc">-{o.desconto}%</span>}
              <span className="pj-nv-p">{formatarPreco(o.preco)}</span>
            </button>
          ))}
        </div>
      )}

      {aviso && (
        <div className="pj-nv-falha" role="status">
          <span>{aviso}</span>
          <button onClick={tentarDeNovo} disabled={tentando}>
            {tentando ? "Tentando…" : "Tentar de novo"}
          </button>
        </div>
      )}

      <footer className="pj-nv-pe">
        {hasAffiliateLinks()
          ? "Links com afiliado: você paga o mesmo preço e ajuda a manter a extensão."
          : "Confira o preço final na loja antes de comprar."}
      </footer>
    </section>
  );
}
