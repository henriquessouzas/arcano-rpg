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

| Tabela             | Quem vê                                                                              | Quem altera                                                                          |
| ------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `campaigns`        | Membros                                                                              | Mestres editam; só o dono apaga                                                      |
| `campaign_members` | Membros                                                                              | Mestres gerenciam; o dono não pode ser rebaixado; cada um pode sair                  |
| `campaign_invites` | Mestres                                                                              | Mestres; nunca dão o papel de mestre                                                 |
| `characters`       | O dono, os mestres, e todos os membros quando aprovada; a ficha livre só o dono      | O dono e os mestres; só mestres aprovam, pedem ajustes ou escrevem a nota de revisão |
| `notes`            | Conforme `visibility`: privada, mestre, grupo ou específica                          | Só o autor                                                                           |
| `library_books`    | Todos os logados; livros "só mestres" para quem é mestre ou co-mestre de alguma mesa | Editores da biblioteca                                                               |
| `library_pages`    | Como o livro, e o capítulo "só mestres" segue a mesma regra                          | Editores da biblioteca                                                               |
| `rulesets`         | O dono, os públicos e os usados por campanhas das quais sou membro                   | O dono e os mestres da campanha que usa o ruleset                                    |

Entrar numa campanha só acontece por `accept_invite(code)`, que confere validade e limite de usos.

Quem recebe um link de convite ainda não é membro e, pela RLS, não enxerga a campanha. Por isso `invite_preview(code)` devolve só o nome da campanha, o papel oferecido e se o convite ainda vale, para a página de convite mostrar o que a pessoa está aceitando. As duas funções são `security definer` com `search_path` vazio e só podem ser chamadas por usuários logados.

## Regras da mesa

Cada campanha nasce com a própria cópia do ruleset Arcano (`packages/rules/rulesets/arcano.ts`) na tabela `rulesets`, e `campaigns.ruleset_id` aponta para ela. O mestre e o co-mestre editam essa cópia sem afetar outras mesas. Um gatilho impede que a campanha aponte para o ruleset privado de outra pessoa.

`campaigns.creation_rules` guarda os limites de criação da mesa: liberdade total ou ranks iniciais e energias liberadas, técnicas próprias, quantas técnicas na criação, se pode começar com técnica acima do rank e personagens por jogador. O formato é validado pelo site.

## Fichas

- **Ficha da mesa:** rascunho → pendente (o jogador envia) → aprovada ou com ajustes pedidos (o mestre decide). Pendente, aprovada ou arquivada, só o mestre muda nome e escolhas; o jogador pode retirar o envio para voltar a editar.
- **Personagem livre:** `campaign_id` nulo, visível só para o dono e sem revisão (fica em rascunho ou arquivado).
- `choices` guarda só as escolhas (rank, atributos, afinidades, perícias, equipamento) e, na chave `story`, conceito, origem e história. Na chave `appearance` fica o visual: estilos e cores do retrato e a descrição física. O retrato em pixel art é desenhado no navegador a partir dessas escolhas; nenhuma imagem é guardada. Na lista `techniques` ficam as técnicas do personagem (rank, energia e síntese, execução, efeito, custo, situação de aprendizado e animação); orçamento, CD de aprendizado e custo acima do rank são calculados pelo motor de regras a partir de `techniqueRules` do ruleset. Valores derivados são sempre calculados pelo motor de regras.

## Biblioteca

Livro de Regras, Livro do Mestre e História do Mundo moram em `library_books` e `library_pages` (um capítulo por linha, texto em Markdown). A migração cria só os livros vazios: o conteúdo é escrito pelo site, nunca vai para o repositório.

- `audience` (`todos` ou `mestres`) vale para o livro e para cada capítulo. `private.is_gm_anywhere()` responde se o usuário é mestre ou co-mestre de alguma mesa.
- Só quem está em `library_editors` escreve. Esse papel não é concedido pela API: adicione o usuário pelo SQL Editor do Supabase:

  ```sql
  insert into public.library_editors (user_id)
  select id from auth.users where email = 'voce@exemplo.com';
  ```

- `search_library(q)` faz busca de texto completo em português (`websearch_to_tsquery`, título com peso maior) e devolve um trecho com os termos entre « e ». Roda com a RLS de quem busca, então nunca mostra capítulo que a pessoa não pode ler.
- O site importa um Markdown grande (colado ou arquivo .md) quebrando um capítulo por título `#`.

## Testes

`packages/db/src/testing` sobe um Postgres em memória com [PGlite](https://pglite.dev), aplica as migrações e roda as consultas como usuários diferentes (`set role authenticated` + JWT simulado), exatamente como a RLS é avaliada no Supabase. Um teste também confere que o schema Drizzle tem as mesmas colunas das migrações.

```bash
npx vitest run packages/db
```
