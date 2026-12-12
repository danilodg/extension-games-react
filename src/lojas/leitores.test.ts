import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lerEpic, lerGog, lerInstantGaming, lerNuuvem, lerSteam } from "./leitores";
import { normalizar, pontuar } from "./titulos";

const fixture = (nome: string) =>
  readFileSync(join(__dirname, "__fixtures__", nome), "utf8");

describe("títulos", () => {
  it("normaliza acentos, símbolos e pontuação", () => {
    expect(normalizar("Cyberpunk 2077™: Edição Definitiva")).toBe("cyberpunk 2077 edicao definitiva");
  });

  it("aceita outra edição do mesmo jogo, recusa DLC", () => {
    expect(pontuar("Cyberpunk 2077", "Cyberpunk 2077")).toBe(100);
    expect(pontuar("Cyberpunk 2077", "Cyberpunk 2077: Ultimate Edition")).toBe(80);
    expect(pontuar("Cyberpunk 2077", "Cyberpunk 2077: Phantom Liberty")).toBe(0);
    expect(pontuar("Cyberpunk 2077", "Cyberpunk 2077 REDmod")).toBe(0);
  });
});

describe("leitores das lojas (respostas reais de 12/12/2026)", () => {
  it("Steam: jogo base em reais", () => {
    expect(lerSteam(fixture("steam.json"), "Cyberpunk 2077")).toEqual({
      loja: "steam",
      titulo: "Cyberpunk 2077",
      preco: 199.9,
      precoOriginal: null,
      desconto: 0,
      url: "https://store.steampowered.com/app/1091500/",
    });
  });

  it("Epic: preço com desconto e link pt-BR", () => {
    expect(lerEpic(fixture("epic.json"), "Cyberpunk 2077")).toEqual({
      loja: "epic",
      titulo: "Cyberpunk 2077",
      preco: 59.97,
      precoOriginal: 199.9,
      desconto: 70,
      url: "https://store.epicgames.com/pt-BR/p/cyberpunk-2077",
    });
  });

  it("GOG: prefere o título exato à Ultimate Edition", () => {
    const o = lerGog(fixture("gog.json"), "Cyberpunk 2077");
    expect(o?.titulo).toBe("Cyberpunk 2077");
    expect(o?.preco).toBe(59.95);
    expect(o?.url).toBe("https://www.gog.com/pt/game/cyberpunk_2077");
  });

  it("Instant Gaming: ignora DLC, sem estoque e console", () => {
    const o = lerInstantGaming(fixture("instantgaming.html"), "Cyberpunk 2077");
    expect(o?.titulo).toBe("Cyberpunk 2077");
    expect(o?.preco).toBe(195.03);
    expect(o?.precoOriginal).toBe(372.72);
    expect(o?.url).toMatch(/^https:\/\/www\.instant-gaming\.com\/pt\/\d+-comprar-.+\/$/);
  });

  it("Nuuvem: recusa versão de Xbox", () => {
    expect(lerNuuvem(fixture("nuuvem.html"), "Cyberpunk 2077")).toBeNull();
  });

  it("Nuuvem: aceita versão de PC", () => {
    const pc = JSON.stringify({
      name: "Hades",
      price: 47.49,
      url: "https://www.nuuvem.com/br-pt/item/hades",
      ga4_item: { item_category: "PC" },
    }).replace(/"/g, "&quot;");
    const html = `<div data-wishlist-button-product-data-value="${pc}"></div>`;
    expect(lerNuuvem(html, "Hades")).toMatchObject({ loja: "nuuvem", preco: 47.49 });
  });
});
