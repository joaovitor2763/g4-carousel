---
name: g4-carousel
description: Cria, edita e exporta carrosséis de Instagram, X e LinkedIn (PNG 4:5, 3:4, 1:1 e PDF) no estilo de post com perfil ou de nota de celular. Use quando pedirem um carrossel, slides para rede social ou posts no estilo tweet ou nota.
---

# G4 Carrossel

Um carrossel é um JSON. A ferramenta `carousel` valida, mede o texto e gera as imagens. Toda saída é JSON.

Se `carousel` não está no PATH, use `node <pasta do g4-carousel>/bin/carousel.mjs` no lugar.
Se o MCP `g4-carousel` está ligado, prefira as ferramentas `carousel_*`: elas fazem o mesmo.

## Fluxo

1. `carousel schema` mostra o schema completo e um exemplo de cada estilo.
2. Comece de um exemplo: `carousel example > spec.json` (post) ou `carousel example --style notes > spec.json` (nota).
3. Escreva os slides no JSON.
4. `carousel check spec.json` mostra a fonte escolhida e `fits` por slide. Corte texto ou divida o slide quando `fits` é `false`.
5. `carousel render spec.json --out out/` gera um PNG por slide. Abra um PNG para conferir.
6. Entregue com `--kind zip` (todos os PNGs) ou `--kind pdf` (LinkedIn).

Para guardar no editor, use `carousel create spec.json`. O `id` que volta serve para `carousel edit <id> ops.json` e `carousel export <id> --kind pdf`.

## Estilos

| `style` | Uso                                                                       | Formato comum        |
| ------- | ------------------------------------------------------------------------- | -------------------- |
| `post`  | Post com foto, nome, selo e @ (`profile`, `header`); texto e imagem       | `portrait` (4:5)     |
| `notes` | Nota de celular: data (`notes.dateOn`: `all`, `first` ou `none`), título com destaque, seções e itens | `tall` (3:4)         |

`theme`: `light` ou `dark`. `accent`: cor do destaque (`#rrggbb`). `caption`: legenda do post no feed (fora dos slides).

## Texto

| Marcação        | Resultado                                   |
| --------------- | ------------------------------------------- |
| `**negrito**`   | negrito                                     |
| `==destaque==`  | fundo na cor de destaque                    |
| `# Título`      | título grande                               |
| `## 01 Seção`   | seção; o número sai na cor de destaque      |
| `### Subtítulo` | subtítulo                                   |
| `- item`        | item com marcador                           |
| linha em branco | novo parágrafo                              |

- Post: uma ideia por slide. Capa curta (até cerca de 12 palavras) com `textSize: "xl"`.
- Nota: título e seções no primeiro slide; uma seção por slide depois. Todos os slides em `auto` usam o mesmo tamanho de fonte.
- Emoji não aparece. Use texto ou `→`.

## Imagens

`slides[].image.src` aceita URL https, data URI, `asset:` ou caminho local. Opções: `fit` (`natural`, `cover`), `position` (`below`, `above`), `rounded`, `caption`.

## Editar sem reenviar tudo

`carousel edit <id> ops.json` recebe uma lista de operações: `settings`, `updateSlide`, `addSlide`, `removeSlide`, `moveSlide`, `duplicateSlide`. Em `updateSlide`, mande só os campos que mudam. O schema completo está em `carousel schema`.
