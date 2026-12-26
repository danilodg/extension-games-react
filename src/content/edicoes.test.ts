import { describe, expect, it } from "vitest";
import { editionTitle, priceFromCents, priceFromJsonLd, priceFromText } from "./edicoes";

describe("edição na página da Steam", () => {
  it("tira o verbo e mantém o nome", () => {
    expect(editionTitle(" Comprar ELDEN RING\n Deluxe Edition ")).toBe("ELDEN RING Deluxe Edition");
    expect(editionTitle("Buy Hades")).toBe("Hades");
    expect(editionTitle("Pré-comprar Jogo")).toBe("Jogo");
    expect(editionTitle(null)).toBe("");
  });

  it("lê o preço em centavos", () => {
    expect(priceFromCents("17842")).toBe(178.42);
    expect(priceFromCents("0")).toBeNull();
    expect(priceFromCents(null)).toBeNull();
  });
});

describe("preço escrito na página", () => {
  it("usa o preço com desconto, não o antigo", () => {
    expect(priceFromText("-75%R$ 36,99*R$\u00a09,24")).toBe(9.24);
    expect(priceFromText("R$ 1.299,90")).toBe(1299.9);
  });

  it("sem preço em reais, não inventa", () => {
    expect(priceFromText("Grátis")).toBeNull();
    expect(priceFromText("$ 59.99")).toBeNull();
    expect(priceFromText(null)).toBeNull();
  });

  it("lê os dados estruturados e ignora bloco quebrado ou outra moeda", () => {
    const bloco = (moeda: string) => JSON.stringify({ offers: [{ price: "59.95", priceCurrency: moeda }] });
    expect(priceFromJsonLd(["{", null, bloco("BRL")])).toBe(59.95);
    expect(priceFromJsonLd([bloco("USD")])).toBeNull();
    expect(priceFromJsonLd([])).toBeNull();
  });
});
