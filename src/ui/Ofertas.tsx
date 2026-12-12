import { useCallback, useEffect, useState } from "react";
import type { LojaId, Oferta } from "../tipos";
import { formatarPreco, LOJAS } from "../lojas/lojas";
import { normalizar } from "../lojas/titulos";
import { api } from "./mensageiro";

export function SeloLoja({ loja }: { loja: LojaId }) {
  const info = LOJAS[loja];
  return (
    <span className="pj-selo" style={{ background: info.cor }} title={info.nome}>
      {info.sigla}
    </span>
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

interface ListaOfertasProps {
  titulo: string;
  ofertas: Oferta[] | null;
  erro: boolean;
  lojaAtual?: LojaId;
}

export function ListaOfertas({ titulo, ofertas, erro, lojaAtual }: ListaOfertasProps) {
  if (erro) return <p className="pj-vazio">Não deu para consultar as lojas agora.</p>;
  if (!ofertas) {
    return (
      <div className="pj-lista">
        {[0, 1, 2].map((i) => (
          <div key={i} className="pj-linha pj-esqueleto" />
        ))}
      </div>
    );
  }
  if (ofertas.length === 0) {
    return <p className="pj-vazio">Nenhuma loja vende este jogo para o Brasil agora.</p>;
  }

  const alvo = normalizar(titulo);
  return (
    <div className="pj-lista">
      {ofertas.map((o, i) => (
        <button
          key={o.loja}
          className={`pj-linha${i === 0 ? " pj-melhor" : ""}`}
          onClick={() => api.abrir(o)}
          title={`Abrir na ${LOJAS[o.loja].nome}`}
        >
          <SeloLoja loja={o.loja} />
          <span className="pj-loja">
            <span className="pj-loja-nome">
              {LOJAS[o.loja].nome}
              {o.loja === lojaAtual && <span className="pj-aqui">você está aqui</span>}
            </span>
            {normalizar(o.titulo) !== alvo && <span className="pj-edicao">{o.titulo}</span>}
          </span>
          <span className="pj-precos">
            {o.desconto > 0 && <span className="pj-desconto">-{o.desconto}%</span>}
            <span className="pj-preco-col">
              {o.precoOriginal !== null && (
                <span className="pj-original">{formatarPreco(o.precoOriginal)}</span>
              )}
              <span className="pj-preco">{formatarPreco(o.preco)}</span>
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function AvisoAfiliado() {
  return (
    <p className="pj-aviso">
      Alguns links têm código de afiliado: você paga o mesmo preço e ajuda a manter a extensão.
    </p>
  );
}
