import type { JogoDetectado, LojaId } from "../tipos";

interface Regra {
  loja: LojaId;
  pagina: RegExp;
  seletores: string[];
}

const REGRAS: Regra[] = [
  {
    loja: "steam",
    pagina: /store\.steampowered\.com\/app\/\d+/,
    seletores: ["#appHubAppName", ".apphub_AppName"],
  },
  {
    loja: "epic",
    // a Epic usa /p/jogo e, em links antigos, /pt-BR/p/jogo
    pagina: /store\.epicgames\.com\/(?:[^/]+\/)?p\//,
    seletores: ['[data-testid="pdp-title"]', "h1"],
  },
  {
    loja: "gog",
    pagina: /www\.gog\.com\/[^/]+\/game\//,
    seletores: [".productcard-basics__title", "h1"],
  },
  {
    loja: "nuuvem",
    pagina: /www\.nuuvem\.com\/[^/]+\/item\//,
    seletores: [".product-title", "h1"],
  },
  {
    loja: "instantgaming",
    pagina: /www\.instant-gaming\.com\/[^/]+\/\d+-/,
    seletores: [".game-title", "h1"],
  },
];

// Sufixos que as lojas põem no título da página e não fazem parte do nome do jogo.
const SUFIXOS = [
  /\s+[-–]\s+PC(\s.*)?$/i, // Instant Gaming: "Hollow Knight - PC & Mac (Steam)"
  /\s+\(PC\)$/i,
  /\s+[-–]\s+(Steam|GOG\.com|Epic Games)$/i,
];

export function limparTitulo(titulo: string): string {
  let t = titulo.replace(/\s+/g, " ").trim();
  for (const s of SUFIXOS) t = t.replace(s, "");
  return t;
}

export function detectarJogo(url: string, doc: Document): JogoDetectado | null {
  const regra = REGRAS.find((r) => r.pagina.test(url));
  if (!regra) return null;
  for (const seletor of regra.seletores) {
    const texto = doc.querySelector(seletor)?.textContent;
    if (texto && texto.trim()) return { loja: regra.loja, titulo: limparTitulo(texto) };
  }
  return null;
}
