import type { LojaId } from "../tipos";

export const LOJAS: Record<LojaId, { nome: string }> = {
  steam: { nome: "Steam" },
  epic: { nome: "Epic Games" },
  gog: { nome: "GOG" },
  nuuvem: { nome: "Nuuvem" },
  instantgaming: { nome: "Instant Gaming" },
};

const formatador = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarPreco(valor: number): string {
  return valor === 0 ? "Grátis" : formatador.format(valor);
}
