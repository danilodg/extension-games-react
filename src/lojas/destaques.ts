// Destaques escolhidos pelo Danilo no painel do Supabase (tabela public.destaques).
// A leitura pública já vem filtrada pela RLS (ativo e dentro do período); o
// leitor confere de novo para não mostrar nada fora do prazo se a política mudar.
import type { LojaId } from "../tipos";
import type { ConfigSupabase } from "../config/supabase";
import { LOJAS } from "./lojas";

export interface Destaque {
  id: number;
  titulo: string;
  loja: LojaId | null;
  url: string | null;
  imagem: string | null;
  rotulo: string | null;
  ordem: number;
}

interface LinhaDestaque {
  id?: number;
  titulo?: string | null;
  loja?: string | null;
  url?: string | null;
  imagem?: string | null;
  rotulo?: string | null;
  ordem?: number | null;
  ativo?: boolean | null;
  inicio?: string | null;
  fim?: string | null;
}

const COLUNAS = "id,titulo,loja,url,imagem,rotulo,ordem,ativo,inicio,fim";

const DOMINIO_DA_LOJA: [RegExp, LojaId][] = [
  [/(^|\.)steampowered\.com$/, "steam"],
  [/(^|\.)epicgames\.com$/, "epic"],
  [/(^|\.)gog\.com$/, "gog"],
  [/(^|\.)nuuvem\.com$/, "nuuvem"],
  [/(^|\.)instant-gaming\.com$/, "instantgaming"],
];

function ehLoja(valor: string | null | undefined): valor is LojaId {
  return !!valor && valor in LOJAS;
}

/** Loja de um endereço https das lojas conhecidas (null para qualquer outro). */
export function lojaDaUrl(url: string | null | undefined): LojaId | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    return DOMINIO_DA_LOJA.find(([re]) => re.test(u.hostname))?.[1] ?? null;
  } catch {
    return null;
  }
}

function texto(valor: string | null | undefined): string | null {
  const t = valor?.trim();
  return t ? t : null;
}

function noPeriodo(linha: LinhaDestaque, agora: number): boolean {
  const inicio = linha.inicio ? Date.parse(linha.inicio) : NaN;
  const fim = linha.fim ? Date.parse(linha.fim) : NaN;
  return (Number.isNaN(inicio) || inicio <= agora) && (Number.isNaN(fim) || agora < fim);
}

/**
 * Lê a resposta do PostgREST. O link só é aceito se for https de uma das lojas
 * (é ele que passa pelo afiliado no clique); a loja vem da coluna ou do domínio.
 */
export function lerDestaques(json: string, agora: number): Destaque[] {
  const linhas: unknown = JSON.parse(json);
  if (!Array.isArray(linhas)) return [];
  return (linhas as LinhaDestaque[])
    .filter((l) => l.ativo !== false && texto(l.titulo) && noPeriodo(l, agora))
    .map((l, i) => {
      const lojaDoLink = lojaDaUrl(l.url);
      const loja = ehLoja(l.loja) ? l.loja : lojaDoLink;
      const imagem = texto(l.imagem);
      return {
        id: typeof l.id === "number" ? l.id : i,
        titulo: texto(l.titulo)!,
        loja,
        // link de outra loja que não a informada fica de fora
        url: lojaDoLink && lojaDoLink === loja ? l.url!.trim() : null,
        imagem: imagem && /^https:\/\//.test(imagem) ? imagem : null,
        rotulo: texto(l.rotulo),
        ordem: typeof l.ordem === "number" ? l.ordem : 0,
      };
    })
    .sort((a, b) => a.ordem - b.ordem || a.id - b.id);
}

export function urlDestaques(config: ConfigSupabase): string {
  return `${config.url}/rest/v1/destaques?select=${COLUNAS}&order=ordem.asc,id.asc`;
}

/** Busca os destaques; sem config do Supabase devolve lista vazia sem ir à rede. */
export async function buscarDestaques(config: ConfigSupabase | null): Promise<Destaque[]> {
  if (!config) return [];
  // chave nova (sb_publishable_...) vai só no apikey; a anon antiga (JWT) também no Authorization
  const headers: Record<string, string> = { apikey: config.chaveAnon };
  if (config.chaveAnon.startsWith("eyJ")) headers.Authorization = `Bearer ${config.chaveAnon}`;
  const resposta = await fetch(urlDestaques(config), {
    headers,
    credentials: "omit",
    signal: AbortSignal.timeout(8000),
  });
  if (!resposta.ok) throw new Error(`${resposta.status} nos destaques`);
  return lerDestaques(await resposta.text(), Date.now());
}
