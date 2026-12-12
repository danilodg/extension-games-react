import { useEffect, useState } from "react";
import type { Favorito, JogoDetectado, LojaId, Sugestao } from "./tipos";
import { escolherCapa } from "./lojas/capa";
import { formatarPreco, LOJAS } from "./lojas/lojas";
import { api } from "./ui/mensageiro";
import { AvisoAfiliado, Estrela, ListaOfertas, SeloLoja, useOfertas } from "./ui/Ofertas";
import "./ui/estilos.css";
import "./popup.css";

type Aba = "pagina" | "buscar" | "favoritos";

function Comparacao({ titulo, lojaAtual }: { titulo: string; lojaAtual?: LojaId }) {
  const { ofertas, erro, favorito, alternarFavorito } = useOfertas(titulo);
  const capa = escolherCapa(ofertas);
  const [capaFalhou, setCapaFalhou] = useState(false);
  const melhor = ofertas?.[0];

  return (
    <>
      <div className={`pj-capa${capa && !capaFalhou ? "" : " pj-capa-vazia"}`}>
        {capa && !capaFalhou && (
          <img src={capa} alt="" onError={() => setCapaFalhou(true)} />
        )}
        <div className="pj-capa-info">
          <div className="pj-capa-titulo" title={titulo}>
            {titulo}
          </div>
          {melhor && (
            <div className="pj-capa-preco">
              a partir de <strong>{formatarPreco(melhor.preco)}</strong> na{" "}
              {LOJAS[melhor.loja].nome}
            </div>
          )}
        </div>
        <button
          className={`pj-icone-btn pj-capa-estrela${favorito ? " pj-ativo" : ""}`}
          onClick={alternarFavorito}
          title={favorito ? "Tirar dos favoritos" : "Favoritar e avisar quando baixar"}
          aria-pressed={favorito}
        >
          <Estrela ativa={favorito} />
        </button>
      </div>
      <ListaOfertas titulo={titulo} ofertas={ofertas} erro={erro} lojaAtual={lojaAtual} />
      <AvisoAfiliado />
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
      <div className="pj-sugestoes">
        {sugestoes.map((s) => (
          <button key={s.titulo} className="pj-sugestao" onClick={() => setEscolhido(s.titulo)}>
            {s.imagem ? <img src={s.imagem} alt="" /> : <span />}
            <span>{s.titulo}</span>
          </button>
        ))}
      </div>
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
      {favoritos.map((f) => (
        <div key={f.chave} className="pj-fav">
          {f.imagem ? (
            <img className="pj-fav-capa" src={f.imagem} alt="" />
          ) : f.lojaMenorPreco ? (
            <SeloLoja loja={f.lojaMenorPreco} />
          ) : null}
          <div className="pj-fav-info" onClick={() => abrir(f.titulo)}>
            <div className="pj-titulo">{f.titulo}</div>
            <div className="pj-detalhe">
              {f.menorPreco !== null && f.lojaMenorPreco
                ? `Menor visto: ${formatarPreco(f.menorPreco)} na ${LOJAS[f.lojaMenorPreco].nome}`
                : "Sem preço ainda"}{" "}
              · conferido {quando(f.verificadoEm)}
            </div>
          </div>
          <button className="pj-icone-btn pj-ativo" onClick={() => remover(f)} title="Remover">
            <Estrela ativa />
          </button>
        </div>
      ))}
      <button className="pj-botao" onClick={verificar} disabled={verificando}>
        {verificando ? "Conferindo preços…" : "Conferir preços agora"}
      </button>
    </>
  );
}

const App = () => {
  const [aba, setAba] = useState<Aba>("pagina");
  const [tituloFavorito, setTituloFavorito] = useState<string | null>(null);

  const abas: { id: Aba; nome: string }[] = [
    { id: "pagina", nome: "Esta página" },
    { id: "buscar", nome: "Buscar" },
    { id: "favoritos", nome: "Favoritos" },
  ];

  return (
    <div className="pj-raiz pj-popup">
      <header className="pj-cabecalho">
        <span className="pj-logo">R$</span>
        <span className="pj-nome">Promoções de Jogos</span>
      </header>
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
            {a.nome}
          </button>
        ))}
      </nav>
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
    </div>
  );
};

export default App;
