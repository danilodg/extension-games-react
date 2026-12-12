-- Etapa 2 (contas): favoritos por usuário, para a lista acompanhar a pessoa em
-- qualquer navegador. Login pelo Supabase Auth com código enviado por e-mail.
-- Ainda não ligado à extensão: hoje os favoritos ficam no chrome.storage.local.

create table if not exists public.favoritos (
  user_id uuid not null references auth.users (id) on delete cascade,
  chave text not null,                 -- título normalizado (src/lojas/titulos.ts)
  titulo text not null,
  menor_preco numeric(10, 2),
  loja_menor_preco text check (
    loja_menor_preco in ('steam', 'epic', 'gog', 'nuuvem', 'instantgaming')
  ),
  adicionado_em timestamptz not null default now(),
  verificado_em timestamptz,
  primary key (user_id, chave)
);

alter table public.favoritos enable row level security;

create policy "cada um ve os seus favoritos"
  on public.favoritos for select
  using (auth.uid() = user_id);

create policy "cada um cria os seus favoritos"
  on public.favoritos for insert
  with check (auth.uid() = user_id);

create policy "cada um atualiza os seus favoritos"
  on public.favoritos for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "cada um apaga os seus favoritos"
  on public.favoritos for delete
  using (auth.uid() = user_id);
