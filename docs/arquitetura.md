# Arquitetura da plataforma

Documento técnico público. Descreve **como** a plataforma é construída, sem conteúdo do mundo do jogo: lore, fichas, regras detalhadas do sistema e segredos do mestre ficam no banco de dados do site, nunca neste repositório.

---

## 1. O que é

Uma plataforma web para mesas de RPG de mesa com sistema próprio:

- **Mestre:** campanhas, sessões, eventos, jogadores, notas privadas, criação de conteúdo (técnicas, itens, criaturas, NPCs, condições), biblioteca reutilizável, plots e documentos.
- **Jogador:** criação de personagem guiada e validada automaticamente, ficha, progressão, diário e notas com visibilidade (privada, para o mestre, para o grupo, para pessoas específicas).
- **Mesa:** uma sala virtual exclusiva para os membros de cada campanha.

Princípio central: **cada campanha é isolada**. Nenhum dado de uma mesa aparece para membros de outra.

---

## 2. Stack

| Camada               | Escolha                                                      | Por quê                                                                 |
| -------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Linguagem            | **TypeScript** em tudo                                       | O motor de regras roda igual no navegador e no servidor                 |
| App                  | **Next.js** (App Router)                                     | Front e back num projeto só                                             |
| Banco                | **PostgreSQL** via **Supabase**                              | Dados relacionais + JSONB para conteúdo flexível                        |
| Autenticação         | **Supabase Auth**                                            | E-mail e login social                                                   |
| Isolamento           | **Row Level Security (RLS)**                                 | O isolamento entre campanhas é garantido pelo banco, não só pelo código |
| Arquivos             | **Supabase Storage**                                         | URLs assinadas para conteúdo privado                                    |
| Tempo real           | **Supabase Realtime** (canais privados, Presence, Broadcast) | Sala da mesa, sessão ao vivo, edição colaborativa                       |
| Editor de documentos | **Tiptap** + **Yjs**                                         | Texto rico, links internos, edição simultânea                           |
| Animações            | **pixelfx** em `<canvas>`                                    | Efeitos de pixel art gerados por código, sem arquivos de vídeo          |
| ORM / validação      | **Drizzle** + **Zod**                                        | Tipagem ponta a ponta                                                   |
| Interface            | **Tailwind** + **shadcn/ui**, **TanStack Query**             | Componentes acessíveis                                                  |
| Hospedagem           | **Vercel** + Supabase                                        | Sem servidor para administrar                                           |
| Testes               | **Vitest** (regras), **Playwright** (fluxos)                 | O motor de regras concentra os bugs caros                               |

---

## 3. Estrutura do repositório

```
apps/web/              Next.js: telas, rotas, server actions
packages/rules/        Motor de regras puro: computeSheet, validate, budget, dados, dificuldades
packages/rulesets/     Schemas do formato de ruleset + um ruleset de exemplo fictício para testes
packages/fx/           pixelfx (núcleo + efeitos usados) e paletas
packages/lobby/        Motor da sala da mesa: canvas, mapas em tiles, avatares
packages/db/           Schema Drizzle, migrações, políticas RLS
docs/                  Documentação técnica pública
```

O ruleset real de cada campanha fica no banco. O repositório só tem o **formato** e um exemplo inventado.

---

## 4. Motor de regras configurável

As regras são **dados versionados**, não código espalhado.

### 4.1 Princípios

- **A ficha guarda escolhas, não resultados.** Valores derivados (pontos de vida, reservas de energia, defesa, dano) são sempre calculados por `computeSheet(ruleset, escolhas)`.
- **Função pura compartilhada.** O assistente de criação calcula ao vivo no navegador, e o servidor recalcula para validar antes de salvar.
- **Validador** retorna `erro` (bloqueia) ou `aviso` (alerta o mestre), com mensagem legível.
- **Fórmulas** passam por um avaliador seguro (sem `eval`) que aceita só variáveis e funções declaradas.
- **Versionamento:** cada campanha fixa uma versão do ruleset. Ao atualizar, a plataforma mostra o antes e depois de cada ficha. Mestres podem derivar (fork) um ruleset.

### 4.2 Formato (exemplo fictício)

```jsonc
{
  "id": "exemplo",
  "version": "1.0.0",
  "attributes": [
    { "key": "FOR", "name": "Força" },
    { "key": "AGI", "name": "Agilidade" },
  ],
  "attributeMax": 100,
  "bonus": "floor(value / 10) - 1",
  "derived": { "pv": "40 + 2 * CON + rank.pvBonus", "defesa": "10 + bonus(AGI) + armor" },
  "energies": [{ "key": "energiaA", "keyAttribute": "INT" }],
  "energyPool": "2 * keyAttribute + rank.energyBonus",
  "compatibility": { "energiaA": { "energiaB": 3 } },
  "ranks": [{ "key": "rank1", "attributePoints": 20, "pvBonus": 20, "energyBonus": 40 }],
  "creation": {
    "points": 100,
    "racialAttributeMax": 20,
    "skills": { "avancado": 2, "treinado": 4 },
  },
  "skillMastery": { "treinado": 2, "avancado": 4, "mestre": 6 },
  "techniqueBudget": { "rank1": { "dice": "2d8", "cost": 10 } },
  "stacking": { "damagePercentCap": 100, "damageReductionCap": { "default": 50 } },
  "actionEconomy": { "action": 1, "bonus": 1, "reaction": 1 },
  "difficulty": { "facil": 10, "moderada": 13, "dificil": 16 },
  "conditions": [],
  "exhaustion": [],
}
```

