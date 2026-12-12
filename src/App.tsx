import { useEffect, useState, type ReactNode } from "react";
import type { Favorito, JogoDetectado, LojaId, Sugestao } from "./tipos";
import { escolherCapa } from "./lojas/capa";
import { formatarPreco, LOJAS } from "./lojas/lojas";
import { api } from "./ui/mensageiro";
import type { FiltroPromocao } from "./lojas/promocoes";
import { InicioBusca } from "./ui/InicioBusca";
import { BlocoOfertas, Estrela, IconeLoja, useOfertas } from "./ui/Ofertas";
import { resumoFavorito } from "./ui/regras";
import "./ui/estilos.css";
import "./popup.css";

type Aba = "pagina" | "buscar" | "favoritos";

function Comparacao({ titulo, lojaAtual }: { titulo: string; lojaAtual?: LojaId }) {
  const dados = useOfertas(titulo);
  const { ofertas, favorito, alternarFavorito } = dados;
  const capa = escolherCapa(ofertas);
  const [capaFalhou, setCapaFalhou] = useState(false);

  return (
    <>
      <div className={`pj-capa${capa && !capaFalhou ? "" : " pj-capa-vazia"}`}>
        {capa && !capaFalhou && (
          <img className="pj-capa-img" src={capa} alt="" onError={() => setCapaFalhou(true)} />
        )}
        <div className="pj-capa-info">
          <div className="pj-capa-titulo" title={titulo}>
            {titulo}
          </div>
          {ofertas && ofertas.length > 0 && (
            <div className="pj-capa-lojas" aria-label="Lojas que vendem o jogo">
              {ofertas.map((o) => (
                <IconeLoja key={o.loja} loja={o.loja} tamanho="p" />
              ))}
            </div>
          )}
        </div>
        <button
          className={`pj-capa-estrela${favorito ? " pj-ativo" : ""}`}
          onClick={alternarFavorito}
          title={favorito ? "Tirar dos favoritos" : "Favoritar e avisar quando baixar"}
          aria-pressed={favorito}
        >
          <Estrela ativa={favorito} />
        </button>
      </div>
      <BlocoOfertas {...dados} titulo={titulo} lojaAtual={lojaAtual} tema="padrao" />
    </>
  );
}

function AbaPagina() {
  const [jogo, setJogo] = useState<JogoDetectado | null | undefined>(undefined);

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, ([aba]) => {
      if (aba?.id === undefined) return setJogo(null);
      api
        .jogoDaAba(aba.id)
        .then(setJogo)
        .catch(() => setJogo(null));
    });
  }, []);

  if (jogo === undefined) return null;
  if (!jogo) {
    return (
      <p className="pj-dica">
        Abra a página de um jogo na Steam, Epic, GOG, Nuuvem ou Instant Gaming, ou use a aba
        Buscar.
      </p>
    );
  }
  return <Comparacao titulo={jogo.titulo} lojaAtual={jogo.loja} />;
}

