import type { LojaId } from "../tipos";

export const LOJAS: Record<LojaId, { nome: string; cor: string; sigla: string }> = {
  steam: { nome: "Steam", cor: "#2a475e", sigla: "ST" },
  epic: { nome: "Epic Games", cor: "#313131", sigla: "EP" },
  gog: { nome: "GOG", cor: "#86328a", sigla: "GOG" },
  nuuvem: { nome: "Nuuvem", cor: "#0a5cc2", sigla: "NV" },
  instantgaming: { nome: "Instant Gaming", cor: "#ff5400", sigla: "IG" },
};

const formatador = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarPreco(valor: number): string {
  return valor === 0 ? "Grátis" : formatador.format(valor);
}
