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

-- =====================================================================
-- Perfis: nome de usuário único + nome de exibição (23/12/2026)
-- Rodar de novo no SQL Editor (é idempotente). Necessário para:
-- criar conta com usuário+e-mail, entrar com usuário OU e-mail e
-- mostrar o nome da conta (ex.: "Dark") no hub e no PvP.
-- O e-mail de verdade fica só nesta tabela, protegida por RLS
-- (cada um só lê o próprio perfil). As funções abaixo devolvem só
-- "usuário livre?" e "qual usuário é dono deste e-mail?" — nunca
-- devolvem e-mails de outros jogadores.
-- IMPORTANTE: em Authentication > Providers > Email, a confirmação
-- de e-mail ("Confirm email") precisa ficar DESLIGADA, porque o
-- login por usuário usa um e-mail interno derivado do usuário.
-- =====================================================================

create table if not exists public.profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  username     text not null unique
               check (username = lower(username)
                      and username ~ '^[a-z0-9._-]{3,20}$'),
  display_name text not null,
  email        text,
  created_at   timestamptz not null default now()
);

create index if not exists profiles_email_lower_idx
  on public.profiles (lower(email));

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- O nome de usuário está livre? (usado no criar conta / escolher nome)
create or replace function public.username_available(p_username text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.profiles
    where username = lower(p_username)
  );
$$;

-- Qual usuário é dono deste e-mail? (login pelo e-mail de verdade)
-- Devolve só o nome de usuário, que já é público no jogo.
create or replace function public.username_for_email(p_email text)
returns text
language sql
security definer
set search_path = public
as $$
  select username from public.profiles
  where lower(email) = lower(p_email)
  limit 1;
$$;

revoke all on function public.username_available(text) from public;
revoke all on function public.username_for_email(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.username_for_email(text) to anon, authenticated;
