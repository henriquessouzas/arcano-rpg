-- Regras da mesa: cada campanha usa a própria cópia de um ruleset, que os mestres dela editam.

-- Mestre e co-mestre editam o ruleset usado pela campanha deles, além do dono do ruleset.
drop policy rulesets_update on public.rulesets;
create policy rulesets_update on public.rulesets for update to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.campaigns c
      where c.ruleset_id = rulesets.id and (select private.is_gm(c.id))
    )
  )
  with check (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.campaigns c
      where c.ruleset_id = rulesets.id and (select private.is_gm(c.id))
    )
  );

-- A campanha só aponta para um ruleset do próprio usuário ou público: ninguém expõe aos
-- membros da sua mesa o ruleset privado de outra pessoa.
create or replace function private.guard_campaign_ruleset()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.ruleset_id is not null
     and (tg_op = 'INSERT' or new.ruleset_id is distinct from old.ruleset_id)
     and not exists (
       select 1 from public.rulesets r
       where r.id = new.ruleset_id and (r.owner_id = auth.uid() or r.is_public)
     ) then
    raise exception 'Ruleset indisponível para esta campanha' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger campaigns_guard_ruleset before insert or update on public.campaigns
  for each row execute function private.guard_campaign_ruleset();
