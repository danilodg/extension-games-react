import { describe, expect, it } from "vitest";
import type { Favorito, LojaId, Oferta } from "./tipos";
import { hasAffiliateLinks, montarLinkAfiliado } from "./config/afiliados";
import { novoFavorito, verificarFavorito } from "./background/favoritos";
import { economia, compareWithBest, failedStoresNotice, lowerThanNow, withPagePrice, favoritosEmPromocao, lojaDaChave, resumoFavorito, rotuloChave } from "./ui/regras";

const vazio: Record<LojaId, string> = { steam: "", epic: "", gog: "", nuuvem: "", instantgaming: "" };

describe("link de afiliado", () => {
  const url = "https://www.instant-gaming.com/pt/123-comprar-jogo/";

  it("sem modelo, abre o produto como está", () => {
    expect(montarLinkAfiliado("instantgaming", url, vazio)).toBe(url);
  });

  it("só há aviso de afiliado quando alguma loja tem código", () => {
    expect(hasAffiliateLinks(vazio)).toBe(false);
    expect(hasAffiliateLinks({ ...vazio, nuuvem: "{url}?a=1" })).toBe(true);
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

  it("avisa de novo quando a promoção acaba e volta", () => {
    const promo = verificarFavorito(base, [oferta(20)], 1).favorito;
    const acabou = verificarFavorito(promo, [oferta(50)], 2);
    expect(acabou.aviso).toBeNull();
    const voltou = verificarFavorito(acabou.favorito, [oferta(20)], 3);
    expect(voltou.aviso?.preco).toBe(20);
    expect(voltou.favorito.menorPreco).toBe(20);
  });

  it("loja mais barata fora do ar e de volta não vira aviso falso", () => {
    const barato = verificarFavorito(base, [oferta(20, "gog"), oferta(50, "steam")], 1).favorito;
    const semGog = verificarFavorito(barato, [oferta(50, "steam")], 2, ["gog"]);
    expect(semGog).toEqual({ favorito: barato, aviso: null });
    expect(verificarFavorito(semGog.favorito, [oferta(20, "gog")], 3).aviso).toBeNull();
  });

  it("avisa se outra loja ficou mais barata, mesmo com a anterior fora do ar", () => {
    const r = verificarFavorito(base, [oferta(60, "steam")], 1, ["epic"]);
    expect(r.aviso).toMatchObject({ loja: "steam", preco: 60 });
  });

  it("nenhuma loja respondeu: não marca como conferido", () => {
    const r = verificarFavorito(base, [], 9, ["steam", "epic", "gog", "nuuvem", "instantgaming"]);
    expect(r.favorito.verificadoEm).toBe(0);
  });

  it("preço subindo não mexe no menor visto", () => {
    const r = verificarFavorito(base, [oferta(150)], 1);
    expect(r.aviso).toBeNull();
    expect(r.favorito.menorPreco).toBe(100);
  });

  it("guarda a oferta de agora e o preço da verificação anterior", () => {
    expect(base.ofertaAtual?.preco).toBe(100);
    expect(base.precoAnterior).toBeNull();
    const r = verificarFavorito(base, [oferta(90, "gog")], 1);
    expect(r.favorito.ofertaAtual).toMatchObject({ preco: 90, loja: "gog" });
    expect(r.favorito.precoAnterior).toBe(100);
  });
});

describe("estado do favorito no cartão", () => {
  const base: Favorito = novoFavorito("Jogo", [oferta(100)], 0);

  it("recém-favoritado não aparece como baixou", () => {
    expect(resumoFavorito(base)).toEqual({ preco: 100, loja: "epic", baixou: false, queda: 0 });
  });

  it("baixou quando o preço de agora é menor que o da verificação anterior", () => {
    const f = verificarFavorito(base, [oferta(38, "instantgaming")], 1).favorito;
    expect(resumoFavorito(f)).toEqual({ preco: 38, loja: "instantgaming", baixou: true, queda: 62 });
  });

  it("deixa de estar verde na verificação seguinte com o mesmo preço", () => {
    const primeira = verificarFavorito(base, [oferta(80)], 1).favorito;
    const segunda = verificarFavorito(primeira, [oferta(80)], 2).favorito;
    expect(resumoFavorito(segunda).baixou).toBe(false);
  });

  it("preço que subiu não é baixa", () => {
    const f = verificarFavorito(base, [oferta(120)], 1).favorito;
    expect(resumoFavorito(f)).toMatchObject({ preco: 120, baixou: false });
  });

  it("favorito antigo (sem oferta guardada) usa o menor visto", () => {
    const antigo: Favorito = {
      chave: "jogo",
      titulo: "Jogo",
      menorPreco: 50,
      lojaMenorPreco: "gog",
      adicionadoEm: 0,
      verificadoEm: 0,
    };
    expect(resumoFavorito(antigo)).toEqual({ preco: 50, loja: "gog", baixou: false, queda: 0 });
  });
});

describe("tipo de chave", () => {
  const com = (loja: LojaId, chave?: string): Oferta => ({ ...oferta(10, loja), ...(chave ? { chave } : {}) });

  it("reconhece a loja da chave", () => {
    expect(lojaDaChave("Steam")).toBe("steam");
    expect(lojaDaChave("GOG.com")).toBe("gog");
    expect(lojaDaChave("Epic Games")).toBe("epic");
    expect(lojaDaChave("Microsoft Store")).toBeNull();
    expect(lojaDaChave(undefined)).toBeNull();
  });

  it("monta o selo quando a loja revende chave de outra", () => {
    expect(rotuloChave(com("instantgaming", "Steam"))).toBe("chave Steam");
    expect(rotuloChave(com("instantgaming", "GOG.com"))).toBe("chave GOG");
    expect(rotuloChave(com("nuuvem", "Ubisoft Connect"))).toBe("chave Ubisoft Connect");
  });

  it("sem selo quando não há informação ou a chave é da própria loja", () => {
    expect(rotuloChave(com("nuuvem"))).toBeNull();
    expect(rotuloChave(com("steam", "Steam"))).toBeNull();
  });
});

describe("economia em relação à loja da página", () => {
  const lista = [oferta(17.9, "instantgaming"), oferta(23.74, "gog"), oferta(47.49, "steam")];

  it("diferença entre a loja da página e a mais barata", () => {
    expect(economia(lista, "steam")).toBe(29.59);
    expect(economia(lista, "gog")).toBe(5.84);
  });

  it("zero quando a página já é a mais barata, a loja não vende ou não há página", () => {
    expect(economia(lista, "instantgaming")).toBe(0);
    expect(economia(lista, "epic")).toBe(0);
    expect(economia(lista)).toBe(0);
    expect(economia(null, "steam")).toBe(0);
  });
});

describe("comparação de cada loja com a mais barata", () => {
  const texto = (o: { texto: string }) => o.texto.replace(/\s/g, " ");

  it("diz quanto custa a mais", () => {
    const lista = [oferta(169.9, "nuuvem"), oferta(178.42, "steam")];
    expect(compareWithBest(lista[0], lista)).toEqual({ menor: true, texto: "Menor preço" });
    expect(compareWithBest(lista[1], lista).menor).toBe(false);
    expect(texto(compareWithBest(lista[1], lista))).toBe("R$ 8,52 a mais");
  });

  it("no empate, as duas são as mais baratas", () => {
    const lista = [oferta(119.6, "steam"), oferta(119.6, "epic"), oferta(236.86, "instantgaming")];
    expect(lista.map((o) => compareWithBest(o, lista).menor)).toEqual([true, true, false]);
    expect(compareWithBest(lista[1], lista).texto).toBe("Mesmo menor preço");
  });
});

describe("menor preço visto na faixa", () => {
  const visto = { loja: "nuuvem" as const, preco: 20, em: 1, desde: 1 };

  it("só aparece com valor quando é menor que o de agora", () => {
    expect(lowerThanNow(visto, oferta(50))).toBe(visto);
    expect(lowerThanNow(visto, oferta(20))).toBeNull();
    expect(lowerThanNow(visto, oferta(10))).toBeNull();
    expect(lowerThanNow(null, oferta(10))).toBeNull();
  });
});

describe("preço lido na página", () => {
  it("entra na ordem quando a busca não achou a edição", () => {
    const r = withPagePrice([oferta(328, "nuuvem")], "steam", "Edição", 300);
    expect(r.map((o) => [o.loja, o.preco])).toEqual([["steam", 300], ["nuuvem", 328]]);
  });

  it("não repete a loja que já respondeu", () => {
    const lista = [oferta(50, "steam")];
    expect(withPagePrice(lista, "steam", "Jogo", 60)).toBe(lista);
    expect(withPagePrice(lista, "gog", "Jogo", null)).toBe(lista);
  });
});

describe("aviso de loja que não respondeu", () => {
  it("nada a avisar quando todas responderam", () => {
    expect(failedStoresNotice([], true)).toBeNull();
  });

  it("diz quais lojas ficaram de fora", () => {
    expect(failedStoresNotice(["gog"], true)).toBe("GOG não respondeu agora. O menor preço pode estar lá.");
    expect(failedStoresNotice(["steam", "gog"], true)).toBe(
      "Steam e GOG não responderam agora. O menor preço pode estar nelas.",
    );
  });

  it("sem nenhuma oferta, não afirma que o jogo não está à venda", () => {
    expect(failedStoresNotice(["gog"], false)).toBe("GOG não respondeu agora. O jogo pode estar à venda lá.");
  });
});

describe("favoritos em promoção (tela inicial da busca)", () => {
  const comDesconto = (titulo: string, desconto: number): Favorito => ({
    ...novoFavorito(titulo, [{ ...oferta(50), titulo, desconto, precoOriginal: desconto ? 100 : null }], 0),
  });

  it("só entra quem baixou ou está com desconto; quem baixou vem primeiro", () => {
    const semPromo = novoFavorito("Sem", [oferta(100)], 0);
    const baixou = verificarFavorito(novoFavorito("Baixou", [oferta(100)], 0), [oferta(90)], 1).favorito;
    const lista = favoritosEmPromocao([semPromo, comDesconto("D20", 20), baixou, comDesconto("D75", 75)]);
    expect(lista.map((f) => f.titulo)).toEqual(["Baixou", "D75", "D20"]);
  });

  it("lista vazia quando nenhum favorito está em promoção", () => {
    expect(favoritosEmPromocao([novoFavorito("Sem", [oferta(100)], 0)])).toEqual([]);
  });
});
