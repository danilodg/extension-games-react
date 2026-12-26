import type { LojaId } from "../tipos";

/**
 * Modelos dos links de afiliado, por loja. Coloque o seu código no lugar de
 * SEU_CODIGO e a extensão passa a usá-lo no clique.
 *
 * Marcadores aceitos no modelo:
 *   {url}           endereço do produto, como está
 *   {urlCodificada} endereço do produto codificado (para redes como a Rakuten)
 *
 * Modelo vazio = abre o produto sem código de afiliado.
 *
 * Exemplos:
 *   Instant Gaming: "{url}?igr=SEU_CODIGO"
 *   Nuuvem (Rakuten): "https://click.linksynergy.com/deeplink?id=SEU_ID&mid=SEU_MID&murl={urlCodificada}"
 */
export const MODELOS_AFILIADO: Record<LojaId, string> = {
  instantgaming: "",
  nuuvem: "",
  epic: "",
  gog: "",
  steam: "",
};

/** Há código de afiliado em alguma loja? Só então o bloco avisa que os links são de afiliado. */
export function hasAffiliateLinks(modelos: Record<LojaId, string> = MODELOS_AFILIADO): boolean {
  return Object.values(modelos).some((modelo) => modelo.trim() !== "");
}

export function montarLinkAfiliado(
  loja: LojaId,
  url: string,
  modelos: Record<LojaId, string> = MODELOS_AFILIADO,
): string {
  const modelo = modelos[loja]?.trim();
  if (!modelo) return url;
  return modelo
    .replace("{urlCodificada}", encodeURIComponent(url))
    .replace("{url}", url);
}
