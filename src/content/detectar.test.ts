import { describe, expect, it } from "vitest";
import { detectarJogo } from "./detectar";

/** Página de mentira: todo seletor devolve o mesmo título. */
const pagina = (titulo: string) => ({ querySelector: () => ({ textContent: titulo }) }) as unknown as Document;

describe("página de jogo em cada loja", () => {
  it.each([
    ["steam", "https://store.steampowered.com/app/1091500/Cyberpunk_2077/"],
    ["epic", "https://store.epicgames.com/p/cyberpunk-2077?lang=pt-BR"],
    ["epic", "https://store.epicgames.com/pt-BR/p/cyberpunk-2077"],
    ["gog", "https://www.gog.com/en/game/cyberpunk_2077"],
    ["nuuvem", "https://www.nuuvem.com/br-pt/item/elden-ring"],
    ["instantgaming", "https://www.instant-gaming.com/pt/840-comprar-cyberpunk-2077-pc-jogo-gog-com/"],
  ])("%s: %s", (loja, url) => {
    expect(detectarJogo(url, pagina("Jogo"))).toEqual({ loja, titulo: "Jogo" });
  });

  it("página que não é de jogo fica de fora", () => {
    expect(detectarJogo("https://store.epicgames.com/pt-BR/free-games", pagina("Grátis"))).toBeNull();
    expect(detectarJogo("https://store.epicgames.com/", pagina("Loja"))).toBeNull();
    expect(detectarJogo("https://store.steampowered.com/search/?term=x", pagina("Busca"))).toBeNull();
  });
});
