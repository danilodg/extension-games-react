import type { Favorito, JogoDetectado, LowestSeen, Mensagem, Oferta, SearchResult } from "../tipos";
import { buscarOfertas, buscarPromocoes, sugerirJogos } from "../lojas/buscar";
import type { Promocoes } from "../lojas/promocoes";
import { formatarPreco, LOJAS } from "../lojas/lojas";
import { normalizar } from "../lojas/titulos";
import { montarLinkAfiliado } from "../config/afiliados";
import { updateLowestSeen } from "./lowest-seen";
import { lastKnownPrice, novoFavorito, verificarFavorito } from "./favoritos";

const CACHE_MS = 30 * 60 * 1000;
/** Com alguma loja falhando, a comparação vale bem menos tempo. */
const CACHE_FALHA_MS = 2 * 60 * 1000;
const CACHE_PROMOCOES_MS = 3 * 60 * 60 * 1000;
/** Com alguma loja falhando, tenta de novo bem antes. */
const CACHE_PROMOCOES_FALHA_MS = 10 * 60 * 1000;
const ALARME_FAVORITOS = "verificar-favoritos";
const INTERVALO_FAVORITOS_MIN = 6 * 60;

// ---------- busca com cache (storage.session some ao fechar o navegador) ----------
async function ofertasComCache(titulo: string, forcar = false): Promise<SearchResult> {
  const chave = `ofertas:${normalizar(titulo)}`;
  if (!forcar) {
    const salvo = (await chrome.storage.session.get(chave))[chave] as
      | (SearchResult & { em: number })
      | undefined;
    const validade = salvo?.falhas.length ? CACHE_FALHA_MS : CACHE_MS;
    if (salvo && Date.now() - salvo.em < validade) {
      return { ofertas: salvo.ofertas, falhas: salvo.falhas, menorVisto: salvo.menorVisto };
    }
  }
  const busca = await buscarOfertas(titulo);
  const resultado = { ...busca, menorVisto: await registrarMenorVisto(titulo, busca.ofertas[0]) };
  await chrome.storage.session.set({ [chave]: { em: Date.now(), ...resultado } });
  return resultado;
}

// ---------- menor preço visto (fica no navegador, uma chave por jogo) ----------
async function registrarMenorVisto(titulo: string, melhor: Oferta | undefined): Promise<LowestSeen | null> {
  const chave = `menor:${normalizar(titulo)}`;
  const anterior = (await chrome.storage.local.get(chave))[chave] as LowestSeen | undefined;
  const novo = updateLowestSeen(anterior, melhor, Date.now());
  if (novo && novo !== anterior) await chrome.storage.local.set({ [chave]: novo });
  return novo;
}

// ---------- promoções do momento (tela inicial da aba Buscar), cache de 3 h ----------
async function promocoesComCache(): Promise<Promocoes> {
  const salvo = (await chrome.storage.session.get("promocoes")).promocoes as Promocoes | undefined;
  const validade = salvo?.falhas.length ? CACHE_PROMOCOES_FALHA_MS : CACHE_PROMOCOES_MS;
  if (salvo && Date.now() - salvo.em < validade) return salvo;
  const novas = await buscarPromocoes();
  await chrome.storage.session.set({ promocoes: novas });
  return novas;
}

// ---------- clique: só aqui o link de afiliado é montado ----------
async function abrirOferta(oferta: Oferta): Promise<void> {
  await chrome.tabs.create({ url: montarLinkAfiliado(oferta.loja, oferta.url) });
}

// ---------- favoritos ----------
async function lerFavoritos(): Promise<Favorito[]> {
  const { favoritos = [] } = (await chrome.storage.local.get("favoritos")) as {
    favoritos?: Favorito[];
  };
  return favoritos;
}

async function alternarFavorito(titulo: string, ofertas: Oferta[]): Promise<Favorito[]> {
  const favoritos = await lerFavoritos();
  const chave = normalizar(titulo);
  const novos = favoritos.some((f) => f.chave === chave)
    ? favoritos.filter((f) => f.chave !== chave)
    : [...favoritos, novoFavorito(titulo, ofertas, Date.now())];
  await chrome.storage.local.set({ favoritos: novos });
  return novos;
}

async function verificarFavoritos(): Promise<Favorito[]> {
  const favoritos = await lerFavoritos();
  const atualizados: Favorito[] = [];
  for (const fav of favoritos) {
    const { ofertas, falhas } = await ofertasComCache(fav.titulo, true);
    const { favorito, aviso } = verificarFavorito(fav, ofertas, Date.now(), falhas);
    atualizados.push(favorito);
    if (aviso) await avisarPromocao(fav, aviso);
  }
  // relê para não perder favorito adicionado durante a verificação
  const atuais = await lerFavoritos();
  const porChave = new Map(atualizados.map((f) => [f.chave, f]));
  const final = atuais.map((f) => porChave.get(f.chave) ?? f);
  await chrome.storage.local.set({ favoritos: final });
  return final;
}

