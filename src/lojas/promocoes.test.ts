import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Oferta } from "../tipos";
import {
  filtrarPromocoes,
  intercalar,
  lerGratisEpic,
  lerPromocoesGog,
  lerPromocoesSteam,
} from "./promocoes";
import { lerDestaques, lojaDaUrl, urlDestaques } from "./destaques";
import { lerConfigSupabase } from "../config/supabase";

const fixture = (nome: string) => readFileSync(join(__dirname, "__fixtures__", nome), "utf8");

// as respostas foram gravadas em 12/12/2026; a Epic tinha um grátis de 10 a 17/12
const DIA_DA_GRAVACAO = Date.parse("2026-12-12T18:00:00Z");

describe("promoções da Steam (featuredcategories)", () => {
  const ofertas = lerPromocoesSteam(fixture("promocoes-steam.json"));

  it("lê as ofertas em reais, com desconto e capa", () => {
    expect(ofertas).toHaveLength(10);
    expect(ofertas[0]).toEqual({
      loja: "steam",
      titulo: "Spyro™ Reignited Trilogy",
      preco: 21.99,
      precoOriginal: 219.9,
      desconto: 90,
      url: "https://store.steampowered.com/app/996580",
      imagem: expect.stringContaining("/apps/996580/header.jpg"),
    });
  });

  it("pacote (type 1) aponta para /sub/", () => {
    const pacote = ofertas.find((o) => o.titulo.startsWith("Dying Light 2"));
    expect(pacote?.url).toBe("https://store.steampowered.com/sub/129576");
  });

  it("resposta sem specials não quebra", () => {
    expect(lerPromocoesSteam("{}")).toEqual([]);
  });
});

describe("grátis da Epic (freeGamesPromotions)", () => {
  const json = fixture("promocoes-epic.json");

  it("pega o grátis da semana e ignora o Mystery Game", () => {
    const ofertas = lerGratisEpic(json, DIA_DA_GRAVACAO);
    expect(ofertas).toHaveLength(1);
    expect(ofertas[0]).toMatchObject({
      loja: "epic",
      titulo: "Skull and Bones Deluxe Edition",
      preco: 0,
      url: "https://store.epicgames.com/pt-BR/p/skull-and-bones--deluxe-edition",
    });
    expect(ofertas[0].imagem).toContain("cdn1.epicgames.com");
  });

  it("fora do período da promoção não é grátis", () => {
    expect(lerGratisEpic(json, Date.parse("2026-12-18T00:00:00Z"))).toEqual([]);
    expect(lerGratisEpic(json, Date.parse("2026-12-09T00:00:00Z"))).toEqual([]);
  });

  it("com preço acima de zero não entra", () => {
    const dados = JSON.parse(json);
    dados.data.Catalog.searchStore.elements[1].price.totalPrice.discountPrice = 4999;
    expect(lerGratisEpic(JSON.stringify(dados), DIA_DA_GRAVACAO)).toEqual([]);
  });
});

