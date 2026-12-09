-- Sala da mesa: o estado da sala (cenário, hora, clima), o mural de bilhetes e a bandeja de dados.
--
-- Posições, emotes e "está digitando" não passam pelo banco: vão pelo Realtime (Presence e
-- Broadcast) num canal privado por campanha, autorizado pelas políticas em realtime.messages
-- no fim deste arquivo. O chat da sala reaproveita campaign_messages (a conversa da mesa).

create type public.lobby_time as enum ('amanhecer', 'dia', 'entardecer', 'noite');
create type public.lobby_weather as enum ('limpo', 'chuva', 'neve', 'neblina', 'tempestade');

-- ---------------------------------------------------------------------------
-- Estado da sala (uma linha por campanha; só o mestre muda)
-- ---------------------------------------------------------------------------

create table public.lobby_state (
  campaign_id uuid primary key references public.campaigns (id) on delete cascade,
  -- chave de um cenário do código (packages/lobby); validada lá e aqui só no formato
  scene text not null default 'taverna' check (scene ~ '^[a-z][a-z-]{1,31}$'),
  time_of_day public.lobby_time not null default 'entardecer',
  weather public.lobby_weather not null default 'limpo',
  updated_at timestamptz not null default now()
);

create trigger lobby_state_touch before update on public.lobby_state
  for each row execute function private.touch_updated_at();

alter table public.lobby_state enable row level security;

create policy lobby_state_select on public.lobby_state for select to authenticated
  using ((select private.is_member(campaign_id)));
create policy lobby_state_insert on public.lobby_state for insert to authenticated
  with check ((select private.is_gm(campaign_id)));
create policy lobby_state_update on public.lobby_state for update to authenticated
  using ((select private.is_gm(campaign_id)))
  with check ((select private.is_gm(campaign_id)));

revoke all on public.lobby_state from anon;
grant select, insert, update on public.lobby_state to authenticated;

-- ---------------------------------------------------------------------------
-- Mural de bilhetes (ficam entre as sessões)
-- ---------------------------------------------------------------------------

create table public.lobby_notes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 280),
  color text not null default 'amarelo'
    check (color in ('amarelo', 'rosa', 'azul', 'verde', 'lilas')),
  created_at timestamptz not null default now()
);

create index lobby_notes_campaign_idx on public.lobby_notes (campaign_id, created_at desc);

alter table public.lobby_notes enable row level security;

create policy lobby_notes_select on public.lobby_notes for select to authenticated
  using ((select private.is_member(campaign_id)));
create policy lobby_notes_insert on public.lobby_notes for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (select private.campaign_role(campaign_id)) in ('mestre', 'comestre', 'jogador')
  );
-- quem escreveu tira o próprio bilhete; o mestre arruma o mural
create policy lobby_notes_delete on public.lobby_notes for delete to authenticated
  using (author_id = (select auth.uid()) or (select private.is_gm(campaign_id)));

revoke all on public.lobby_notes from anon;
grant select, insert, delete on public.lobby_notes to authenticated;

-- ---------------------------------------------------------------------------
-- Bandeja de dados (histórico curto das rolagens feitas na sala)
-- ---------------------------------------------------------------------------

create table public.lobby_rolls (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  expression text not null check (char_length(expression) between 1 and 60),
  -- [{ sides, value }]
  dice jsonb not null check (jsonb_typeof(dice) = 'array' and jsonb_array_length(dice) <= 200),
  total integer not null,
  created_at timestamptz not null default now()
);

create index lobby_rolls_campaign_idx on public.lobby_rolls (campaign_id, created_at desc);

alter table public.lobby_rolls enable row level security;

create policy lobby_rolls_select on public.lobby_rolls for select to authenticated
  using ((select private.is_member(campaign_id)));
create policy lobby_rolls_insert on public.lobby_rolls for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (select private.campaign_role(campaign_id)) in ('mestre', 'comestre', 'jogador')
  );
create policy lobby_rolls_delete on public.lobby_rolls for delete to authenticated
  using ((select private.is_gm(campaign_id)));

revoke all on public.lobby_rolls from anon;
grant select, insert, delete on public.lobby_rolls to authenticated;

-- Mudanças de estado, bilhetes e rolagens chegam ao vivo (respeitando a RLS acima).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.lobby_state;
    alter publication supabase_realtime add table public.lobby_notes;
    alter publication supabase_realtime add table public.lobby_rolls;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Canal privado da sala: "sala:<campaign_id>", só para membros
-- ---------------------------------------------------------------------------

-- Lê o id da campanha do nome do canal; nomes fora do padrão dão null (e a política nega).
create or replace function private.lobby_campaign(p_topic text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_topic ~ '^sala:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then substr(p_topic, 6)::uuid
  end;
$$;

grant execute on function private.lobby_campaign(text) to authenticated;

create policy lobby_channel_read on realtime.messages for select to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select private.is_member(private.lobby_campaign((select realtime.topic()))))
  );

create policy lobby_channel_write on realtime.messages for insert to authenticated
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select private.is_member(private.lobby_campaign((select realtime.topic()))))
  );
