import { useState } from "react";
import type { LojaId, Oferta } from "../tipos";
import { hasAffiliateLinks } from "../config/afiliados";
import { formatarPreco, LOJAS } from "../lojas/lojas";
import { api } from "./mensageiro";
import { Estrela, IconeLoja, useOfertas } from "./Ofertas";
import { compareWithBest, failedStoresNotice, lowerThanNow, withPagePrice } from "./regras";

interface PriceStripProps {
  titulo: string;
  loja: LojaId;
  precoNaPagina: number | null;
}

const data = (ms: number) =>
  new Date(ms).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });

/** Faixa colada em cima da caixa de compra: melhor preço em destaque, menor visto e as outras lojas. */
export function PriceStrip({ titulo, loja, precoNaPagina }: PriceStripProps) {
  const dados = useOfertas(titulo);
  const [aberta, setAberta] = useState(false);
  const ofertas = dados.ofertas && withPagePrice(dados.ofertas, loja, titulo, precoNaPagina);
  const melhor = ofertas?.[0];
  const aviso = dados.ofertas && failedStoresNotice(dados.falhas, dados.ofertas.length > 0);
  const menor = lowerThanNow(dados.menorVisto, melhor);
  const aqui = melhor?.loja === loja;
  // o preço da própria página não precisa de link: a pessoa já está nela
  const abrir = (o: Oferta) => {
    if (o.url && o.loja !== loja) api.abrir(o);
  };
  const tentar = (
    <button className="pj-fx-link" onClick={dados.tentarDeNovo} disabled={dados.tentando}>
      {dados.tentando ? "Tentando…" : "Tentar de novo"}
    </button>
  );

  return (
    <section className={`pj-fx pj-fx-${loja}`} aria-label="Preço em outras lojas">
      <div className="pj-fx-topo">
        <div className={`pj-fx-bloco${melhor && !aqui ? " pj-fx-clicavel" : ""}`} onClick={() => melhor && abrir(melhor)}>
          <span className="pj-fx-marca">R$</span>
          {melhor && (
            <div>
              <small>Melhor preço</small>
              <b>{formatarPreco(melhor.preco)}</b>
            </div>
          )}
        </div>
        <div className="pj-fx-linhas">
          {dados.erro && !melhor ? (
            <div className="pj-fx-linha">
              <span>Não deu para consultar as lojas agora.</span>
              {tentar}
            </div>
          ) : !ofertas ? (
            <div className="pj-fx-linha">Comparando preços…</div>
          ) : !melhor ? (
            <div className="pj-fx-linha">
              <span>{aviso ?? "Nenhum preço encontrado."}</span>
              {aviso && tentar}
            </div>
          ) : (
            <>
              <div className="pj-fx-linha">
                {aqui ? (
                  <strong>Aqui mesmo</strong>
                ) : (
                  <button className="pj-fx-oferta" onClick={() => abrir(melhor)}>
                    na {LOJAS[melhor.loja].nome}
                  </button>
                )}
                {melhor.desconto > 0 && <em>-{melhor.desconto}%</em>}
              </div>
              {menor ? (
                <div className="pj-fx-linha pj-fx-menor" title={`${LOJAS[menor.loja].nome}, ${data(menor.em)}`}>
                  <span>Menor visto:</span>
                  <b>{formatarPreco(menor.preco)}</b>
                  <span className="pj-fx-quando">
                    ({LOJAS[menor.loja].nome}) {data(menor.em)}
                  </span>
                </div>
              ) : (
                dados.menorVisto && (
                  <div className="pj-fx-menor">
                    O menor <span className="pj-fx-visto">visto </span>desde {data(dados.menorVisto.desde)}
                  </div>
                )
              )}
            </>
          )}
        </div>
        <div className="pj-fx-acoes">
          {ofertas && melhor && (ofertas.length > 1 || aviso) && (
            <button
              className="pj-fx-mais"
              title="Ver o preço em cada loja"
              onClick={() => setAberta(!aberta)}
              aria-expanded={aberta}
            >
              {ofertas.length}
              <span className="pj-fx-mais-txt">{ofertas.length === 1 ? "loja" : "lojas"}</span>
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          <button
            className={`pj-fx-fav${dados.favorito ? " pj-ativo" : ""}`}
            onClick={dados.alternarFavorito}
            title={dados.favorito ? "Tirar dos favoritos" : "Favoritar e avisar quando baixar"}
            aria-label={dados.favorito ? "Tirar dos favoritos" : "Favoritar e avisar quando baixar"}
            aria-pressed={dados.favorito}
          >
            <Estrela ativa={dados.favorito} />
          </button>
        </div>
      </div>

      {aberta && ofertas && (
        <div className="pj-fx-lista">
          {ofertas.map((o) => {
            const { menor: barata, texto } = compareWithBest(o, ofertas);
            const nestaPagina = o.loja === loja;
            return (
              <button
                key={o.loja}
                className={`pj-fx-item${barata ? " pj-fx-barata" : ""}`}
                onClick={() => abrir(o)}
                disabled={nestaPagina}
              >
                <IconeLoja loja={o.loja} tamanho="f" />
                <span className="pj-fx-loja">
                  <strong>{LOJAS[o.loja].nome}</strong>
                  <small>
                    {nestaPagina && (
                      <>
                        <span className="pj-fx-largo">Você está aqui</span>
                        <span className="pj-fx-curto">Aqui</span>
                        {" · "}
                      </>
                    )}
                    {texto}
                  </small>
                </span>
                {o.desconto > 0 && <em>-{o.desconto}%</em>}
                <span className="pj-fx-valor">
                  {o.precoOriginal !== null && o.precoOriginal > o.preco && <s>{formatarPreco(o.precoOriginal)}</s>}
                  <b>{formatarPreco(o.preco)}</b>
                </span>
                {nestaPagina ? (
                  <span className="pj-fx-ir pj-fx-ir-aqui">Aqui</span>
                ) : (
                  <span className="pj-fx-ir">
                    <span className="pj-fx-ir-txt">Ir à loja</span>
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                      <path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                )}
              </button>
            );
          })}
          {aviso && (
            <div className="pj-fx-linha pj-fx-aviso">
              <span>{aviso}</span>
              {tentar}
            </div>
          )}
          {hasAffiliateLinks() && (
            <div className="pj-fx-aviso">Links com afiliado: você paga o mesmo preço e ajuda a manter a extensão.</div>
          )}
        </div>
      )}
    </section>
  );
}
