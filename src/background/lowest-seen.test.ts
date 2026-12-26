import { describe, expect, it } from "vitest";
import type { LojaId, Oferta } from "../tipos";
import { updateLowestSeen } from "./lowest-seen";

const oferta = (preco: number, loja: LojaId = "steam"): Oferta => ({
  loja,
  titulo: "Jogo",
  preco,
  precoOriginal: null,
  desconto: 0,
  url: "https://x",
});

describe("menor preço visto", () => {
  const primeiro = updateLowestSeen(null, oferta(50), 10);

  it("começa com o preço da primeira visita", () => {
    expect(primeiro).toEqual({ loja: "steam", preco: 50, em: 10, desde: 10 });
  });

  it("desce com um preço menor e mantém o início", () => {
    expect(updateLowestSeen(primeiro, oferta(20, "nuuvem"), 30)).toEqual({ loja: "nuuvem", preco: 20, em: 30, desde: 10 });
  });

  it("preço maior ou comparação sem oferta não apaga o que já foi visto", () => {
    expect(updateLowestSeen(primeiro, oferta(80), 30)).toBe(primeiro);
    expect(updateLowestSeen(primeiro, undefined, 30)).toBe(primeiro);
    expect(updateLowestSeen(null, undefined, 30)).toBeNull();
  });

  it("empate renova a data", () => {
    expect(updateLowestSeen(primeiro, oferta(50), 30)).toMatchObject({ em: 30, desde: 10 });
  });
});
