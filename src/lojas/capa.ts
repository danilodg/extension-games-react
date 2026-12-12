import type { LojaId, Oferta } from "../tipos";

// Ordem de preferência da capa: a Steam tem a imagem mais padronizada.
const ORDEM_CAPA: LojaId[] = ["steam", "epic", "gog", "nuuvem", "instantgaming"];

export function escolherCapa(ofertas: Oferta[] | null | undefined): string | null {
  if (!ofertas) return null;
  for (const loja of ORDEM_CAPA) {
    const img = ofertas.find((o) => o.loja === loja && o.imagem)?.imagem;
    if (img) return img;
  }
  return null;
}
