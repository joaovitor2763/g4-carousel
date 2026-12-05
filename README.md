# G4 Carrossel

Gera carrosséis em dois estilos e sai em PNG (4:5, 3:4 e 1:1) e PDF (LinkedIn):

| Estilo  | Visual                                                                                  |
| ------- | --------------------------------------------------------------------------------------- |
| `post`  | Post de rede social: cabeçalho de perfil (foto, nome, selo, @), texto e imagem opcional |
| `notes` | Nota de celular: botões, data, título com destaque, seções numeradas  |

O mesmo núcleo atende quatro entradas:

| Entrada   | Para quem                                 | Como                                  |
| --------- | ----------------------------------------- | ------------------------------------- |
| Editor    | Pessoas                                   | `pnpm start` → http://127.0.0.1:8787  |
| CLI       | Scripts e agentes com terminal            | `carousel render spec.json`           |
| API HTTP  | Sistemas externos (n8n, outro backend)    | `pnpm serve` → `/api/*`               |
| MCP       | Agentes (Claude Code, Codex, Cursor…)     | `carousel mcp` (stdio)                |
| Skill     | Agentes com terminal (Pi, Codex, Claude Code) | `skills/g4-carousel/SKILL.md`     |

O MVP roda só local, sem autenticação. Não exponha a porta.

## Editor

- **Slide:** o slide grande no centro, as miniaturas embaixo e o painel com as abas Texto, Visual e Perfil (ou Nota) à direita.
- **Feed:** simula o carrossel no feed do Instagram (celular com deslize entre slides) e do X (grade de até 4 imagens, com o recorte real). A legenda e a conta que publica ficam nesse modo. É uma simulação: a aparência real pode variar.
- **Atalhos:** ←/→ trocam de slide, ⌘B negrito, ⌘E destaque, ⌘D duplica, ⌘↵ cria um slide, ⌘S salva na hora.
- Apagar um slide ou um carrossel mostra "Desfazer" por 5 s.

## Começar

```bash
pnpm install
pnpm start            # build do editor + API em http://127.0.0.1:8787
pnpm dev              # API + Vite com recarga (editor em http://localhost:5173)
pnpm check            # tipos, testes e build
```

Node 24 (`.node-version`) e pnpm 11 (`packageManager`). Os carrosséis ficam em `data/`, na pasta do projeto, de qualquer pasta que o comando rode (troque com `CAROUSEL_DATA`).

## O carrossel

Um carrossel é um JSON. O schema completo sai em `carousel schema`, `GET /api/schema` ou na ferramenta `carousel_schema`.

