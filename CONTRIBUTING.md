# Como contribuir

O projeto segue um **gitflow simplificado**. Ninguém faz push direto em `main` ou `develop`: tudo entra por pull request.

## Branches

| Branch                        | Para quê                                                                         |
| ----------------------------- | -------------------------------------------------------------------------------- |
| `main`                        | Versões estáveis. Só recebe merge de `develop` (ou de `hotfix/*`)                |
| `develop`                     | Branch padrão. Integra o trabalho em andamento                                   |
| `feature/<nome>`              | Uma funcionalidade nova. Sai de `develop` e volta para `develop`                 |
| `fix/<nome>`                  | Correção de bug. Sai de `develop` e volta para `develop`                         |
| `hotfix/<nome>`               | Correção urgente em produção. Sai de `main` e volta para `main` e para `develop` |
| `docs/<nome>`, `chore/<nome>` | Documentação e manutenção, como `feature/*`                                      |

Nomes em minúsculas com hífens: `feature/assistente-de-criacao`, `fix/calculo-de-pv`.

## Fluxo do dia a dia

```bash
git switch develop
git pull
git switch -c feature/minha-funcionalidade
# ... commits ...
git push -u origin feature/minha-funcionalidade
```

Abra o pull request para `develop` e faça **squash merge**. A branch é apagada automaticamente depois do merge.

## Release

1. Abra um pull request de `develop` para `main` com o título `release: vX.Y.Z`.
2. Faça **merge commit** (não squash), para o histórico das duas branches continuar ligado.
3. Crie a tag `vX.Y.Z` em `main` e a release no GitHub.

## Hotfix

1. Crie `hotfix/<nome>` a partir de `main`.
2. Pull request para `main` (squash), depois um pull request de `main` para `develop` (merge commit) para levar a correção de volta.

## Mensagens de commit

Padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/), em português:

```
feat: assistente de criação de personagem
fix: corrige arredondamento do bônus de atributo
docs: descreve o formato do ruleset
refactor: separa o avaliador de fórmulas
test: cobre os limites de empilhamento
chore: atualiza dependências
```

No squash merge, o título do pull request vira a mensagem do commit, então ele segue o mesmo padrão.

## Regras do repositório

- `main` e `develop` são protegidas: exigem pull request, não aceitam push forçado e não podem ser apagadas.
- Merges permitidos: **squash** (features e correções) e **merge commit** (releases). Rebase merge está desativado.
- Nada de lore, fichas ou material do mestre no repositório. Veja o `.gitignore`.
