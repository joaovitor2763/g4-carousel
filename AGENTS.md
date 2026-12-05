# AGENTS.md

Regras para agentes e pessoas neste repositório. O `CLAUDE.md` só importa este arquivo. Uso do produto: [README](README.md).

## Comandos

| Quando                 | Comando                                  |
| ---------------------- | ---------------------------------------- |
| Depois de cada edição  | `pnpm typecheck`                         |
| Testes                 | `pnpm test`                              |
| Antes de commit ou PR  | `pnpm check` (tipos, testes, DS e build) |

## Estrutura

```text
src/core/      Núcleo puro de Node: schema, texto, medida (fit), layout Satori, render e operações
src/store/     Arquivos em data/ (CAROUSEL_DATA)
src/service.ts Casos de uso comuns a API, CLI e MCP
src/server/    API Hono
src/mcp/       Servidor MCP por stdio
src/cli/       CLI
web/src/       Editor React com @g4ai/ds
test/          vitest: núcleo, API e MCP
```

## Regras

- Uma regra nova de layout ou de conteúdo entra em `src/core/`, para que as quatro entradas mudem juntas.
- Um campo novo no schema tem descrição (`.describe`), porque o JSON Schema é o manual dos agentes.
- Schemas de patch (`ops.ts`) não têm valor padrão. Um padrão no patch sobrescreve o campo que o pedido não mandou.
- O editor usa só componentes e tokens do `@g4ai/ds`. `pnpm ds:audit` precisa passar. As cores do slide ficam em `PALETTES` (post) e `NOTE_PALETTES` (nota).
- A interface e as mensagens de erro ficam em português. Código, commits e nomes de teste ficam em inglês.
- Uma correção de bug traz um teste que falha sem ela.
- Confira uma mudança visual renderizando os slides (`carousel render`) e olhando os PNGs.
