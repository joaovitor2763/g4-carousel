import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import JSZip from "jszip";
import { z } from "zod";
import { OperationSchema } from "../core/ops.ts";
import { FORMAT_NAMES, carouselJsonSchema, CarouselError, EXAMPLE, NOTES_EXAMPLE, parseCarousel } from "../core/schema.ts";
import { createService } from "../service.ts";
import { createStore } from "../store/files.ts";

const HELP = `carousel <comando> [opções]

Arquivo (sem servidor):
  render <spec.json|->   Gera os slides. --kind png|zip|pdf|svg (padrão png), --format portrait|tall|square,
                         --slide N (só um slide), --out <pasta> (padrão ./out)
  check <spec.json|->    Valida e mostra, por slide, a fonte escolhida e se o texto cabe
  example [--style notes] Imprime um carrossel de exemplo (post ou notes)
  schema                 Imprime o JSON Schema do carrossel e das operações

Carrosséis salvos (pasta data/ ou CAROUSEL_DATA):
  list | get <id> | create <spec.json|-> | delete <id>
  edit <id> <ops.json|-> Aplica uma lista de operações (veja "schema")
  export <id>            Como render, a partir de um carrossel salvo

Servidores:
  serve                  API + editor em http://127.0.0.1:8787 (PORT, HOST)
  mcp                    Servidor MCP por stdio

Caminhos de imagem num arquivo são relativos ao próprio arquivo. A saída de dados é JSON.`;

const service = createService(createStore());

async function readJson(source: string | undefined) {
  if (!source) throw new CarouselError("Informe o arquivo JSON ou - para ler da entrada padrão.");
  const raw = source === "-" ? await new Response(process.stdin as unknown as ReadableStream).text() : await readFile(source, "utf8");
  try {
    return { value: JSON.parse(raw) as unknown, baseDir: source === "-" ? process.cwd() : path.dirname(path.resolve(source)) };
  } catch {
    throw new CarouselError(`JSON inválido em ${source}`);
  }
}

const print = (value: unknown) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);

async function writeOutput(input: unknown, values: { kind?: string; format?: string; slide?: string; out?: string }, baseDir: string) {
  const kind = z.enum(["png", "zip", "pdf", "svg"]).parse(values.kind ?? "png");
  const format = values.format ? z.enum(FORMAT_NAMES).parse(values.format) : undefined;
  const slide = values.slide ? Number(values.slide) : undefined;
  const out = path.resolve(values.out ?? "out");
  await mkdir(out, { recursive: true });
  const files: string[] = [];
  if (kind === "png" && slide === undefined) {
    const result = await service.render(input, { kind: "zip", format, allowFiles: true, baseDir });
    const zip = await JSZip.loadAsync(result.bytes);
    for (const name of Object.keys(zip.files).sort()) {
      const target = path.join(out, name);
      await writeFile(target, await zip.files[name]!.async("uint8array"));
      files.push(target);
    }
    return { files, warnings: result.warnings };
  }
  const result = await service.render(input, { kind, format, slide, allowFiles: true, baseDir });
  const target = path.join(out, result.filename);
  await writeFile(target, result.bytes);
  files.push(target);
  return { files, warnings: result.warnings };
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { style: { type: "string" }, kind: { type: "string" }, format: { type: "string" }, slide: { type: "string" }, out: { type: "string" }, help: { type: "boolean", short: "h" } },
  });
  const [command, arg1, arg2] = positionals;
  switch (command) {
    case "render": {
      const { value, baseDir } = await readJson(arg1);
      return print(await writeOutput(value, values, baseDir));
    }
    case "check": {
      const { value } = await readJson(arg1);
      return print(await service.inspect(parseCarousel(value), { allowFiles: true }));
    }
    case "example":
      return print(values.style === "notes" ? NOTES_EXAMPLE : EXAMPLE);
    case "schema":
      return print({ carousel: carouselJsonSchema(), operation: z.toJSONSchema(OperationSchema, { io: "input" }) });
    case "list":
      return print(await service.list());
    case "get":
      return print(await service.get(arg1 ?? ""));
    case "create": {
      const { value } = await readJson(arg1);
      const saved = await service.create(value);
      return print({ id: saved.id, warnings: (await service.inspect(saved, { allowFiles: true })).warnings });
    }
    case "edit": {
      const { value } = await readJson(arg2);
      const saved = await service.edit(arg1 ?? "", Array.isArray(value) ? value : ((value as { ops?: unknown[] }).ops ?? []));
      return print({ id: saved.id, warnings: (await service.inspect(saved, { allowFiles: true })).warnings });
    }
    case "delete":
      await service.remove(arg1 ?? "");
      return print({ deleted: arg1 });
    case "export":
      return print(await writeOutput(await service.get(arg1 ?? ""), values, process.cwd()));
    case "serve":
      await import("../server/main.ts");
      return;
    case "mcp":
      await import("../mcp/main.ts");
      return;
    default:
      process.stdout.write(`${HELP}\n`);
      if (command && command !== "help" && !values.help) process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  if (error instanceof CarouselError || error instanceof z.ZodError) {
    const issues = error instanceof CarouselError ? error.issues : error.issues.map((i) => i.message);
    process.stderr.write(`${JSON.stringify({ error: error.message.split("\n")[0], issues }, null, 2)}\n`);
  } else {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  }
  process.exitCode = 1;
});
