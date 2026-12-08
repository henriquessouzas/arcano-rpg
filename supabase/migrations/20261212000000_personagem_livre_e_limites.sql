-- Personagem livre: o jogador cria personagens fora de qualquer mesa, visíveis só para ele.
-- Sem mesa não há mestre, então a ficha livre não passa por revisão.
alter table public.characters alter column campaign_id drop not null;
alter table public.characters add constraint characters_livre_sem_revisao
  check (campaign_id is not null or status in ('rascunho', 'arquivado'));

create index characters_owner_livre_idx on public.characters (owner_id) where campaign_id is null;

drop policy characters_insert on public.characters;
create policy characters_insert on public.characters for insert to authenticated with check (
  owner_id = (select auth.uid())
  and status in ('rascunho', 'pendente')
  and (
    campaign_id is null
    or (select private.campaign_role(campaign_id)) in ('mestre', 'comestre', 'jogador')
  )
);

-- Limites de criação da mesa (ranks iniciais, energias liberadas, técnicas próprias...).
-- O formato é validado pelo site; o banco só guarda e deixa os mestres editarem.
alter table public.campaigns add column creation_rules jsonb not null default '{}'::jsonb;
