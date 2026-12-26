export type LojaId = "steam" | "epic" | "gog" | "nuuvem" | "instantgaming";

export interface Oferta {
  loja: LojaId;
  titulo: string;
  preco: number;
  precoOriginal: number | null;
  desconto: number;
  url: string;
  /** Capa do jogo, quando a loja informa. */
  imagem?: string;
  /**
   * Plataforma da chave quando a loja revende chave de outra (ex.: "Steam",
   * "GOG.com"). Vem da Instant Gaming e da Nuuvem.
   */
  chave?: string;
}

/** Resposta da comparação: as ofertas e as lojas que não deu para consultar. */
export interface SearchResult {
  ofertas: Oferta[];
  falhas: LojaId[];
  menorVisto?: LowestSeen | null;
}

/** Menor preço que a extensão já viu para um jogo, guardado neste navegador. */
export interface LowestSeen {
  loja: LojaId;
  preco: number;
  /** Quando esteve nesse preço pela última vez. */
  em: number;
  /** Quando a extensão viu o jogo pela primeira vez. */
  desde: number;
}

export interface JogoDetectado {
  titulo: string;
  loja: LojaId;
}

export interface Favorito {
  chave: string;
  titulo: string;
  menorPreco: number | null;
  lojaMenorPreco: LojaId | null;
  imagem?: string | null;
  adicionadoEm: number;
  verificadoEm: number | null;
  /** Melhor oferta encontrada na última verificação. */
  ofertaAtual?: Oferta | null;
  /** Melhor preço da verificação anterior: compara com o atual para saber se baixou. */
  precoAnterior?: number | null;
}

export interface Sugestao {
  titulo: string;
  imagem: string;
}

export type Mensagem =
  | { tipo: "BUSCAR"; titulo: string; forcar?: boolean }
  | { tipo: "SUGERIR"; termo: string }
  | { tipo: "ABRIR"; oferta: Oferta }
  | { tipo: "JOGO_DETECTADO"; jogo: JogoDetectado | null }
  | { tipo: "JOGO_DA_ABA"; abaId: number }
  | { tipo: "FAVORITOS" }
  | { tipo: "ALTERNAR_FAVORITO"; titulo: string; ofertas: Oferta[] }
  | { tipo: "VERIFICAR_FAVORITOS" }
  | { tipo: "PROMOCOES" };
