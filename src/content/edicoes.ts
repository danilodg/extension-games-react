/** Nome da edição sem o "Comprar" que a Steam põe na frente. */
export function editionTitle(texto: string | null | undefined): string {
  return (texto ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(pré-comprar|pré-compra de|comprar|pre-purchase|buy)\s+/i, "");
}

/** Preço em reais a partir do atributo em centavos da Steam; nulo se não for à venda. */
export function priceFromCents(centavos: string | null | undefined): number | null {
  const valor = Number(centavos);
  return centavos && Number.isFinite(valor) && valor > 0 ? valor / 100 : null;
}

/** Menor preço em reais escrito num texto ("R$ 36,99* R$ 9,24" vira 9,24); nulo se não houver. */
export function priceFromText(texto: string | null | undefined): number | null {
  const valores = [...(texto ?? "").matchAll(/R\$\s*(\d[\d.]*)\s*,\s*(\d{2})/g)].map(
    ([, inteiro, centavos]) => Number(`${inteiro.replace(/\./g, "")}.${centavos}`),
  );
  return valores.length ? Math.min(...valores) : null;
}

/** Preço em reais dos dados estruturados da página (o primeiro à venda); nulo em outra moeda. */
export function priceFromJsonLd(blocos: (string | null)[]): number | null {
  for (const bloco of blocos) {
    try {
      const dados = JSON.parse(bloco ?? "");
      const ofertas = [dados.offers ?? []].flat();
      const emReais = ofertas.find((o) => o.priceCurrency === "BRL" && Number(o.price) > 0);
      if (emReais) return Number(emReais.price);
    } catch {
      // bloco que não é JSON válido: tenta o próximo
    }
  }
  return null;
}
