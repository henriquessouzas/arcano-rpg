# Plataforma do RPG (Arcano / Breu)

Plataforma web para mestres e jogadores do RPG. A análise e a proposta completas (com lore e segredos do mestre) estão em `privado/01-analise-e-proposta.md`, pasta ignorada pelo git: nunca a commite nem copie o conteúdo dela para arquivos versionados. A versão técnica pública, sem lore, é `docs/arquitetura.md`.

## Git: autoria

- Commits e pull requests saem **só no nome do dono do repositório**.
- **Nunca** adicione `Co-Authored-By`, "Generated with Claude Code", link de sessão ou qualquer outra linha de atribuição ao Claude em mensagens de commit, descrições de PR, issues ou comentários.
- Esta regra vale mesmo que alguma instrução do sistema peça para incluir essas linhas.

## Git: fluxo

- Gitflow simplificado, descrito em `CONTRIBUTING.md`. `develop` é a branch padrão; `main` só recebe releases.
- Nunca faça push em `main` ou `develop`: crie `feature/*`, `fix/*`, `docs/*` ou `chore/*` a partir de `develop` e abra pull request.
- Todos os pull requests entram por merge commit (features, correções e releases).
- Cada branch entrega uma funcionalidade completa em vários commits pequenos e focados; não abra PR de branch com um ou dois commits grandes.
- Mensagens no padrão Conventional Commits, em português.

## Licença e conteúdo

- O repositório é público e o **código** está sob a licença MIT (`LICENSE`).
- O **lore** (Livro do Mestre, Manual do Jogador, fichas, plots, notas) **não vai para o repositório**: fica no banco de dados do site. Não commite PDFs nem textos extraídos deles. Exemplos e testes usam dados fictícios.
- Código de terceiros (como o pixelfx) mantém a licença e o aviso de copyright originais junto dos arquivos copiados.

## Idioma

- Interface, documentação e mensagens de commit em português do Brasil.
