# G4 Carrossel

Gera carrosséis em dois estilos e sai em PNG (4:5, 3:4 e 1:1) e PDF (LinkedIn):

| Estilo  | Visual                                                                                  |
| ------- | --------------------------------------------------------------------------------------- |
| `post`  | Post de rede social: cabeçalho de perfil (foto, nome, selo, @), texto e imagem opcional |
| `notes` | Nota de celular: barra de status, botões, data, título com destaque, seções numeradas  |

O mesmo núcleo atende quatro entradas:

| Entrada   | Para quem                                 | Como                                  |
| --------- | ----------------------------------------- | ------------------------------------- |
| Editor    | Pessoas                                   | `pnpm start` → http://127.0.0.1:8787  |
| CLI       | Scripts e agentes com terminal            | `carousel render spec.json`           |
| API HTTP  | Sistemas externos (n8n, outro backend)    | `pnpm serve` → `/api/*`               |
| MCP       | Agentes (Claude Code, Galts por fonte MCP) | `carousel mcp` (stdio)                |

O MVP roda só local, sem autenticação. Não exponha a porta.

## Começar

```bash
pnpm install
pnpm start            # build do editor + API em http://127.0.0.1:8787
pnpm dev              # API + Vite com recarga (editor em http://localhost:5173)
pnpm check            # tipos, testes, auditoria do DS e build
```

Node 24 (`.node-version`) e pnpm 11 (`packageManager`). Os carrosséis ficam em `data/` (troque com `CAROUSEL_DATA`).

## O carrossel

Um carrossel é um JSON. O schema completo sai em `carousel schema`, `GET /api/schema` ou na ferramenta `carousel_schema`.

```json
{
  "title": "Salário no Brasil x EUA",
  "format": "portrait",
  "theme": "light",
  "profile": { "name": "Thiago Nigro", "handle": "ThiagoNigro", "verified": true, "avatar": "avatar.png" },
  "header": { "avatar": true, "name": true, "handle": true, "verified": true },
  "pageNumber": false,
  "slides": [
    { "text": "E se você ganhasse o mesmo salário, só que nos **EUA?**", "align": "top", "image": { "src": "nota.png", "rounded": false } },
    { "text": "**R$ 1.621** por mês no Brasil:\n\n→ 1 iPhone 18 custaria 8 salários" }
  ]
}
```

| Campo                         | Valores                                    | Padrão      |
| ----------------------------- | ------------------------------------------ | ----------- |
| `style`                       | `post`, `notes`                            | `post`      |
| `format`                      | `portrait` (1080×1350), `tall` (1080×1440), `square` (1080×1080) | `portrait` |
| `theme`                       | `light`, `dark`                            | `light`     |
| `accent`                      | `#rrggbb`: destaque, número da seção, marcador | `#FFD60A` |
| `notes.date`                  | texto da data no topo (só `notes`)         | `""`        |
| `notes.time`                  | hora da barra de status                    | `9:41`      |
| `notes.statusBar`             | barra de status                            | `true`      |
| `notes.controls`              | botões do topo e barra de ferramentas      | `true`      |
| `header.*`                    | mostra ou esconde foto, nome, @ e selo     | tudo `true` |
| `slides[].text`               | marcação abaixo                            | `""`        |
| `slides[].textSize`           | `auto`, `xl` (84), `lg` (56), `md` (44), `sm` (36) | `auto` |
| `slides[].align`              | `top`, `center`                            | `center`    |
| `slides[].showHeader`         | cabeçalho neste slide                      | `true`      |
| `slides[].image.src`          | URL https, data URI, `asset:` ou caminho local (só CLI e MCP) | —  |
| `slides[].image.fit`          | `natural` (proporção original), `cover` (preenche a largura) | `natural` |
| `slides[].image.position`     | `below`, `above`                           | `below`     |
| `slides[].image.rounded`      | cantos arredondados                        | `true`      |
| `slides[].image.caption`      | crédito abaixo da imagem                   | —           |

### Marcação do texto

| Marcação          | Resultado                                              |
| ----------------- | ------------------------------------------------------ |
| `**negrito**`     | negrito                                                |
| `==destaque==`    | fundo na cor de destaque                               |
| `# Título`        | título grande, em negrito                              |
| `## 01 Seção`     | seção; o número inicial fica na cor de destaque        |
| `### Subtítulo`   | subtítulo em negrito                                   |
| `- item`          | item com marcador                                      |
| linha em branco   | novo parágrafo                                         |

A marcação vale nos dois estilos. `carousel example --style notes` mostra um carrossel de nota.

`auto` escolhe o maior tamanho de fonte que cabe. No estilo `notes`, todos os slides em `auto` usam o mesmo tamanho: o do slide mais cheio. A medida usa as métricas reais da fonte Inter. Com texto e imagem, a imagem fica com pelo menos 42% da área quando dá, e com pelo menos 30% quando o texto é longo. Um texto que não cabe volta como aviso em toda resposta (`warnings`), sem bloquear.

