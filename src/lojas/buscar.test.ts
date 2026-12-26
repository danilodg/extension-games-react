import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buscarOfertas } from "./buscar";
import { toSearchTerm } from "./titulos";

const fixture = (nome: string) => readFileSync(join(__dirname, "__fixtures__", nome), "utf8");

const RESPOSTAS: Record<string, string> = {
  "store.steampowered.com": fixture("steam.json"),
  "store.epicgames.com": fixture("epic.json"),
  "catalog.gog.com": fixture("gog.json"),
  "www.nuuvem.com": fixture("nuuvem.html"),
  "www.instant-gaming.com": fixture("instantgaming.html"),
};

let pedidos: URL[] = [];

/** Lojas de mentira com as respostas gravadas; as de `foraDoAr` devolvem 403. */
function dublarLojas(foraDoAr: string[] = [], respostas = RESPOSTAS): void {
  vi.stubGlobal("fetch", async (endereco: string) => {
    const url = new URL(endereco);
    pedidos.push(url);
    return foraDoAr.includes(url.hostname)
      ? new Response("", { status: 403 })
      : new Response(respostas[url.hostname]);
  });
}

beforeEach(() => {
  pedidos = [];
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("nome enviado à busca das lojas", () => {
  it("tira travessão e marca registrada, que fazem a loja não achar o jogo", () => {
    expect(toSearchTerm("The Witcher 3: Wild Hunt — Remastered")).toBe("The Witcher 3: Wild Hunt Remastered");
    expect(toSearchTerm("ELDEN RING™")).toBe("ELDEN RING");
  });

  it("mantém hífen e apóstrofo comuns", () => {
    expect(toSearchTerm("Half-Life 2")).toBe("Half-Life 2");
    expect(toSearchTerm("Baldur's Gate 3")).toBe("Baldur's Gate 3");
  });

  it("vai limpo para as cinco lojas", async () => {
    dublarLojas();
    await buscarOfertas("Jogo™ — Remastered");
    expect(pedidos).toHaveLength(5);
    for (const url of pedidos) {
      const endereco = decodeURIComponent(url.href.replace(/\+/g, " "));
      expect(endereco).toContain("Jogo Remastered");
      expect(endereco).not.toMatch(/[™—]/);
    }
  });
});

describe("comparação entre as lojas", () => {
  it("junta as ofertas da mais barata para a mais cara; loja que não vende não é falha", async () => {
    dublarLojas();
    const r = await buscarOfertas("Cyberpunk 2077");
    expect(r.ofertas.map((o) => o.loja)).toEqual(["gog", "epic", "instantgaming", "steam"]);
    expect(r.falhas).toEqual([]);
  });

  it("no empate de preço, a ordem não depende de quem respondeu primeiro", async () => {
    const steam = JSON.stringify({
      items: [{ type: "app", name: "Hades", id: 1, price: { currency: "BRL", initial: 5000, final: 5000 } }],
    });
    const gog = JSON.stringify({
      products: [{ title: "Hades", storeLink: "https://www.gog.com/en/game/hades", price: { finalMoney: { amount: "50.00", currency: "BRL" } } }],
    });
    vi.stubGlobal("fetch", async (endereco: string) => {
      const { hostname } = new URL(endereco);
      if (hostname === "catalog.gog.com") return new Response(gog);
      if (hostname !== "store.steampowered.com") return new Response("", { status: 403 });
      await new Promise((r) => setTimeout(r, 20));
      return new Response(steam);
    });
    expect((await buscarOfertas("Hades")).ofertas.map((o) => o.loja)).toEqual(["steam", "gog"]);
  });

  it("loja fora do ar entra nas falhas e as outras continuam", async () => {
    dublarLojas(["store.epicgames.com"]);
    const r = await buscarOfertas("Cyberpunk 2077");
    expect(r.ofertas.map((o) => o.loja)).toEqual(["gog", "instantgaming", "steam"]);
    expect(r.falhas).toEqual(["epic"]);
  });

  it("página da Instant Gaming sem a lista de resultados é falha, não falta de oferta", async () => {
    dublarLojas([], { ...RESPOSTAS, "www.instant-gaming.com": "<html>verificação</html>" });
    expect((await buscarOfertas("Cyberpunk 2077")).falhas).toEqual(["instantgaming"]);
  });
});