```json
{
  "title": "Salário no Brasil x EUA",
  "format": "portrait",
  "theme": "light",
  "profile": { "name": "Instagram", "handle": "instagram", "verified": true, "avatar": "avatar.png" },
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
| `caption`                     | legenda do post no feed; não entra nos slides | `""`     |
| `notes.date`                  | texto da data no topo (só `notes`)         | `""`        |
| `notes.dateOn`                | onde a data aparece: `all`, `first`, `none` | `"all"`     |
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
| `settings`       | `set`: `title`, `style`, `format`, `theme`, `accent`, `caption`, `notes`, `profile`, `header`, `pageNumber` |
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

## Usar com agentes de IA

Há dois caminhos. Os dois usam o mesmo núcleo e a mesma pasta `data/`, então o editor mostra o que o agente criou.

| Caminho | Funciona em                                                     | Como                                         |
| ------- | --------------------------------------------------------------- | -------------------------------------------- |
| MCP     | Claude Code, Claude Desktop, Codex, Cursor, Gemini CLI e outros | Servidor `carousel mcp` (stdio)              |
| Skill   | Pi, Codex, Claude Code e qualquer agente com terminal           | `skills/g4-carousel/SKILL.md` + CLI `carousel` |

Nos exemplos, troque `/caminho/g4-carousel` pela pasta do clone. Os carrosséis ficam em `/caminho/g4-carousel/data`. Para outra pasta, defina `CAROUSEL_DATA`.

### Deixar o comando `carousel` no PATH

```bash
cd /caminho/g4-carousel && pnpm install && npm link
carousel --help
```

O `npm link` põe `carousel` na pasta global do npm. Se o terminal não achar o comando, confira se `$(npm prefix -g)/bin` está no PATH.

Sem isso, use `node /caminho/g4-carousel/bin/carousel.mjs` no lugar de `carousel`.

### MCP

Claude Code:

```bash
claude mcp add --scope user g4-carousel -- node /caminho/g4-carousel/bin/carousel.mjs mcp
```

Codex (CLI e extensão):

```bash
codex mcp add g4-carousel -- node /caminho/g4-carousel/bin/carousel.mjs mcp
```

Ou em `~/.codex/config.toml`:

```toml
[mcp_servers.g4-carousel]
command = "node"
args = ["/caminho/g4-carousel/bin/carousel.mjs", "mcp"]
```

Claude Desktop (`claude_desktop_config.json`), Cursor (`~/.cursor/mcp.json`) e Gemini CLI (`~/.gemini/settings.json`) usam o mesmo bloco:

```json
{
  "mcpServers": {
    "g4-carousel": { "command": "node", "args": ["/caminho/g4-carousel/bin/carousel.mjs", "mcp"] }
  }
}
```

Ferramentas: `carousel_schema`, `carousel_list`, `carousel_get`, `carousel_inspect`, `carousel_create`, `carousel_replace`, `carousel_edit`, `carousel_delete`, `carousel_preview` (devolve o PNG do slide para o agente ver) e `carousel_render` (grava PNG, ZIP ou PDF no disco).

### Skill (Pi e agentes sem MCP)

O Pi não traz MCP de fábrica. Ele usa skills e o terminal. A skill ensina o agente a usar a CLI. Ligue a pasta da skill onde o agente procura:

```bash
mkdir -p ~/.agents/skills ~/.claude/skills
ln -s /caminho/g4-carousel/skills/g4-carousel ~/.agents/skills/g4-carousel   # Pi e Codex
ln -s /caminho/g4-carousel/skills/g4-carousel ~/.claude/skills/g4-carousel   # Claude Code
```

Reinicie o agente depois. Um agente sem skill e sem MCP usa a CLI direto: `carousel schema` devolve o manual e o schema em JSON.

### Outros sistemas (n8n, backend, Galts)

Use a API HTTP (`pnpm serve`). Ela roda só local e sem autenticação. Para os Galts, o serviço precisa de um servidor com autenticação antes de entrar como fonte MCP.

## Como funciona

```mermaid
flowchart LR
  E[Editor React + Tailwind] -->|/api| A[API Hono]
  C[CLI] --> S[service.ts]
  M[MCP stdio] --> S
  A --> S
  S --> O[ops.ts: operações]
  S --> F[store/files.ts: data/]
  S --> R[render.ts]
  R --> L[layout.ts + fit.ts]
  L --> SA[Satori → SVG]
  SA --> RV[resvg → PNG]
  RV --> P[pack.ts → PDF e ZIP]
```

- `src/core/` não depende do servidor: schema, texto, medida, layout e render.
- O editor desenha a prévia pelo mesmo render do servidor (`POST /api/preview`, SVG). A prévia e o PNG exportado são iguais.
- As cores dos slides imitam o post e a nota (`layout.ts`, `PALETTES` e `NOTE_PALETTES`).
- O editor tem visual próprio: componentes em `web/src/ui.tsx` e tokens em `web/src/index.css` (claro e escuro).
- O Node roda o TypeScript de `src/` direto, sem build nem loader. O `tsconfig` liga `erasableSyntaxOnly` para manter isso.
- PDF e ZIP saem de `src/core/pack.ts`, sem biblioteca. A fonte Inter fica em `fonts/` (licença OFL).
- A API só aceita pedidos com `Host` local (`localhost`, `127.0.0.1`) e corpo `application/json`. Para outro nome de host, use `ALLOWED_HOSTS`.

## Limites conhecidos

- Os ícones da nota são do Lucide, não os do sistema do celular.
- Emoji não aparece: a fonte Inter não tem emoji, e o render não carrega uma fonte de emoji.
- O editor salva 700 ms depois da última mudança, com o carrossel inteiro. Se um agente edita o mesmo carrossel com o editor aberto, a última gravação vence.
- Sem autenticação e só local. Publicar pede chave de API ou Cloudflare Access, e outro armazenamento (D1 e R2).