## Editar por operações

Agentes editam sem reenviar o carrossel inteiro. As operações rodam em ordem, numa gravação só. Se uma falha, nada é salvo.

| `op`             | Campos                                                              |
| ---------------- | ------------------------------------------------------------------- |
| `settings`       | `set`: `title`, `style`, `format`, `theme`, `accent`, `notes`, `profile`, `header`, `pageNumber` |
| `updateSlide`    | `slide` (id), `set`: só os campos que mudam; `image: null` tira     |
| `addSlide`       | `slide`, `at` (posição de 0; sem `at`, no fim)                      |
| `removeSlide`    | `slide`                                                             |
| `moveSlide`      | `slide`, `to`                                                       |
| `duplicateSlide` | `slide`                                                             |

## CLI

```bash
carousel example > spec.json                     # post; --style notes para nota
carousel check spec.json                         # fonte e "cabe?" por slide
carousel render spec.json --out out/             # um PNG por slide
carousel render spec.json --format square --kind zip
carousel render spec.json --kind pdf
carousel create spec.json && carousel list
carousel edit <id> ops.json                      # lista de operações
carousel export <id> --kind pdf
```

Use `-` no lugar do arquivo para ler da entrada padrão. A saída é JSON. Um erro vai para a saída de erro como `{ error, issues }`, com código de saída 1.

## API HTTP

| Método e rota                         | O que faz                                                        |
| ------------------------------------- | ---------------------------------------------------------------- |
| `GET /api/schema`                     | JSON Schema do carrossel e das operações                         |
| `GET /api/carousels`                  | Lista                                                            |
| `POST /api/carousels`                 | Cria (201, com `warnings`)                                       |
| `GET /api/carousels/:id`              | Lê                                                               |
| `GET /api/carousels/:id/inspect`      | Fonte, linhas, tamanho da imagem e `fits` por slide             |
| `PUT /api/carousels/:id`              | Substitui                                                        |
| `PATCH /api/carousels/:id`            | `{ "ops": [...] }`                                               |
| `DELETE /api/carousels/:id`           | Apaga                                                            |
| `GET /api/carousels/:id/render`       | `kind=zip\|pdf\|png\|svg`, `format=portrait\|tall\|square`, `slide=N`  |
| `POST /api/render`                    | Mesmo render, para um JSON que não fica salvo                    |
| `POST /api/assets`                    | Corpo = bytes da imagem, `content-type` da imagem → `{ src }`    |

A API não aceita caminho de arquivo local em `src`. Envie a imagem para `/api/assets` e use o `asset:` que volta.

## MCP

```json
{
  "mcpServers": {
    "g4-carousel": { "command": "node", "args": ["/caminho/para/g4-carousel/bin/carousel.mjs", "mcp"], "env": { "CAROUSEL_DATA": "/caminho/para/g4-carousel/data" } }
  }
}
```

Ferramentas: `carousel_schema`, `carousel_list`, `carousel_get`, `carousel_inspect`, `carousel_create`, `carousel_replace`, `carousel_edit`, `carousel_delete`, `carousel_preview` (devolve o PNG do slide para o agente ver) e `carousel_render` (grava PNG, ZIP ou PDF no disco).

Com o mesmo `CAROUSEL_DATA`, o editor mostra o que o agente criou.

## Como funciona

```mermaid
flowchart LR
  E[Editor React + @g4ai/ds] -->|/api| A[API Hono]
  C[CLI] --> S[service.ts]
  M[MCP stdio] --> S
  A --> S
  S --> O[ops.ts: operações]
  S --> F[store/files.ts: data/]
  S --> R[render.ts]
  R --> L[layout.tsx + fit.ts]
  L --> SA[Satori → SVG]
  SA --> RV[resvg → PNG]
  RV --> P[pdf-lib → PDF / JSZip → ZIP]
```

- `src/core/` não depende do servidor: schema, texto, medida, layout e render.
- O editor desenha a prévia pelo mesmo render do servidor (`POST /api/preview`, SVG). A prévia e o PNG exportado são iguais.
- As cores dos slides imitam o post e a nota (`layout.tsx`, `PALETTES` e `NOTE_PALETTES`) e não são tokens do DS. A interface do editor usa só o DS.

## Limites conhecidos

- Os ícones da nota são do Lucide, não os do sistema do celular. A barra de status é desenhada, não uma captura.
- Emoji não aparece: a fonte Inter não tem emoji, e o render não carrega uma fonte de emoji.
- O editor salva 700 ms depois da última mudança, com o carrossel inteiro. Se um agente edita o mesmo carrossel com o editor aberto, a última gravação vence.
- Sem autenticação e só local. Publicar pede chave de API ou Cloudflare Access, e outro armazenamento (D1 e R2).
