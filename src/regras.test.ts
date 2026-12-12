import { describe, expect, it } from "vitest";
import type { Favorito, LojaId, Oferta } from "./tipos";
import { montarLinkAfiliado } from "./config/afiliados";
import { novoFavorito, verificarFavorito } from "./background/favoritos";

const vazio: Record<LojaId, string> = { steam: "", epic: "", gog: "", nuuvem: "", instantgaming: "" };

describe("link de afiliado", () => {
  const url = "https://www.instant-gaming.com/pt/123-comprar-jogo/";

  it("sem modelo, abre o produto como está", () => {
    expect(montarLinkAfiliado("instantgaming", url, vazio)).toBe(url);
  });

  it("acrescenta o código no fim do link", () => {
    const modelos = { ...vazio, instantgaming: "{url}?igr=DANILO" };
    expect(montarLinkAfiliado("instantgaming", url, modelos)).toBe(`${url}?igr=DANILO`);
  });

  it("codifica o endereço para redes de afiliado", () => {
    const modelos = { ...vazio, nuuvem: "https://rede.exemplo/?murl={urlCodificada}" };
    expect(montarLinkAfiliado("nuuvem", "https://nuuvem.com/a?b=1", modelos)).toBe(
      "https://rede.exemplo/?murl=https%3A%2F%2Fnuuvem.com%2Fa%3Fb%3D1",
    );
  });
});

const oferta = (preco: number, loja: LojaId = "epic"): Oferta => ({
  loja,
  titulo: "Jogo",
  preco,
  precoOriginal: null,
  desconto: 0,
  url: "https://x",
});

describe("favoritos", () => {
  const base: Favorito = novoFavorito("Jogo", [oferta(100)], 0);

  it("guarda o menor preço ao favoritar", () => {
    expect(base).toMatchObject({ chave: "jogo", menorPreco: 100, lojaMenorPreco: "epic" });
  });

  it("avisa quando cai 5% ou mais", () => {
    const r = verificarFavorito(base, [oferta(90, "gog")], 1);
    expect(r.aviso?.preco).toBe(90);
    expect(r.favorito).toMatchObject({ menorPreco: 90, lojaMenorPreco: "gog", verificadoEm: 1 });
  });

  it("não avisa queda pequena, mas registra o novo mínimo", () => {
    const r = verificarFavorito(base, [oferta(98)], 1);
    expect(r.aviso).toBeNull();
    expect(r.favorito.menorPreco).toBe(98);
  });

  it("não avisa duas vezes o mesmo preço", () => {
    const primeira = verificarFavorito(base, [oferta(80)], 1);
    const segunda = verificarFavorito(primeira.favorito, [oferta(80)], 2);
    expect(segunda.aviso).toBeNull();
  });

  it("preço subindo não mexe no menor visto", () => {
    const r = verificarFavorito(base, [oferta(150)], 1);
    expect(r.aviso).toBeNull();
    expect(r.favorito.menorPreco).toBe(100);
  });
});
