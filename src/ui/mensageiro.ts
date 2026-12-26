import type { Favorito, JogoDetectado, Mensagem, Oferta, SearchResult, Sugestao } from "../tipos";
import type { Promocoes } from "../lojas/promocoes";

type Resposta<T> = { ok: true; dados: T } | { ok: false; erro: string };

function enviar<T>(msg: Mensagem): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(msg, (resposta: Resposta<T> | undefined) => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      if (!resposta) return reject(new Error("sem resposta"));
      if (resposta.ok) resolve(resposta.dados);
      else reject(new Error(resposta.erro));
    });
  });
}

export const api = {
  buscar: (titulo: string, forcar = false) =>
    enviar<SearchResult>({ tipo: "BUSCAR", titulo, forcar }),
  sugerir: (termo: string) => enviar<Sugestao[]>({ tipo: "SUGERIR", termo }),
  abrir: (oferta: Oferta) => enviar<void>({ tipo: "ABRIR", oferta }),
  jogoDetectado: (jogo: JogoDetectado | null) => enviar<null>({ tipo: "JOGO_DETECTADO", jogo }),
  jogoDaAba: (abaId: number) => enviar<JogoDetectado | null>({ tipo: "JOGO_DA_ABA", abaId }),
  favoritos: () => enviar<Favorito[]>({ tipo: "FAVORITOS" }),
  alternarFavorito: (titulo: string, ofertas: Oferta[]) =>
    enviar<Favorito[]>({ tipo: "ALTERNAR_FAVORITO", titulo, ofertas }),
  verificarFavoritos: () => enviar<Favorito[]>({ tipo: "VERIFICAR_FAVORITOS" }),
  promocoes: () => enviar<Promocoes>({ tipo: "PROMOCOES" }),
};
