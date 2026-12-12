-- Destaques da aba Buscar: jogos escolhidos à mão pelo Danilo, cadastrados no
-- painel do Supabase (Table Editor). A extensão lê pela REST com a chave pública
-- (anon/publishable): só enxerga os ativos e dentro do período. Não há policy de
-- escrita para anon/authenticated, então só o painel (service role) grava.

create table if not exists public.destaques (
  id bigint generated always as identity primary key,
  titulo text not null check (length(btrim(titulo)) > 0),   -- nome do jogo: o clique compara os preços por ele
  loja text check (loja in ('steam', 'epic', 'gog', 'nuuvem', 'instantgaming')),
  url text check (url is null or url ~ '^https://'),        -- página do jogo na loja (o clique passa pelo afiliado)
  imagem text check (imagem is null or imagem ~ '^https://'),
  rotulo text,                                              -- ex.: 'Recomendado', 'Grátis no fim de semana'
  ordem integer not null default 0,                         -- menor aparece primeiro
  ativo boolean not null default true,
  inicio timestamptz,                                       -- vazio = já vale
  fim timestamptz,                                          -- vazio = sem prazo
  criado_em timestamptz not null default now(),
  check (inicio is null or fim is null or inicio < fim)
);

create index if not exists destaques_ordem_idx on public.destaques (ordem, id) where ativo;

alter table public.destaques enable row level security;

create policy "todos leem os destaques ativos no periodo"
  on public.destaques for select
  to anon, authenticated
  using (
    ativo
    and (inicio is null or inicio <= now())
    and (fim is null or fim > now())
  );

-- leitura pela API só do que a extensão usa; escrita fica sem grant
revoke all on public.destaques from anon, authenticated;
grant select on public.destaques to anon, authenticated;
