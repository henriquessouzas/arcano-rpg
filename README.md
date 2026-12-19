# arcano-rpg

Plataforma web para mesas de RPG com sistema próprio: criação de personagem guiada e validada, área do mestre com conteúdo, plots e documentos, e uma sala virtual exclusiva para cada mesa.

[Abrir o site](https://arcano-rpg.vercel.app)

![Página inicial do Arcano](docs/telas/inicio.png)

> Em desenvolvimento. O conteúdo do mundo do jogo (lore, fichas, notas do mestre) não fica neste repositório: ele vive no banco de dados do site.

## Estrutura

```
apps/web/            App Next.js
packages/rules/      Motor de regras puro (cálculo e validação de fichas)
packages/db/         Schema do banco, migrações e políticas de acesso
packages/fx/         Efeitos de pixel art das técnicas
docs/                Documentação técnica
```

Mais detalhes em [docs/arquitetura.md](docs/arquitetura.md).

## Rodando localmente

Requer Node 22.

```bash
npm install
npm test          # testes
npm run typecheck # checagem de tipos
npm run dev       # app em http://localhost:3000
```

### Login (opcional)

Sem configuração o site roda sem login. Para ativar:

1. Crie um projeto no [Supabase](https://supabase.com) e aplique as migrações de `supabase/migrations/` (pelo SQL Editor ou com a CLI do Supabase).
2. Em **Authentication > URL Configuration**, use `http://localhost:3000` como Site URL e adicione `http://localhost:3000/auth/confirm` às Redirect URLs.
3. Copie `apps/web/.env.example` para `apps/web/.env.local` e preencha a URL e a publishable key do projeto (**Project Settings > API**).

Com o login ativo aparecem as campanhas (`/campanhas`): quem cria vira mestre, gera links de convite com papel, validade e limite de usos, e gerencia os membros. Quem abre o link (`/convite/<código>`) vê a campanha e o papel antes de entrar.

Cada mesa tem a própria cópia das regras do Arcano, que o mestre ajusta em **Regras da mesa** (ranks, atributos, fórmulas, energias, perícias e limites de criação). Os jogadores criam personagens na mesa e enviam para o mestre aprovar; fora de uma mesa dá para criar um personagem livre, com menos opções. Cada personagem tem um retrato em pixel art montado no editor de aparência (rosto, cabelo, roupa, acessórios, fundo e brilho da energia), além da descrição física.

O login é por link mágico no e-mail, sem senha. A sessão é renovada pelo `proxy.ts` a cada requisição, e o acesso aos dados é decidido pelas políticas RLS do banco.

## Contribuindo

O projeto usa um gitflow simplificado: veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença

Código sob a licença [MIT](LICENSE).