### 4.3 Efeitos estruturados

Técnicas e itens descrevem efeitos numa DSL simples, ao lado do texto narrativo:

```jsonc
{ "type": "damage", "dice": "2d8", "attribute": "INT", "bonusIf": [{ "targetHas": "molhado", "extraDice": "1d8" }] }
{ "type": "modifier", "stat": "reducaoDano", "value": 15, "unit": "%", "duration": { "turns": 3 } }
{ "type": "condition", "apply": "preso", "save": "FOR", "duration": { "turns": 2 } }
```

O que a DSL não cobre fica como `"type": "narrative"` e é resolvido na mesa.

### 4.4 Orçamento de conteúdo

O editor de técnicas compara cada técnica com a tabela de orçamento do ruleset (dano esperado × custo × recarga) e mostra se está dentro, acima ou abaixo da curva. Os ajustes (área, controle, ação bônus, recarga, preparação, dano contínuo, síntese de duas energias e Técnica Suprema) mudam a referência de dados e custo, e os números ficam em `techniqueRules` no ruleset. O mestre pode aprovar fora da curva, com o aviso registrado.

---

## 5. Permissões e isolamento

| Papel (por campanha) | Pode                                                                |
| -------------------- | ------------------------------------------------------------------- |
| Mestre (dono)        | Tudo na campanha                                                    |
| Co-mestre            | Igual ao mestre, sem apagar a campanha                              |
| Jogador              | Os próprios personagens e notas, o que foi revelado, a sala da mesa |
| Observador           | Só leitura do conteúdo público                                      |

- Uma pessoa pode ser mestre numa campanha e jogadora em outra.
- Toda tabela com dados de campanha tem `campaign_id` e política RLS baseada em `campaign_members`.
- Conteúdo com **camadas de revelação**: um registro pode ter uma camada pública e uma camada visível só ao mestre até ser revelada a pessoas específicas. A regra de leitura fica no banco.
- Canais de tempo real são privados e autorizados pela mesma associação de membros.

---

## 6. Modelo de dados

```
users, campaigns, campaign_members(papel), rulesets(versão, json, origem)

characters             escolhas (jsonb), estado atual, status (rascunho/pendente/aprovado)
character_progress     marcos, pontos recebidos e gastos, mudanças de rank (histórico auditável)
character_hidden       contadores ocultos visíveis só ao mestre

content_items          tipo (técnica | item | relíquia | criatura | npc | condição | espírito | local | facção),
                       dados (jsonb validado), fx (id pixelfx + opções), raridade, rank, visibilidade, source_id
content_links          liga conteúdo a campanha / personagem
evolution_tracks       trilhas de evolução em estágios + estágio atual
item_instances         item na posse de alguém + estado

sessions, session_events, session_participants, encounters

plots                  tipo (arco | fio | segredo | pista | revelação | laço causal | relógio), estado, valor
plot_links             pista → segredo, plot → personagem / npc / sessão
plot_knowledge         quem sabe o quê, desde qual sessão
world_events           linha do tempo do mundo (aceita eventos marcados como "origem no futuro")

documents              conteúdo (Tiptap/Yjs), pasta, permissões
document_versions      histórico
document_locks         trechos trancados + condição de liberação

notes, note_shares, reveals

lobby_state            cenário, hora do dia e clima escolhidos pelo mestre
lobby_notes            mural de bilhetes
lobby_rolls            últimas rolagens da bandeja de dados (sorteio no servidor)
```

**Biblioteca:** importar conteúdo gera uma **cópia** com `source_id`, para a campanha não quebrar se o original mudar.

---

## 7. Módulos

### 7.1 Criação de personagem guiada

Assistente em etapas (conceito, origem, afinidades, atributos, perícias, técnicas, equipamento, história, revisão), cada uma validada ao vivo pelo motor de regras. No fim, a ficha vai para aprovação do mestre, que pode aprovar, pedir ajuste ou aprovar com exceções registradas.

### 7.2 Plots

Área do mestre para organizar a história: arcos, fios, segredos, pistas, revelações, laços causais e relógios. Cada item tem estado, ligações e **quem já sabe**. Visões: quadro por estado, teia de pistas → segredos, linha do tempo do mundo × linha do tempo das sessões, e ganchos por personagem.

