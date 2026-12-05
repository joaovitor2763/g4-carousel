import { Hono, type Context } from "hono";
import { z } from "zod";
import { OperationSchema } from "../core/ops.ts";
import { FORMAT_NAMES, FORMATS, carouselJsonSchema, CarouselError, parseCarousel } from "../core/schema.ts";
import type { RenderRequest, Service } from "../service.ts";

const RenderQuery = z.object({
  kind: z.enum(["png", "zip", "pdf", "svg"]).default("zip"),
  format: z.enum(FORMAT_NAMES).optional(),
  slide: z.coerce.number().int().min(1).optional(),
});

function renderRequest(c: Context): RenderRequest {
  const parsed = RenderQuery.safeParse(c.req.query());
  if (!parsed.success) throw new CarouselError("Parâmetros inválidos", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  return parsed.data;
}

async function body(c: Context): Promise<Record<string, unknown>> {
  if (c.req.header("content-type")?.split(";")[0]?.trim() !== "application/json") throw new CarouselError("Envie o corpo com content-type: application/json.");
  const value: unknown = await c.req.json().catch(() => {
    throw new CarouselError("O corpo precisa ser JSON.");
  });
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new CarouselError("O corpo precisa ser um objeto JSON.");
  return value as Record<string, unknown>;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function hostName(host: string) {
  return host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : host.split(":")[0]!;
}

export function createApp(service: Service, options: { allowedHosts?: string[] } = {}) {
  const app = new Hono();
  const allowed = new Set([...LOCAL_HOSTS, ...(options.allowedHosts ?? [])]);

  app.use("/api/*", async (c, next) => {
    const host = c.req.header("host");
    if (host && !allowed.has(hostName(host))) return c.json({ error: "Host não permitido." }, 403);
    await next();
  });

  app.onError((error, c) => {
    if (error instanceof CarouselError) {
      return c.json({ error: error.message, issues: error.issues }, error.status);
    }
    console.error(error);
    return c.json({ error: "Erro interno ao processar o carrossel." }, 500);
  });

  app.get("/api/health", (c) => c.json({ ok: true }));

  app.get("/api/schema", (c) =>
    c.json({
      carousel: carouselJsonSchema(),
      operation: z.toJSONSchema(OperationSchema, { io: "input" }),
      text: "Marcação: **negrito**, ==destaque==, # título, ## 01 seção, ### subtítulo, - item; linha em branco separa parágrafos.",
      formats: Object.fromEntries(Object.entries(FORMATS).map(([name, size]) => [name, `${size.width}x${size.height}`])),
    }),
  );

  app.get("/api/carousels", async (c) => c.json({ carousels: await service.list() }));

  app.post("/api/carousels", async (c) => {
    const carousel = await service.create(await body(c));
    return c.json({ carousel, warnings: await service.warnings(carousel) }, 201);
  });

  app.get("/api/carousels/:id", async (c) => c.json({ carousel: await service.get(c.req.param("id")) }));

  app.get("/api/carousels/:id/inspect", async (c) => c.json(await service.inspect(await service.get(c.req.param("id")))));

  app.put("/api/carousels/:id", async (c) => {
    const carousel = await service.replace(c.req.param("id"), await body(c));
    return c.json({ carousel, warnings: await service.warnings(carousel) });
  });

  app.patch("/api/carousels/:id", async (c) => {
    const { ops } = await body(c);
    const carousel = await service.edit(c.req.param("id"), Array.isArray(ops) ? ops : []);
    return c.json({ carousel, warnings: await service.warnings(carousel) });
  });

  app.delete("/api/carousels/:id", async (c) => {
    await service.remove(c.req.param("id"));
    return c.body(null, 204);
  });

  const send = (c: Context, result: Awaited<ReturnType<Service["render"]>>) =>
    c.body(result.bytes as Uint8Array<ArrayBuffer>, 200, {
      "content-type": result.mime,
      "content-disposition": `attachment; filename="${result.filename}"`,
      "x-carousel-warnings": encodeURIComponent(JSON.stringify(result.warnings)),
    });

  app.get("/api/carousels/:id/render", async (c) => send(c, await service.render(await service.get(c.req.param("id")), renderRequest(c))));

  app.post("/api/render", async (c) => send(c, await service.render(await body(c), renderRequest(c))));

  app.post("/api/preview", async (c) => {
    const input = await body(c);
    const carousel = parseCarousel(input.carousel);
    const result = await service.render(carousel, { kind: "svg", slide: typeof input.slide === "number" ? input.slide : 1 });
    return c.body(new TextDecoder().decode(result.bytes), 200, { "content-type": "image/svg+xml" });
  });

  app.post("/api/lint", async (c) => c.json(await service.inspect(parseCarousel(await body(c)))));

  app.post("/api/assets", async (c) => {
    const mime = c.req.header("content-type")?.split(";")[0] ?? "";
    const src = await service.store.putAsset(new Uint8Array(await c.req.arrayBuffer()), mime);
    return c.json({ src }, 201);
  });

  app.get("/api/assets/:name", async (c) => {
    const asset = await service.store.readAsset(c.req.param("name"));
    if (!asset) return c.json({ error: "Imagem não encontrada." }, 404);
    return c.body(new Uint8Array(asset.bytes) as Uint8Array<ArrayBuffer>, 200, { "content-type": asset.mime, "cache-control": "public, max-age=31536000, immutable" });
  });

  return app;
}
