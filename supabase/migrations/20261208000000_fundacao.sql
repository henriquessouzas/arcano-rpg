-- Fundação: perfis, campanhas, membros, convites, rulesets, personagens e notas.
-- Regra de ouro: cada campanha é isolada. Todo acesso passa por RLS baseada em campaign_members.

-- Funções auxiliares ficam num schema que a API não expõe.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

create type public.campaign_role as enum ('mestre', 'comestre', 'jogador', 'observador');
create type public.character_status as enum ('rascunho', 'pendente', 'ajustes', 'aprovado', 'arquivado');
create type public.note_visibility as enum ('privada', 'mestre', 'grupo', 'especifica');

-- ---------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Perfis (1:1 com auth.users)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Rulesets (conjuntos de regras versionados)
-- ---------------------------------------------------------------------------

create table public.rulesets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9-]*$'),
  version text not null check (version ~ '^\d+\.\d+\.\d+$'),
  name text not null,
  data jsonb not null,
  -- de qual ruleset este foi derivado (fork)
  source_id uuid references public.rulesets (id) on delete set null,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_id, key, version)
);

create index rulesets_owner_id_idx on public.rulesets (owner_id);
create index rulesets_source_id_idx on public.rulesets (source_id);

-- ---------------------------------------------------------------------------
-- Campanhas e membros
-- ---------------------------------------------------------------------------

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text,
  -- cada campanha fixa uma versão de ruleset
  ruleset_id uuid references public.rulesets (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index campaigns_owner_id_idx on public.campaigns (owner_id);
create index campaigns_ruleset_id_idx on public.campaigns (ruleset_id);
create trigger campaigns_touch before update on public.campaigns
  for each row execute function private.touch_updated_at();

create table public.campaign_members (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.campaign_role not null,
  joined_at timestamptz not null default now(),
  primary key (campaign_id, user_id)
);

-- a PK cobre buscas por campanha; este cobre "minhas campanhas"
create index campaign_members_user_id_idx on public.campaign_members (user_id);

-- Funções usadas nas políticas. SECURITY DEFINER para não recursar na RLS de campaign_members;
-- sempre filtram pelo usuário atual, então não vazam nada de outros usuários.
create or replace function private.campaign_role(p_campaign_id uuid)
returns public.campaign_role
language sql
stable
security definer
set search_path = ''
as $$
  select role
  from public.campaign_members
  where campaign_id = p_campaign_id
    and user_id = (select auth.uid());
$$;

create or replace function private.is_member(p_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.campaign_role(p_campaign_id) is not null;
$$;

create or replace function private.is_gm(p_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.campaign_role(p_campaign_id) in ('mestre', 'comestre'), false);
$$;

revoke all on function private.campaign_role(uuid), private.is_member(uuid), private.is_gm(uuid)
  from public, anon;
grant execute on function private.campaign_role(uuid), private.is_member(uuid), private.is_gm(uuid)
  to authenticated;

-- Quem cria a campanha entra como mestre automaticamente.
create or replace function private.add_owner_as_gm()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.campaign_members (campaign_id, user_id, role)
  values (new.id, new.owner_id, 'mestre');
  return new;
end;
$$;

create trigger campaigns_add_owner after insert on public.campaigns
  for each row execute function private.add_owner_as_gm();

-- ---------------------------------------------------------------------------
-- Convites
-- ---------------------------------------------------------------------------

create table public.campaign_invites (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  role public.campaign_role not null default 'jogador' check (role <> 'mestre'),
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  max_uses int check (max_uses is null or max_uses > 0),
  uses int not null default 0,
  created_at timestamptz not null default now()
);

create index campaign_invites_campaign_id_idx on public.campaign_invites (campaign_id);
create index campaign_invites_created_by_idx on public.campaign_invites (created_by);

-- Aceitar convite: valida o código e adiciona o usuário atual como membro.
create or replace function public.accept_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.campaign_invites;
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'É preciso estar logado para aceitar um convite' using errcode = '28000';
  end if;

  select * into v_invite
  from public.campaign_invites
  where code = p_code
  for update;

  if not found or v_invite.expires_at < now()
     or (v_invite.max_uses is not null and v_invite.uses >= v_invite.max_uses) then
    raise exception 'Convite inválido ou expirado' using errcode = 'P0002';
  end if;

  insert into public.campaign_members (campaign_id, user_id, role)
  values (v_invite.campaign_id, v_user, v_invite.role)
  on conflict (campaign_id, user_id) do nothing;

  update public.campaign_invites set uses = uses + 1 where id = v_invite.id;
  return v_invite.campaign_id;
end;
$$;

revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Personagens
-- ---------------------------------------------------------------------------

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  -- só as escolhas; valores derivados são sempre calculados pelo motor de regras
  choices jsonb not null default '{}'::jsonb,
  status public.character_status not null default 'rascunho',
  -- comentário do mestre ao pedir ajustes ou aprovar com exceções
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index characters_campaign_id_idx on public.characters (campaign_id);
create index characters_owner_id_idx on public.characters (owner_id);
create trigger characters_touch before update on public.characters
  for each row execute function private.touch_updated_at();

-- Só o mestre aprova: o dono pode mover entre rascunho e pendente, nada além.
create or replace function private.guard_character_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.campaign_id is distinct from old.campaign_id or new.owner_id is distinct from old.owner_id then
    raise exception 'Não é possível mover a ficha de campanha ou de dono' using errcode = '42501';
  end if;
  if new.status is distinct from old.status
     and not private.is_gm(new.campaign_id)
     and not (old.status in ('rascunho', 'pendente', 'ajustes') and new.status in ('rascunho', 'pendente')) then
    raise exception 'Só o mestre pode mudar a ficha para "%"', new.status using errcode = '42501';
  end if;
  if new.review_note is distinct from old.review_note and not private.is_gm(new.campaign_id) then
    raise exception 'Só o mestre escreve a nota de revisão' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger characters_guard_status before update on public.characters
  for each row execute function private.guard_character_status();

-- ---------------------------------------------------------------------------
-- Notas
-- ---------------------------------------------------------------------------

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '',
  visibility public.note_visibility not null default 'privada',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notes_campaign_id_idx on public.notes (campaign_id);
create index notes_author_id_idx on public.notes (author_id);
create trigger notes_touch before update on public.notes
  for each row execute function private.touch_updated_at();

create table public.note_shares (
  note_id uuid not null references public.notes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (note_id, user_id)
);

create index note_shares_user_id_idx on public.note_shares (user_id);

create or replace function private.note_shared_with_me(p_note_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.note_shares
    where note_id = p_note_id and user_id = (select auth.uid())
  );
$$;

create or replace function private.is_note_author(p_note_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.notes
    where id = p_note_id and author_id = (select auth.uid())
  );
$$;

revoke all on function private.note_shared_with_me(uuid), private.is_note_author(uuid) from public, anon;
grant execute on function private.note_shared_with_me(uuid), private.is_note_author(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.rulesets enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_members enable row level security;
alter table public.campaign_invites enable row level security;
alter table public.characters enable row level security;
alter table public.notes enable row level security;
alter table public.note_shares enable row level security;

-- Perfis: qualquer usuário logado vê nomes (para listas de membros); cada um edita o seu.
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Rulesets: o dono faz tudo; públicos e os usados por campanhas das quais sou membro são legíveis.
create policy rulesets_select on public.rulesets for select to authenticated using (
  owner_id = (select auth.uid())
  or is_public
  or exists (
    select 1 from public.campaigns c
    where c.ruleset_id = rulesets.id and (select private.is_member(c.id))
  )
);
create policy rulesets_insert on public.rulesets for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy rulesets_update on public.rulesets for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy rulesets_delete on public.rulesets for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Campanhas: membros veem; qualquer um cria a sua; mestres editam; só o dono apaga.
create policy campaigns_select on public.campaigns for select to authenticated
  using ((select private.is_member(id)));
create policy campaigns_insert on public.campaigns for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy campaigns_update on public.campaigns for update to authenticated
  using ((select private.is_gm(id))) with check ((select private.is_gm(id)));
create policy campaigns_delete on public.campaigns for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Membros: membros veem a lista; mestres gerenciam; cada um pode sair (exceto o dono).
create policy members_select on public.campaign_members for select to authenticated
  using ((select private.is_member(campaign_id)));
create policy members_update on public.campaign_members for update to authenticated
  using ((select private.is_gm(campaign_id)) and role <> 'mestre')
  with check ((select private.is_gm(campaign_id)) and role <> 'mestre');
create policy members_delete on public.campaign_members for delete to authenticated using (
  role <> 'mestre'
  and ((select private.is_gm(campaign_id)) or user_id = (select auth.uid()))
);
-- inserção só pelo gatilho do dono e por accept_invite (security definer)

-- Convites: só mestres.
create policy invites_all on public.campaign_invites for all to authenticated
  using ((select private.is_gm(campaign_id)))
  with check ((select private.is_gm(campaign_id)) and created_by = (select auth.uid()));

-- Personagens: membros veem os aprovados e os próprios; mestres veem todos.
create policy characters_select on public.characters for select to authenticated using (
  owner_id = (select auth.uid())
  or (select private.is_gm(campaign_id))
  or (status = 'aprovado' and (select private.is_member(campaign_id)))
);
create policy characters_insert on public.characters for insert to authenticated with check (
  owner_id = (select auth.uid())
  and status in ('rascunho', 'pendente')
  and (select private.campaign_role(campaign_id)) in ('mestre', 'comestre', 'jogador')
);
create policy characters_update on public.characters for update to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_gm(campaign_id)))
  with check (owner_id = (select auth.uid()) or (select private.is_gm(campaign_id)));
create policy characters_delete on public.characters for delete to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_gm(campaign_id)));

-- Notas: visibilidade por nota.
create policy notes_select on public.notes for select to authenticated using (
  author_id = (select auth.uid())
  or (visibility = 'grupo' and (select private.is_member(campaign_id)))
  or (visibility = 'mestre' and (select private.is_gm(campaign_id)))
  or (visibility = 'especifica' and (select private.note_shared_with_me(id)))
);
create policy notes_insert on public.notes for insert to authenticated
  with check (author_id = (select auth.uid()) and (select private.is_member(campaign_id)));
create policy notes_update on public.notes for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy notes_delete on public.notes for delete to authenticated
  using (author_id = (select auth.uid()));

create policy note_shares_select on public.note_shares for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_note_author(note_id)));
create policy note_shares_write on public.note_shares for all to authenticated
  using ((select private.is_note_author(note_id)))
  with check ((select private.is_note_author(note_id)));

-- Privilégios de tabela: anon não acessa nada; authenticated passa pela RLS.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
