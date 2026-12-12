import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { LojaId, Oferta } from "../tipos";
import { formatarPreco, LOJAS } from "../lojas/lojas";
import { normalizar } from "../lojas/titulos";
import { api } from "./mensageiro";
import { economia, lojaDaChave, rotuloChave } from "./regras";

/** Tema do bloco: o da loja da página, ou "padrao" no popup. */
export type Tema = LojaId | "padrao";

/** Ícone oficial da loja (public/lojas/*.png, liberado às páginas no manifest). */
export function IconeLoja({ loja, tamanho = "m" }: { loja: LojaId; tamanho?: "p" | "m" | "g" | "mini" }) {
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
  erro: boolean;
  favorito: boolean;
  alternarFavorito: () => void;
}

export function useOfertas(titulo: string | null): UseOfertas {
  const [ofertas, setOfertas] = useState<Oferta[] | null>(null);
  const [erro, setErro] = useState(false);
  const [favorito, setFavorito] = useState(false);

  useEffect(() => {
    if (!titulo) return;
    let ativo = true;
    setOfertas(null);
    setErro(false);
    api
      .buscar(titulo)
      .then((o) => ativo && setOfertas(o))
      .catch(() => ativo && setErro(true));
    api
      .favoritos()
      .then((f) => ativo && setFavorito(f.some((x) => x.chave === normalizar(titulo))))
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [titulo]);

  const alternarFavorito = useCallback(() => {
    if (!titulo) return;
    api
      .alternarFavorito(titulo, ofertas ?? [])
      .then((f) => setFavorito(f.some((x) => x.chave === normalizar(titulo))))
      .catch(() => undefined);
  }, [titulo, ofertas]);

  return { ofertas, erro, favorito, alternarFavorito };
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
  erro,
  favorito,
  alternarFavorito,
  lojaAtual,
  tema,
}: BlocoOfertasProps) {
  const alvo = normalizar(titulo);
  const melhor = ofertas?.[0];
  const resto = ofertas?.slice(1) ?? [];
  const eco = economia(ofertas, lojaAtual);

  let cabecalho: ReactNode;
  if (erro) cabecalho = <>Preços em reais</>;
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

      {erro && <p className="pj-vazio">Não deu para consultar as lojas agora.</p>}
      {!erro && !ofertas && (
        <div className="pj-nv-corpo">
          <div className="pj-esqueleto pj-esqueleto-g" />
          <div className="pj-esqueleto" />
          <div className="pj-esqueleto" />
        </div>
      )}
      {!erro && ofertas?.length === 0 && (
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

      <footer className="pj-nv-pe">
        Links com afiliado: você paga o mesmo preço e ajuda a manter a extensão.
      </footer>
    </section>
  );
}
