# AGENTS.md

Regras para agentes e pessoas neste repositório. O `CLAUDE.md` só importa este arquivo. Uso do produto: [README](README.md).

## Comandos

| Quando                 | Comando                                  |
| ---------------------- | ---------------------------------------- |
| Depois de cada edição  | `pnpm typecheck`                         |
| Testes                 | `pnpm test`                              |
| Antes de commit ou PR  | `pnpm check` (tipos, testes e build)     |

## Estrutura

```text
src/core/      Núcleo puro de Node: schema, texto, medida (fit), layout Satori, render e operações
src/store/     Arquivos em data/ (CAROUSEL_DATA)
src/service.ts Casos de uso comuns a API, CLI e MCP
src/server/    API Hono
src/mcp/       Servidor MCP por stdio
src/cli/       CLI
web/src/       Editor React + Tailwind (ui.tsx: componentes; index.css: tokens)
test/          vitest: núcleo, API e MCP
```

## Regras

- O Node executa `src/` sem build: só sintaxe TypeScript apagável (sem `enum`, sem propriedade no construtor, sem JSX fora de `web/`). Imports locais levam a extensão `.ts`.
- Antes de acrescentar uma dependência, confira se Node ou a plataforma já resolvem.
- Uma regra nova de layout ou de conteúdo entra em `src/core/`, para que as quatro entradas mudem juntas.
- Um campo novo no schema tem descrição (`.describe`), porque o JSON Schema é o manual dos agentes.
- Schemas de patch (`ops.ts`) não têm valor padrão. Um padrão no patch sobrescreve o campo que o pedido não mandou.
- O editor usa os componentes de `web/src/ui.tsx` e as cores de `web/src/index.css`. Componente novo entra em `ui.tsx`. As cores do slide ficam em `PALETTES` (post) e `NOTE_PALETTES` (nota).
- Toda tela funciona em 390 px e 1440 px, tema claro e escuro, sem rolagem horizontal.
- A interface e as mensagens de erro ficam em português. Código, commits e nomes de teste ficam em inglês.
- Uma correção de bug traz um teste que falha sem ela.
- Confira uma mudança visual renderizando os slides (`carousel render`) e olhando os PNGs.
- `skills/g4-carousel/SKILL.md` é o manual dos agentes sem MCP. Uma mudança na CLI, no schema ou na marcação atualiza a skill e o `GUIDE` de `src/mcp/main.ts` juntos.
