-- Área do jogador: anotações pessoais (dentro ou fora de uma mesa, ligadas ou não a um
-- personagem) e a conversa da mesa.

-- ---------------------------------------------------------------------------
-- Anotações
-- ---------------------------------------------------------------------------

-- Anotação fora de mesa é sempre privada: não há com quem compartilhar.
alter table public.notes alter column campaign_id drop not null;
alter table public.notes
  add constraint notes_outside_campaign_private
  check (campaign_id is not null or visibility = 'privada');

alter table public.notes
  add column character_id uuid references public.characters (id) on delete set null,
  add column pinned boolean not null default false,
  add constraint notes_body_size check (char_length(body) <= 100000);

create index notes_character_id_idx on public.notes (character_id);

create or replace function private.owns_character(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.characters
    where id = p_character_id and owner_id = (select auth.uid())
  );
$$;

-- Só pode compartilhar a nota com quem é da mesma mesa da nota.
create or replace function private.can_share_note(p_note_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.notes n
    join public.campaign_members m on m.campaign_id = n.campaign_id
    where n.id = p_note_id
      and n.author_id = (select auth.uid())
      and m.user_id = p_user_id
  );
$$;

revoke all on function private.owns_character(uuid), private.can_share_note(uuid, uuid)
  from public, anon;
grant execute on function private.owns_character(uuid), private.can_share_note(uuid, uuid)
  to authenticated;

drop policy notes_insert on public.notes;
drop policy notes_update on public.notes;

create policy notes_insert on public.notes for insert to authenticated with check (
  author_id = (select auth.uid())
  and (campaign_id is null or (select private.is_member(campaign_id)))
  and (character_id is null or (select private.owns_character(character_id)))
);
create policy notes_update on public.notes for update to authenticated
  using (author_id = (select auth.uid()))
  with check (
    author_id = (select auth.uid())
    and (campaign_id is null or (select private.is_member(campaign_id)))
    and (character_id is null or (select private.owns_character(character_id)))
  );

drop policy note_shares_write on public.note_shares;
create policy note_shares_insert on public.note_shares for insert to authenticated
  with check ((select private.can_share_note(note_id, user_id)));
create policy note_shares_delete on public.note_shares for delete to authenticated
  using ((select private.is_note_author(note_id)));

-- ---------------------------------------------------------------------------
-- Conversa da mesa
-- ---------------------------------------------------------------------------

create table public.campaign_messages (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index campaign_messages_campaign_idx
  on public.campaign_messages (campaign_id, created_at desc);
create index campaign_messages_author_idx on public.campaign_messages (author_id);

alter table public.campaign_messages enable row level security;

create policy campaign_messages_select on public.campaign_messages for select to authenticated
  using ((select private.is_member(campaign_id)));
-- Observadores leem, mas não escrevem.
create policy campaign_messages_insert on public.campaign_messages for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (select private.campaign_role(campaign_id)) in ('mestre', 'comestre', 'jogador')
  );
-- Quem escreveu apaga a própria mensagem; o mestre modera a mesa.
create policy campaign_messages_delete on public.campaign_messages for delete to authenticated
  using (author_id = (select auth.uid()) or (select private.is_gm(campaign_id)));

revoke all on public.campaign_messages from anon;
grant select, insert, delete on public.campaign_messages to authenticated;

-- Mensagens novas chegam ao vivo pelo Realtime (que respeita a RLS acima).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.campaign_messages;
  end if;
end;
$$;
