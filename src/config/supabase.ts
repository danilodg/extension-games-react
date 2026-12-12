/**
 * Projeto Supabase de onde vêm os destaques da aba Buscar.
 *
 * Os valores vêm do ambiente na hora do build (arquivo .env.local, fora do git;
 * modelo em .env.example):
 *   VITE_SUPABASE_URL=https://SEU_PROJETO.supabase.co
 *   VITE_SUPABASE_ANON_KEY=chave publishable (sb_publishable_...) ou a anon antiga;
 *     é pública e a RLS só libera a leitura dos destaques ativos
 *
 * Sem os dois valores a seção de destaques simplesmente não aparece.
 */
export interface ConfigSupabase {
  url: string;
  chaveAnon: string;
}

export function lerConfigSupabase(
  env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string } = import.meta.env,
): ConfigSupabase | null {
  const url = (env.VITE_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
  const chaveAnon = (env.VITE_SUPABASE_ANON_KEY ?? "").trim();
  if (!/^https:\/\/[^/\s]+$/.test(url) || !chaveAnon) return null;
  return { url, chaveAnon };
}

export const SUPABASE: ConfigSupabase | null = lerConfigSupabase();
