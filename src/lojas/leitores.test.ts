import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lerEpic, lerGog, lerInstantGaming, lerNuuvem, lerSteam } from "./leitores";
import { normalizar, pontuar } from "./titulos";
import { escolherCapa } from "./capa";
import { limparTitulo } from "../content/detectar";
import type { Oferta } from "../tipos";

describe("título lido na página", () => {
  it("tira a plataforma que a Instant Gaming põe no nome", () => {
    expect(limparTitulo("Hollow Knight - PC & Mac (Steam)")).toBe("Hollow Knight");
    expect(limparTitulo("Cyberpunk 2077 - PC (GOG.com)")).toBe("Cyberpunk 2077");
  });

  it("não corta nomes que só começam com PC", () => {
    expect(limparTitulo("PC Building Simulator")).toBe("PC Building Simulator");
    expect(limparTitulo("Hades")).toBe("Hades");
  });
});

describe("capa", () => {
  const o = (loja: Oferta["loja"], imagem?: string): Oferta => ({
    loja,
    titulo: "x",
    preco: 1,
    precoOriginal: null,
    desconto: 0,
    url: "u",
    ...(imagem ? { imagem } : {}),
  });

  it("prefere a da Steam, mesmo não sendo a mais barata", () => {
    expect(escolherCapa([o("nuuvem", "n.jpg"), o("steam", "s.jpg")])).toBe("s.jpg");
  });

  it("usa outra loja quando a Steam não tem", () => {
    expect(escolherCapa([o("instantgaming"), o("gog", "g.png")])).toBe("g.png");
    expect(escolherCapa([o("instantgaming")])).toBeNull();
  });
});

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
      imagem:
        "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg",
    });
  });

  it("Epic: preço com desconto e link pt-BR", () => {
    const o = lerEpic(fixture("epic.json"), "Cyberpunk 2077");
    expect(o).toMatchObject({
      loja: "epic",
      titulo: "Cyberpunk 2077",
      preco: 59.97,
      precoOriginal: 199.9,
      desconto: 70,
      url: "https://store.epicgames.com/pt-BR/p/cyberpunk-2077",
    });
    // imagem larga, já pedida em tamanho pequeno à CDN
    expect(o?.imagem).toMatch(/^https:\/\/cdn1\.epicgames\.com\/.+\?resize=1&w=480/);
  });

  it("GOG: prefere o título exato à Ultimate Edition", () => {
    const o = lerGog(fixture("gog.json"), "Cyberpunk 2077");
    expect(o?.titulo).toBe("Cyberpunk 2077");
    expect(o?.preco).toBe(59.95);
    expect(o?.url).toBe("https://www.gog.com/pt/game/cyberpunk_2077");
    expect(o?.imagem).toMatch(/^https:\/\/images\.gog-statics\.com\//);
  });

  it("Instant Gaming: ignora DLC, sem estoque e console", () => {
    const o = lerInstantGaming(fixture("instantgaming.html"), "Cyberpunk 2077");
    expect(o?.titulo).toBe("Cyberpunk 2077");
    expect(o?.preco).toBe(195.03);
    expect(o?.precoOriginal).toBe(372.72);
    expect(o?.url).toMatch(/^https:\/\/www\.instant-gaming\.com\/pt\/\d+-comprar-.+\/$/);
    expect(o?.chave).toBe("GOG.com");
  });

  it("Instant Gaming: lê a plataforma da chave (campo platform/type)", () => {
    const hits = [
      { name: "Hades", prod_id: 1, seo_name: "hades-pc-gog", is_dlc: 0, has_stock: 1, platform_names: ["PC"], type: "GOG.com", price_converted: "30.00" },
    ];
    const html = `<script>window.searchResults = ${JSON.stringify({ hits })};</script>`;
    expect(lerInstantGaming(html, "Hades")?.chave).toBe("GOG.com");
  });

  it("Nuuvem: recusa versão de Xbox", () => {
    expect(lerNuuvem(fixture("nuuvem.html"), "Cyberpunk 2077")).toBeNull();
  });

  it("Nuuvem: aceita versão de PC", () => {
    const pc = JSON.stringify({
      name: "Hades",
      price: 47.49,
      url: "https://www.nuuvem.com/br-pt/item/hades",
      ga4_item: { item_category: "PC", item_category3: "Steam" },
    }).replace(/"/g, "&quot;");
    const html = `<div data-wishlist-button-product-data-value="${pc}"></div>`;
    expect(lerNuuvem(html, "Hades")).toMatchObject({ loja: "nuuvem", preco: 47.49, chave: "Steam" });
  });
});