### 7.3 Documentos editáveis

Editor de texto rico com links internos (`[[Lugar]]`, `@Personagem`), histórico de versões, comentários, edição simultânea, permissão por documento e **trechos trancados** que se revelam por ação do mestre ou por condição. Exporta Markdown e PDF.

### 7.4 Sala da mesa

Sala em pixel art exclusiva para os membros da campanha: avatares originais, presença, movimento, chat, emotes, mural, cenários escolhidos pelo mestre, hora e clima ligados ao tempo do jogo, trilha ambiente, bandeja de dados compartilhada e efeitos pixelfx. Canvas 2D, mapa em tiles, Presence para posições, Broadcast para chat e dados, estado persistente no Postgres. Toda a arte é original.

O motor fica em `packages/lobby` (cenários em tiles, caminhos, movimento, avatares 16×20 desenhados por código a partir da aparência do personagem, luz e clima) e não depende de React nem do Supabase. A página `campanhas/[id]/sala` liga o motor a dois canais: `sala:<id>`, privado (Presence e Broadcast, autorizado por políticas em `realtime.messages` que só deixam entrar membros da mesa), e um canal de mudanças do banco para o ambiente, o mural, os dados e a conversa. As falas viram mensagens da conversa da mesa. O modo leve, para máquinas fracas, desenha cerca de 20 quadros por segundo e tira o clima animado, mantendo a luz da hora do dia.

### 7.5 Animações (pixelfx)

Uma técnica guarda só a referência ao efeito e suas opções:

```jsonc
"fx": { "id": "categoria/efeito", "options": { "palette": "arcane", "seed": 7, "size": 1.2 }, "act": true }
```

Catálogo pesquisável com pré-visualização ao vivo, paleta padrão por tipo de energia, nenhum upload. Respeita `prefers-reduced-motion`. A licença e o aviso de copyright do pixelfx ficam junto do código copiado.

Na prática a técnica guarda a chave do catálogo (`effect`) e a paleta (`palette`). O catálogo em `packages/fx/src/effects.ts` agrupa os efeitos por tipo (disparos, corpo a corpo, magia, luz, proteção, elementos, sombra, estados) e carrega cada módulo só quando ele vai tocar. Efeitos com personagem tocam o `act` do pixelfx: preparo, congelamento no impacto, alvo reagindo e volta. Movimentos próprios ficam em `packages/fx/src/moves/`, montados com peças do pixelfx; neles a paleta da técnica vale para todas as peças.

---

## 8. Roadmap

| Fase | Entrega                                                                                 |
| ---- | --------------------------------------------------------------------------------------- |
| 0    | Ruleset v1 fechado e testado numa sessão                                                |
| 1    | Fundação: login, campanhas, convites, papéis, RLS, CI                                   |
| 2    | Personagem: motor de regras + testes, assistente de criação, ficha, aprovação           |
| 3    | Conteúdo: técnicas com pixelfx e orçamento, itens, trilhas de evolução, criaturas, NPCs |
| 4    | Campanha: plots, linha do tempo, documentos, wiki com camadas, notas, sessões           |
| 5    | Mesa ao vivo: rolagens, iniciativa, recursos em tempo real, encontros                   |
| 6    | Sala da mesa                                                                            |
| 7    | Comunidade: vitrine de conteúdo, editor visual de rulesets                              |

As fases 1 e 2 formam o MVP.

### 8.1 Pendências conhecidas

- **Área do jogador:** fichas, anotações pessoais e conversa entre jogadores da mesa.
- **Aparência mais rica:** o editor atual tem poucas opções e é especialmente pobre para personagens femininas. Faltam tipos de corpo, formatos de rosto, cílios, sobrancelhas e maquiagem, muito mais cabelos (tranças, rabos, cachos, crespos, franjas), roupas em camadas (parte de cima, de baixo, capa, botas, luvas), vestidos e saias, acessórios, armas visíveis, traços de raça (orelhas, chifres, cauda, asas), seletor de cor livre, corpo inteiro e predefinições.
- **Mais animações:** o catálogo tem cerca de 95 efeitos com personagem animado, incluindo tiros de sniper, teleportes, curas e fusões de elementos (as fusões usam cores fixas por elemento; os outros movimentos próprios seguem a paleta da técnica). Faltam efeitos próprios para invocação de espíritos, arma flutuante e páginas de grimório, e um seletor de cores livre por técnica.
- **Sala da mesa:** já há sete cenários, presença e movimento ao vivo, falas, emotes, hora do dia, clima, mural, bandeja de dados e cartão da próxima sessão. Faltam a trilha ambiente (rádio) e os efeitos das técnicas na sala.
- **Área do mestre:** já há sessões com planejamento (objetivo, cenas, preparo, notas secretas e resumo publicável) e um quadro de ganchos. Faltam arcos, segredos e pistas com "quem já sabe", linha do tempo e encontros prontos.