describe("promoções da GOG (catálogo em alta com desconto)", () => {
  const ofertas = lerPromocoesGog(fixture("promocoes-gog.json"));

  it("lê preço final e base em reais", () => {
    expect(ofertas).toHaveLength(20);
    expect(ofertas[0]).toMatchObject({
      loja: "gog",
      titulo: "FINAL FANTASY X/X-2 HD Remaster",
      preco: 22.39,
      precoOriginal: 55.99,
      desconto: 60,
      url: "https://www.gog.com/pt/game/final_fantasy_xx2_hd_remaster",
    });
    expect(ofertas[0].imagem).toMatch(/^https:\/\/images\.gog-statics\.com\//);
  });

  it("sem finalMoney usa o texto do preço", () => {
    const json = JSON.stringify({
      products: [
        { title: "X", storeLink: "https://www.gog.com/en/game/x", price: { final: "R$ 1.234,50", base: "R$ 2.000,00" } },
      ],
    });
    expect(lerPromocoesGog(json)[0]).toMatchObject({ preco: 1234.5, precoOriginal: 2000, desconto: 38 });
  });
});

describe("ordem da vitrine", () => {
  const o = (loja: Oferta["loja"], n: number): Oferta => ({
    loja,
    titulo: `${loja}${n}`,
    preco: n,
    precoOriginal: null,
    desconto: 0,
    url: "u",
  });

  it("intercala as lojas e para no máximo", () => {
    const r = intercalar([[o("steam", 1), o("steam", 2), o("steam", 3)], [o("epic", 1)], [o("gog", 1), o("gog", 2)]], 5);
    expect(r.map((x) => x.titulo)).toEqual(["steam1", "epic1", "gog1", "steam2", "gog2"]);
  });

  it("Todas mostra até 20; uma loja mostra a vitrine dela inteira", () => {
    const porLoja = {
      steam: lerPromocoesSteam(fixture("promocoes-steam.json")),
      epic: lerGratisEpic(fixture("promocoes-epic.json"), DIA_DA_GRAVACAO),
      gog: lerPromocoesGog(fixture("promocoes-gog.json")),
    };
    const todas = filtrarPromocoes({ porLoja }, "todas");
    expect(todas).toHaveLength(20);
    expect(todas.slice(0, 3).map((x) => x.loja)).toEqual(["steam", "epic", "gog"]);
    expect(filtrarPromocoes({ porLoja }, "gog")).toHaveLength(20);
    expect(filtrarPromocoes({ porLoja }, "epic")).toHaveLength(1);
  });
});

describe("destaques do Supabase", () => {
  const agora = Date.parse("2026-12-12T12:00:00Z");

  it("ordena, confere período e aceita só link https das lojas", () => {
    const json = JSON.stringify([
      { id: 3, titulo: "Hades", ordem: 2, ativo: true, url: "https://store.steampowered.com/app/1145360", rotulo: "Recomendado" },
      { id: 1, titulo: " Celeste ", ordem: 1, ativo: true, loja: "gog", url: "https://evil.example.com/x", imagem: "http://insegura/img.jpg" },
      { id: 2, titulo: "Expirado", ordem: 0, ativo: true, fim: "2026-12-01T00:00:00Z" },
      { id: 4, titulo: "Futuro", ordem: 0, ativo: true, inicio: "2027-01-01T00:00:00Z" },
      { id: 5, titulo: "Desligado", ordem: 0, ativo: false },
      { id: 6, titulo: "", ordem: 0, ativo: true },
    ]);
    expect(lerDestaques(json, agora)).toEqual([
      { id: 1, titulo: "Celeste", loja: "gog", url: null, imagem: null, rotulo: null, ordem: 1 },
      {
        id: 3,
        titulo: "Hades",
        loja: "steam",
        url: "https://store.steampowered.com/app/1145360",
        imagem: null,
        rotulo: "Recomendado",
        ordem: 2,
      },
    ]);
  });

  it("resposta de erro do PostgREST vira lista vazia", () => {
    expect(lerDestaques(JSON.stringify({ message: "permission denied" }), agora)).toEqual([]);
  });

  it("descobre a loja pelo domínio", () => {
    expect(lojaDaUrl("https://www.gog.com/pt/game/x")).toBe("gog");
    expect(lojaDaUrl("https://store.epicgames.com/pt-BR/p/x")).toBe("epic");
    expect(lojaDaUrl("https://gog.com.evil.net/")).toBeNull();
    expect(lojaDaUrl("javascript:alert(1)")).toBeNull();
  });

  it("sem URL ou chave no ambiente, não há Supabase", () => {
    expect(lerConfigSupabase({})).toBeNull();
    expect(lerConfigSupabase({ VITE_SUPABASE_URL: "https://abc.supabase.co" })).toBeNull();
    const cfg = lerConfigSupabase({ VITE_SUPABASE_URL: "https://abc.supabase.co/", VITE_SUPABASE_ANON_KEY: "k" });
    expect(cfg).toEqual({ url: "https://abc.supabase.co", chaveAnon: "k" });
    expect(urlDestaques(cfg!)).toBe(
      "https://abc.supabase.co/rest/v1/destaques?select=id,titulo,loja,url,imagem,rotulo,ordem,ativo,inicio,fim&order=ordem.asc,id.asc",
    );
  });
});