async function avisarPromocao(fav: Favorito, oferta: Oferta): Promise<void> {
  const id = `promo:${fav.chave}:${Date.now()}`;
  const anterior = lastKnownPrice(fav);
  const antes = anterior !== null ? ` (antes ${formatarPreco(anterior)})` : "";
  const queda =
    anterior !== null && anterior > 0 ? Math.round((1 - oferta.preco / anterior) * 100) : 0;
  await chrome.storage.local.set({ [id]: oferta });
  chrome.notifications.create(id, {
    type: "basic",
    iconUrl: "icons/128.png",
    title: queda > 0 ? `${fav.titulo} baixou ${queda}%` : `Promoção: ${fav.titulo}`,
    message: `${formatarPreco(oferta.preco)} na ${LOJAS[oferta.loja].nome}${antes}`,
    buttons: [{ title: "Ver oferta" }],
    priority: 2,
  });
}

// Botão "Ver oferta" ou clique na notificação: abre a loja (o link de afiliado
// é montado só aqui, em abrirOferta).
async function abrirDaNotificacao(id: string): Promise<void> {
  const oferta = (await chrome.storage.local.get(id))[id] as Oferta | undefined;
  if (oferta) await abrirOferta(oferta);
  await chrome.storage.local.remove(id);
  chrome.notifications.clear(id);
}

chrome.notifications.onClicked.addListener((id) => {
  abrirDaNotificacao(id);
});

chrome.notifications.onButtonClicked.addListener((id, botao) => {
  if (botao === 0) abrirDaNotificacao(id);
});

chrome.notifications.onClosed.addListener((id) => {
  chrome.storage.local.remove(id);
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(ALARME_FAVORITOS, {
    periodInMinutes: INTERVALO_FAVORITOS_MIN,
    delayInMinutes: 1,
  });
});

chrome.alarms.onAlarm.addListener((alarme) => {
  if (alarme.name === ALARME_FAVORITOS) verificarFavoritos();
});

// ---------- selo no ícone quando há preço melhor fora da loja atual ----------
async function atualizarSelo(abaId: number, jogo: JogoDetectado | null): Promise<void> {
  await chrome.action.setBadgeText({ tabId: abaId, text: "" });
  if (!jogo) return;
  const { ofertas, falhas } = await ofertasComCache(jogo.titulo);
  // sem o preço da loja da página não dá para dizer que fora dela é melhor
  if (falhas.includes(jogo.loja)) return;
  const melhor = ofertas[0];
  const naLoja = ofertas.find((o) => o.loja === jogo.loja);
  if (melhor && melhor.loja !== jogo.loja && (!naLoja || melhor.preco < naLoja.preco)) {
    await chrome.action.setBadgeBackgroundColor({ tabId: abaId, color: "#22c55e" });
    await chrome.action.setBadgeText({ tabId: abaId, text: "↓" });
  }
}

// ---------- mensagens do painel e do popup ----------
chrome.runtime.onMessage.addListener((msg: Mensagem, remetente, responder) => {
  const tratar = async (): Promise<unknown> => {
    switch (msg.tipo) {
      case "BUSCAR":
        return ofertasComCache(msg.titulo, msg.forcar);
      case "SUGERIR":
        return sugerirJogos(msg.termo);
      case "ABRIR":
        return abrirOferta(msg.oferta);
      case "JOGO_DETECTADO": {
        const abaId = remetente.tab?.id;
        if (abaId === undefined) return null;
        await chrome.storage.session.set({ [`aba:${abaId}`]: msg.jogo });
        await atualizarSelo(abaId, msg.jogo);
        return null;
      }
      case "JOGO_DA_ABA": {
        const chave = `aba:${msg.abaId}`;
        return (await chrome.storage.session.get(chave))[chave] ?? null;
      }
      case "FAVORITOS":
        return lerFavoritos();
      case "ALTERNAR_FAVORITO":
        return alternarFavorito(msg.titulo, msg.ofertas);
      case "VERIFICAR_FAVORITOS":
        return verificarFavoritos();
      case "PROMOCOES":
        return promocoesComCache();
    }
  };
  tratar()
    .then((dados) => responder({ ok: true, dados }))
    .catch((erro: unknown) => responder({ ok: false, erro: String(erro) }));
  return true;
});

chrome.tabs.onRemoved.addListener((abaId) => {
  chrome.storage.session.remove(`aba:${abaId}`);
});
