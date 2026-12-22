-- Pokémon Tower Defense — progresso salvo na conta
-- Rodar UMA vez no Supabase (projeto controle-de-gastos):
--   Dashboard > SQL Editor > New query > colar tudo > Run
-- Cria a tabela game_saves com RLS: cada usuário só lê/escreve o próprio save.

create table if not exists public.game_saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  save_code  text not null,
  score      double precision not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.game_saves enable row level security;

drop policy if exists "game_saves_select_own" on public.game_saves;
create policy "game_saves_select_own"
  on public.game_saves for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "game_saves_insert_own" on public.game_saves;
create policy "game_saves_insert_own"
  on public.game_saves for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "game_saves_update_own" on public.game_saves;
create policy "game_saves_update_own"
  on public.game_saves for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "game_saves_delete_own" on public.game_saves;
create policy "game_saves_delete_own"
  on public.game_saves for delete
  to authenticated
  using (auth.uid() = user_id);
