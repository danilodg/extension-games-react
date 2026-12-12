export type LojaId = "steam" | "epic" | "gog" | "nuuvem" | "instantgaming";

export interface Oferta {
  loja: LojaId;
  titulo: string;
  preco: number;
  precoOriginal: number | null;
  desconto: number;
  url: string;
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
  adicionadoEm: number;
  verificadoEm: number | null;
}

export interface Sugestao {
  titulo: string;
  imagem: string;
}

export type Mensagem =
  | { tipo: "BUSCAR"; titulo: string }
  | { tipo: "SUGERIR"; termo: string }
  | { tipo: "ABRIR"; oferta: Oferta }
  | { tipo: "JOGO_DETECTADO"; jogo: JogoDetectado | null }
  | { tipo: "JOGO_DA_ABA"; abaId: number }
  | { tipo: "FAVORITOS" }
  | { tipo: "ALTERNAR_FAVORITO"; titulo: string; ofertas: Oferta[] }
  | { tipo: "VERIFICAR_FAVORITOS" };
