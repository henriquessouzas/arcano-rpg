-- Ficha travada durante a revisão: enquanto está pendente, aprovada ou arquivada, só o
-- mestre muda nome e escolhas. O jogador pode retirar o envio (volta a rascunho) e editar.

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
  if (new.name is distinct from old.name or new.choices is distinct from old.choices)
     and old.status in ('pendente', 'aprovado', 'arquivado')
     and not private.is_gm(new.campaign_id) then
    raise exception 'A ficha está em revisão ou aprovada: só o mestre pode alterá-la' using errcode = '42501';
  end if;
  return new;
end;
$$;
