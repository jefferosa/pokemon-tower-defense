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

-- =====================================================================
-- Amigos: lista, busca por nome e pedidos (25/12/2026)
-- Rodar de novo no SQL Editor (é idempotente). Necessário para:
-- tela de Amigos, adicionar pesquisando pelo nome escolhido
-- (display_name) ou pelo usuário, aceitar/recusar pedidos, remover
-- amigo e convidar amigo para o Cooperativo.
-- Privacidade: as funções abaixo devolvem SÓ nome de exibição,
-- usuário, troféus e arena — NUNCA o e-mail de outro jogador.
-- A tabela profiles continua com RLS (cada um só lê a própria
-- linha); a busca passa pela função search_players, que expõe
-- apenas os campos públicos acima.
-- =====================================================================

-- Troféus/arena públicos do perfil (o próprio jogador atualiza os
-- seus; aparecem na busca e na lista de amigos).
alter table public.profiles
  add column if not exists pvp_trophies integer not null default 0;
alter table public.profiles
  add column if not exists arena integer not null default 1;

create table if not exists public.friendships (
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status       text not null default 'pending'
               check (status in ('pending','accepted')),
  created_at   timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

create index if not exists friendships_addressee_idx
  on public.friendships (addressee_id);

alter table public.friendships enable row level security;

-- Só os dois envolvidos veem a relação.
drop policy if exists "friendships_select_involved" on public.friendships;
create policy "friendships_select_involved"
  on public.friendships for select
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- Pedido nasce de quem pede, sempre como 'pending'.
drop policy if exists "friendships_insert_requester" on public.friendships;
create policy "friendships_insert_requester"
  on public.friendships for insert
  to authenticated
  with check (auth.uid() = requester_id and status = 'pending');

-- Só quem RECEBEU o pedido pode aceitar (virar 'accepted').
drop policy if exists "friendships_update_addressee" on public.friendships;
create policy "friendships_update_addressee"
  on public.friendships for update
  to authenticated
  using (auth.uid() = addressee_id)
  with check (auth.uid() = addressee_id and status = 'accepted');

-- Qualquer um dos dois pode apagar: recusar, cancelar ou remover.
drop policy if exists "friendships_delete_involved" on public.friendships;
create policy "friendships_delete_involved"
  on public.friendships for delete
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- Busca de jogadores pelo nome escolhido ou pelo usuário.
-- Devolve só campos públicos (sem e-mail), no máximo 20.
create or replace function public.search_players(p_query text)
returns table (
  user_id uuid,
  username text,
  display_name text,
  pvp_trophies integer,
  arena integer
)
language sql
security definer
set search_path = public
as $$
  select p.user_id, p.username, p.display_name, p.pvp_trophies, p.arena
  from public.profiles p
  where auth.uid() is not null
    and p.user_id <> auth.uid()
    and length(trim(coalesce(p_query, ''))) >= 2
    and (
      lower(p.display_name) like '%' || lower(trim(p_query)) || '%'
      or lower(p.username) like '%' || lower(trim(p_query)) || '%'
    )
  order by
    case when lower(p.username) = lower(trim(p_query)) then 0
         when lower(p.display_name) = lower(trim(p_query)) then 1
         else 2 end,
    p.pvp_trophies desc
  limit 20;
$$;

-- Minha lista: amigos aceitos + pedidos enviados/recebidos, com o
-- nome público do outro lado (sem e-mail).
create or replace function public.my_friends()
returns table (
  user_id uuid,
  username text,
  display_name text,
  pvp_trophies integer,
  arena integer,
  status text,
  direction text
)
language sql
security definer
set search_path = public
as $$
  select
    p.user_id, p.username, p.display_name, p.pvp_trophies, p.arena,
    f.status,
    case when f.status = 'accepted' then 'friend'
         when f.requester_id = auth.uid() then 'outgoing'
         else 'incoming' end
  from public.friendships f
  join public.profiles p
    on p.user_id = case when f.requester_id = auth.uid()
                        then f.addressee_id else f.requester_id end
  where auth.uid() is not null
    and (f.requester_id = auth.uid() or f.addressee_id = auth.uid())
  order by
    case when f.status = 'pending'
          and f.addressee_id = auth.uid() then 0
         when f.status = 'accepted' then 1
         else 2 end,
    lower(p.display_name);
$$;

revoke all on function public.search_players(text) from public;
revoke all on function public.my_friends() from public;
grant execute on function public.search_players(text) to authenticated;
grant execute on function public.my_friends() to authenticated;
