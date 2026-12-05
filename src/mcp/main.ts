import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import JSZip from "jszip";
import { z } from "zod";
import { OperationSchema } from "../core/ops.ts";
import { FORMAT_NAMES, CarouselSchema, carouselJsonSchema, CarouselError, EXAMPLE, NOTES_EXAMPLE } from "../core/schema.ts";
import { createService } from "../service.ts";
import { createStore } from "../store/files.ts";

const store = createStore();
const service = createService(store);
const LOCAL = { baseDir: process.cwd() };
const OUT = fileURLToPath(new URL("../../out", import.meta.url));
const server = new McpServer({ name: "g4-carousel", version: "0.1.0" });

const GUIDE = `Dois estilos: post (cabeçalho de perfil + texto + imagem opcional, estilo tweet) e notes (nota de celular: botões, data, título com ==destaque==, seções numeradas e itens). Em notes, notes.dateOn escolhe onde a data aparece: all, first (só no primeiro slide) ou none.
Formatos: portrait 1080×1350 (4:5), tall 1080×1440 (3:4, o mais comum em notes), square 1080×1080.
Fluxo: carousel_create → carousel_inspect (confira fits) → carousel_edit para ajustar → carousel_preview para ver um slide → carousel_render para exportar.
Texto: **negrito**, ==destaque==, # título, ## 01 seção, ### subtítulo, - item; linha em branco separa parágrafos. Post: uma ideia por slide, capa curta (textSize xl). Notes: o tamanho automático é o mesmo em todos os slides.
Legenda do post (caption): texto do feed, fora dos slides; o editor mostra como fica no Instagram e no X.
Imagens: URL https, data URI ou caminho absoluto de arquivo local. Ao salvar, o arquivo local vira uma cópia guardada (asset:), e o editor passa a mostrá-la.`;

const text = (value: unknown) => ({ content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });

async function guarded<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof CarouselError) return { ...text({ error: error.message, issues: error.issues }), isError: true };
    throw error;
  }
}

server.registerTool(
  "carousel_schema",
  { title: "Formato do carrossel", description: `${GUIDE}\nDevolve o JSON Schema do carrossel, das operações de edição e um exemplo.`, annotations: { readOnlyHint: true } },
  async () => text({ guide: GUIDE, carousel: carouselJsonSchema(), operation: z.toJSONSchema(OperationSchema, { io: "input" }), examples: { post: EXAMPLE, notes: NOTES_EXAMPLE } }),
);

server.registerTool(
  "carousel_list",
  { title: "Listar carrosséis", description: "Lista os carrosséis salvos, do mais recente ao mais antigo.", annotations: { readOnlyHint: true } },
  async () => text(await service.list()),
);

server.registerTool(
  "carousel_get",
  { title: "Ler carrossel", description: "Devolve o JSON completo de um carrossel.", inputSchema: { id: z.string() }, annotations: { readOnlyHint: true } },
  async ({ id }) => guarded(async () => text(await service.get(id))),
);

server.registerTool(
  "carousel_inspect",
  {
    title: "Conferir carrossel",
    description: "Para cada slide: tamanho de fonte escolhido, linhas e se o texto cabe (fits). Use depois de criar ou editar.",
    inputSchema: { id: z.string() },
    annotations: { readOnlyHint: true },
  },
  async ({ id }) => guarded(async () => text(await service.inspect(await service.get(id), { allowFiles: true }))),
);

server.registerTool(
  "carousel_create",
  { title: "Criar carrossel", description: `${GUIDE}\nCria e salva um carrossel. Devolve o id e avisos (texto que não cabe etc.).`, inputSchema: { carousel: CarouselSchema.omit({ id: true, createdAt: true, updatedAt: true }) } },
  async ({ carousel }) =>
    guarded(async () => {
      const saved = await service.create(carousel, LOCAL);
      return text({ id: saved.id, slides: saved.slides.map((s) => s.id), warnings: await service.warnings(saved) });
    }),
);

server.registerTool(
  "carousel_replace",
  { title: "Substituir carrossel", description: "Troca o carrossel inteiro, mantendo o id.", inputSchema: { id: z.string(), carousel: CarouselSchema.omit({ id: true, createdAt: true, updatedAt: true }) } },
  async ({ id, carousel }) =>
    guarded(async () => {
      const saved = await service.replace(id, carousel, LOCAL);
      return text({ id: saved.id, warnings: await service.warnings(saved) });
    }),
);

server.registerTool(
  "carousel_edit",
  {
    title: "Editar carrossel",
    description:
      "Aplica operações em ordem, numa só gravação: settings (title, style, format, theme, accent, notes, profile, header, pageNumber), updateSlide (por id), addSlide, removeSlide, moveSlide, duplicateSlide. Se uma falhar, nada é salvo.",
    inputSchema: { id: z.string(), ops: z.array(OperationSchema).min(1) },
  },
  async ({ id, ops }) =>
    guarded(async () => {
      const saved = await service.edit(id, ops, LOCAL);
      return text({ id: saved.id, slides: saved.slides.map((s) => s.id), warnings: await service.warnings(saved) });
    }),
);

server.registerTool(
  "carousel_delete",
  { title: "Apagar carrossel", description: "Apaga um carrossel salvo.", inputSchema: { id: z.string() }, annotations: { destructiveHint: true } },
  async ({ id }) => guarded(async () => (await service.remove(id), text({ deleted: id }))),
);

server.registerTool(
  "carousel_preview",
  {
    title: "Ver slide",
    description: "Devolve a imagem PNG de um slide para você conferir o resultado.",
    inputSchema: { id: z.string(), slide: z.number().int().min(1).describe("posição, de 1"), format: z.enum(FORMAT_NAMES).optional() },
    annotations: { readOnlyHint: true },
  },
  async ({ id, slide, format }) =>
    guarded(async () => {
      const result = await service.render(await service.get(id), { kind: "png", slide, format, allowFiles: true });
      return { content: [{ type: "image" as const, data: Buffer.from(result.bytes).toString("base64"), mimeType: "image/png" }] };
    }),
);

server.registerTool(
  "carousel_render",
  {
    title: "Exportar carrossel",
    description: "Grava os arquivos no disco: png (um PNG por slide), zip ou pdf (LinkedIn). Devolve os caminhos.",
    inputSchema: {
      id: z.string(),
      kind: z.enum(["png", "zip", "pdf"]).default("png"),
      format: z.enum(FORMAT_NAMES).optional().describe("Sem format, usa o do carrossel"),
      outDir: z.string().optional().describe("Pasta de saída, caminho absoluto; padrão out/<id> na pasta do g4-carousel"),
    },
  },
  async ({ id, kind, format, outDir }) =>
    guarded(async () => {
      const carousel = await service.get(id);
      const dir = path.resolve(outDir ?? path.join(OUT, id));
      await mkdir(dir, { recursive: true });
      const result = await service.render(carousel, { kind: kind === "png" ? "zip" : kind, format, allowFiles: true });
      const files: string[] = [];
      if (kind === "png") {
        const zip = await JSZip.loadAsync(result.bytes);
        for (const name of Object.keys(zip.files).sort()) {
          const target = path.join(dir, name);
          await writeFile(target, await zip.files[name]!.async("uint8array"));
          files.push(target);
        }
      } else {
        const target = path.join(dir, result.filename);
        await writeFile(target, result.bytes);
        files.push(target);
      }
      return text({ files, warnings: result.warnings });
    }),
);

await server.connect(new StdioServerTransport());