function AbaBuscar() {
  const [termo, setTermo] = useState("");
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroPromocao>("todas");
  const vazio = termo.trim().length < 2;

  useEffect(() => {
    const t = termo.trim();
    if (t.length < 2) {
      setSugestoes([]);
      return;
    }
    let ativo = true;
    const espera = setTimeout(() => {
      api
        .sugerir(t)
        .then((s) => ativo && setSugestoes(s))
        .catch(() => ativo && setSugestoes([]));
    }, 300);
    return () => {
      ativo = false;
      clearTimeout(espera);
    };
  }, [termo]);

  if (escolhido) {
    return (
      <>
        <button className="pj-voltar" onClick={() => setEscolhido(null)}>
          ← voltar à busca
        </button>
        <Comparacao titulo={escolhido} />
      </>
    );
  }

  return (
    <>
      <input
        className="pj-campo"
        placeholder="Nome do jogo"
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        autoFocus
      />
      {vazio ? (
        <InicioBusca abrir={setEscolhido} filtro={filtro} setFiltro={setFiltro} />
      ) : (
        <div className="pj-sugestoes">
          {sugestoes.map((s) => (
            <button key={s.titulo} className="pj-sugestao" onClick={() => setEscolhido(s.titulo)}>
              {s.imagem ? <img src={s.imagem} alt="" /> : <span />}
              <span>{s.titulo}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function quando(ms: number | null): string {
  if (!ms) return "nunca";
  const minutos = Math.round((Date.now() - ms) / 60000);
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.round(minutos / 60);
  return horas < 24 ? `há ${horas} h` : `há ${Math.round(horas / 24)} d`;
}

function AbaFavoritos({ abrir }: { abrir: (titulo: string) => void }) {
  const [favoritos, setFavoritos] = useState<Favorito[] | null>(null);
  const [verificando, setVerificando] = useState(false);

  useEffect(() => {
    api.favoritos().then(setFavoritos).catch(() => setFavoritos([]));
  }, []);

  const remover = (f: Favorito) =>
    api.alternarFavorito(f.titulo, []).then(setFavoritos).catch(() => undefined);

  const verificar = () => {
    setVerificando(true);
    api
      .verificarFavoritos()
      .then(setFavoritos)
      .catch(() => undefined)
      .finally(() => setVerificando(false));
  };

  if (!favoritos) return null;
  if (favoritos.length === 0) {
    return (
      <p className="pj-dica">
        Toque na estrela de um jogo para favoritar. A extensão confere os preços a cada 6 horas e
        avisa quando baixar.
      </p>
    );
  }

  return (
    <>
      <div className="pj-sec-titulo">Seus favoritos · {favoritos.length}</div>
      {favoritos.map((f) => {
        const r = resumoFavorito(f);
        return (
          <div key={f.chave} className={`pj-fav${r.baixou ? " pj-fav-baixou" : ""}`}>
            <button className="pj-fav-abrir" onClick={() => abrir(f.titulo)} title="Ver preços">
              {f.imagem ? (
                <img className="pj-fav-capa" src={f.imagem} alt="" />
              ) : (
                <span className="pj-fav-capa" />
              )}
              <span className="pj-fav-info">
                <span className="pj-titulo">{f.titulo}</span>
                <span className="pj-detalhe">
                  {r.preco === null || !r.loja ? (
                    "Sem preço ainda"
                  ) : r.baixou ? (
                    <>
                      agora <em>{formatarPreco(r.preco)}</em> na {LOJAS[r.loja].nome} · −{r.queda}%
                    </>
                  ) : (
                    <>
                      {f.ofertaAtual ? "menor preço" : "menor visto"} {formatarPreco(r.preco)} ·{" "}
                      {LOJAS[r.loja].nome}
                    </>
                  )}
                </span>
                <span className="pj-fav-rodape">
                  {r.baixou && <span className="pj-baixou">baixou</span>}
                  <span className="pj-detalhe">conferido {quando(f.verificadoEm)}</span>
                </span>
              </span>
            </button>
            {r.loja && <IconeLoja loja={r.loja} tamanho="p" />}
            <button className="pj-icone-btn pj-ativo" onClick={() => remover(f)} title="Tirar dos favoritos">
              <Estrela ativa />
            </button>
          </div>
        );
      })}
      <button className="pj-botao" onClick={verificar} disabled={verificando}>
        {verificando ? "Conferindo preços…" : "Conferir preços agora"}
      </button>
    </>
  );
}

const App = () => {
  const [aba, setAba] = useState<Aba>("pagina");
  const [tituloFavorito, setTituloFavorito] = useState<string | null>(null);

  const abas: { id: Aba; nome: string; icone: ReactNode }[] = [
    {
      id: "pagina",
      nome: "Esta página",
      icone: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18" />
        </svg>
      ),
    },
    {
      id: "buscar",
      nome: "Buscar",
      icone: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      ),
    },
    {
      id: "favoritos",
      nome: "Favoritos",
      icone: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="pj-raiz pj-popup">
      <header className="pj-cabecalho">
        <span className="pj-logo">R$</span>
        <span className="pj-nome">Promoções de Jogos</span>
      </header>
      <main className="pj-conteudo">
        {aba === "pagina" && <AbaPagina />}
        {aba === "buscar" && <AbaBuscar />}
        {aba === "favoritos" &&
          (tituloFavorito ? (
            <>
              <button className="pj-voltar" onClick={() => setTituloFavorito(null)}>
                ← favoritos
              </button>
              <Comparacao titulo={tituloFavorito} />
            </>
          ) : (
            <AbaFavoritos abrir={setTituloFavorito} />
          ))}
      </main>
      <nav className="pj-abas" role="tablist">
        {abas.map((a) => (
          <button
            key={a.id}
            role="tab"
            className="pj-aba"
            aria-selected={aba === a.id}
            onClick={() => {
              setAba(a.id);
              setTituloFavorito(null);
            }}
          >
            {a.icone}
            <span>{a.nome}</span>
          </button>
        ))}
      </nav>
    </div>
  );
};

export default App;
