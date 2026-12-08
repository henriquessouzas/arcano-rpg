# arcano-rpg

Plataforma web para mesas de RPG com sistema próprio: criação de personagem guiada e validada, área do mestre com conteúdo, plots e documentos, e uma sala virtual exclusiva para cada mesa.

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

## Contribuindo

O projeto usa um gitflow simplificado: veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença

Código sob a licença [MIT](LICENSE).
