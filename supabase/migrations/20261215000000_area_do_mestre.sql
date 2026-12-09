-- Área do mestre: sessões da campanha, o planejamento de cada uma e os ganchos (fios soltos).
--
-- O que a mesa toda vê fica em campaign_sessions (número, título, data, situação e o resumo
-- já publicado). O que é só do mestre fica em session_plans e campaign_threads, que nenhum
-- jogador lê: a RLS separa por tabela, não por coluna.

create type public.session_status as enum ('planejada', 'jogada', 'cancelada');
create type public.thread_status as enum ('aberto', 'em_andamento', 'resolvido');

-- ---------------------------------------------------------------------------
-- Sessões
-- ---------------------------------------------------------------------------

create table public.campaign_sessions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  number integer not null check (number between 0 and 9999),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  scheduled_at timestamptz,
  status public.session_status not null default 'planejada',
  -- resumo publicado para a mesa; o rascunho fica no plano
  recap text check (char_length(recap) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, number)
);

create index campaign_sessions_campaign_idx
  on public.campaign_sessions (campaign_id, scheduled_at);
create trigger campaign_sessions_touch before update on public.campaign_sessions
  for each row execute function private.touch_updated_at();

alter table public.campaign_sessions enable row level security;

create policy campaign_sessions_select on public.campaign_sessions for select to authenticated
  using ((select private.is_member(campaign_id)));
create policy campaign_sessions_insert on public.campaign_sessions for insert to authenticated
  with check ((select private.is_gm(campaign_id)));
create policy campaign_sessions_update on public.campaign_sessions for update to authenticated
  using ((select private.is_gm(campaign_id)))
  with check ((select private.is_gm(campaign_id)));
create policy campaign_sessions_delete on public.campaign_sessions for delete to authenticated
  using ((select private.is_gm(campaign_id)));

revoke all on public.campaign_sessions from anon;
grant select, insert, update, delete on public.campaign_sessions to authenticated;

-- ---------------------------------------------------------------------------
-- Plano da sessão (só o mestre)
-- ---------------------------------------------------------------------------

create table public.session_plans (
  session_id uuid primary key references public.campaign_sessions (id) on delete cascade,
  -- repetido aqui para a RLS não precisar de join
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  goal text not null default '' check (char_length(goal) <= 2000),
  -- [{ id, title, kind, minutes, notes, done }]
  scenes jsonb not null default '[]'::jsonb
    check (jsonb_typeof(scenes) = 'array' and jsonb_array_length(scenes) <= 40),
  -- [{ id, text, done }]
  checklist jsonb not null default '[]'::jsonb
    check (jsonb_typeof(checklist) = 'array' and jsonb_array_length(checklist) <= 60),
  notes text not null default '' check (char_length(notes) <= 50000),
  recap_draft text not null default '' check (char_length(recap_draft) <= 20000),
  updated_at timestamptz not null default now()
);

create index session_plans_campaign_idx on public.session_plans (campaign_id);
create trigger session_plans_touch before update on public.session_plans
  for each row execute function private.touch_updated_at();

-- O plano tem de ser da mesma campanha da sessão.
create or replace function private.guard_session_plan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.campaign_sessions s
    where s.id = new.session_id and s.campaign_id = new.campaign_id
  ) then
    raise exception 'O plano não pertence a esta campanha' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger session_plans_guard before insert or update on public.session_plans
  for each row execute function private.guard_session_plan();

alter table public.session_plans enable row level security;

create policy session_plans_all on public.session_plans for all to authenticated
  using ((select private.is_gm(campaign_id)))
  with check ((select private.is_gm(campaign_id)));

revoke all on public.session_plans from anon;
grant select, insert, update, delete on public.session_plans to authenticated;

-- ---------------------------------------------------------------------------
-- Ganchos e fios soltos (só o mestre)
-- ---------------------------------------------------------------------------

create table public.campaign_threads (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  details text not null default '' check (char_length(details) <= 5000),
  status public.thread_status not null default 'aberto',
  -- gancho de um personagem e/ou sessão em que o mestre quer puxar o fio
  character_id uuid references public.characters (id) on delete set null,
  session_id uuid references public.campaign_sessions (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index campaign_threads_campaign_idx on public.campaign_threads (campaign_id, status);
create index campaign_threads_character_idx on public.campaign_threads (character_id);
create index campaign_threads_session_idx on public.campaign_threads (session_id);
create trigger campaign_threads_touch before update on public.campaign_threads
  for each row execute function private.touch_updated_at();

-- Personagem e sessão ligados ao fio têm de ser da mesma campanha.
create or replace function private.guard_thread_links()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.character_id is not null and not exists (
    select 1 from public.characters c
    where c.id = new.character_id and c.campaign_id = new.campaign_id
  ) then
    raise exception 'O personagem não é desta campanha' using errcode = '42501';
  end if;
  if new.session_id is not null and not exists (
    select 1 from public.campaign_sessions s
    where s.id = new.session_id and s.campaign_id = new.campaign_id
  ) then
    raise exception 'A sessão não é desta campanha' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger campaign_threads_guard before insert or update on public.campaign_threads
  for each row execute function private.guard_thread_links();

alter table public.campaign_threads enable row level security;

create policy campaign_threads_all on public.campaign_threads for all to authenticated
  using ((select private.is_gm(campaign_id)))
  with check ((select private.is_gm(campaign_id)));

revoke all on public.campaign_threads from anon;
grant select, insert, update, delete on public.campaign_threads to authenticated;

revoke all on function private.guard_session_plan(), private.guard_thread_links()
  from public, anon, authenticated;
