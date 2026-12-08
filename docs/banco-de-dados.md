# Banco de dados

O banco é PostgreSQL no Supabase. A fonte da verdade são as migrações em `supabase/migrations/`; o pacote `@arcano/db` espelha as tabelas em Drizzle para consultas tipadas.

## Isolamento entre campanhas

Toda tabela com dados de campanha tem `campaign_id` e **Row Level Security** ligada. As políticas usam três funções do schema `private` (que a API não expõe):

| Função                            | Responde                                      |
| --------------------------------- | --------------------------------------------- |
| `private.campaign_role(campanha)` | O papel do usuário atual na campanha, ou nulo |
| `private.is_member(campanha)`     | O usuário atual é membro?                     |
| `private.is_gm(campanha)`         | O usuário atual é mestre ou co-mestre?        |

Elas são `security definer` para não recursar na RLS de `campaign_members`, e sempre filtram por `auth.uid()`, então não revelam dados de outros usuários. Nas políticas, as chamadas ficam dentro de `(select ...)` para o Postgres avaliar uma vez por consulta.

## Regras principais

| Tabela             | Quem vê                                                            | Quem altera                                                                          |
| ------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `campaigns`        | Membros                                                            | Mestres editam; só o dono apaga                                                      |
| `campaign_members` | Membros                                                            | Mestres gerenciam; o dono não pode ser rebaixado; cada um pode sair                  |
| `campaign_invites` | Mestres                                                            | Mestres; nunca dão o papel de mestre                                                 |
| `characters`       | O dono, os mestres, e todos os membros quando aprovada             | O dono e os mestres; só mestres aprovam, pedem ajustes ou escrevem a nota de revisão |
| `notes`            | Conforme `visibility`: privada, mestre, grupo ou específica        | Só o autor                                                                           |
| `rulesets`         | O dono, os públicos e os usados por campanhas das quais sou membro | Só o dono                                                                            |

Entrar numa campanha só acontece por `accept_invite(code)`, que confere validade e limite de usos.

Quem recebe um link de convite ainda não é membro e, pela RLS, não enxerga a campanha. Por isso `invite_preview(code)` devolve só o nome da campanha, o papel oferecido e se o convite ainda vale, para a página de convite mostrar o que a pessoa está aceitando. As duas funções são `security definer` com `search_path` vazio e só podem ser chamadas por usuários logados.

## Testes

`packages/db/src/testing` sobe um Postgres em memória com [PGlite](https://pglite.dev), aplica as migrações e roda as consultas como usuários diferentes (`set role authenticated` + JWT simulado), exatamente como a RLS é avaliada no Supabase. Um teste também confere que o schema Drizzle tem as mesmas colunas das migrações.

```bash
npx vitest run packages/db
```
