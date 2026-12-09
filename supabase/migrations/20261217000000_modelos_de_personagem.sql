-- Modelos de personagem: fichas prontas que o mestre deixa na mesa para os jogadores
-- começarem a criação a partir delas (por exemplo, para recriar um personagem que já existia
-- fora do site). O jogador cria uma ficha nova copiando o modelo; o modelo não muda.
--
-- `choices` tem o mesmo formato da coluna `characters.choices` (escolhas de regra mais
-- `story` e `appearance`). Quem vê: todos os membros da mesa. Quem escreve: mestre e co-mestre.

create table public.character_templates (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  summary text not null default '' check (char_length(summary) <= 280),
  choices jsonb not null default '{}'::jsonb
    check (jsonb_typeof(choices) = 'object' and pg_column_size(choices) <= 200000),
  position integer not null default 0,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index character_templates_campaign_idx
  on public.character_templates (campaign_id, position);
create trigger character_templates_touch before update on public.character_templates
  for each row execute function private.touch_updated_at();

alter table public.character_templates enable row level security;

create policy character_templates_select on public.character_templates for select to authenticated
  using ((select private.is_member(campaign_id)));
create policy character_templates_insert on public.character_templates for insert to authenticated
  with check ((select private.is_gm(campaign_id)));
create policy character_templates_update on public.character_templates for update to authenticated
  using ((select private.is_gm(campaign_id)))
  with check ((select private.is_gm(campaign_id)));
create policy character_templates_delete on public.character_templates for delete to authenticated
  using ((select private.is_gm(campaign_id)));

revoke all on public.character_templates from anon;
grant select, insert, update, delete on public.character_templates to authenticated;
