-- Prévia de convite: quem tem o código vê o nome da campanha e o papel antes de aceitar.
-- A RLS de campaigns e campaign_invites não deixa um não membro ler nada disso, então a
-- leitura passa por esta função, que só responde para um código exato (32 caracteres
-- aleatórios) e não revela mais do que a tela de convite precisa.

create or replace function public.invite_preview(p_code text)
returns table (campaign_name text, role public.campaign_role, is_valid boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.name,
    i.role,
    i.expires_at > now() and (i.max_uses is null or i.uses < i.max_uses)
  from public.campaign_invites i
  join public.campaigns c on c.id = i.campaign_id
  where i.code = p_code;
$$;

revoke all on function public.invite_preview(text) from public, anon;
grant execute on function public.invite_preview(text) to authenticated;
