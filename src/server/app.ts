import { Hono, type Context } from "hono";
import { z } from "zod";
import { OperationSchema } from "../core/ops.ts";
import { FORMAT_NAMES, carouselJsonSchema, CarouselError, parseCarousel } from "../core/schema.ts";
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

async function body(c: Context) {
  try {
    return await c.req.json();
  } catch {
    throw new CarouselError("O corpo precisa ser JSON.");
  }
}

export function createApp(service: Service) {
  const app = new Hono();

  app.onError((error, c) => {
    if (error instanceof CarouselError) {
      const status = /não existe/.test(error.message) ? 404 : 400;
      return c.json({ error: error.message, issues: error.issues }, status);
    }
    console.error(error);
    return c.json({ error: "Erro interno ao processar o carrossel." }, 500);
  });

  app.get("/api/health", (c) => c.json({ ok: true }));

  app.get("/api/schema", (c) =>
    c.json({
      carousel: carouselJsonSchema(),
      operation: z.toJSONSchema(OperationSchema, { io: "input" }),
      text: "Texto do slide: **negrito**; linha em branco separa parágrafos; quebra simples mantém a linha.",
      formats: { portrait: "1080x1350", square: "1080x1080" },
    }),
  );

  app.get("/api/carousels", async (c) => c.json({ carousels: await service.list() }));

  app.post("/api/carousels", async (c) => {
    const carousel = await service.create(await body(c));
    return c.json(await service.inspect(carousel).then((report) => ({ carousel, warnings: report.warnings })), 201);
  });

  app.get("/api/carousels/:id", async (c) => c.json({ carousel: await service.get(c.req.param("id")) }));

  app.get("/api/carousels/:id/inspect", async (c) => c.json(await service.inspect(await service.get(c.req.param("id")))));

  app.put("/api/carousels/:id", async (c) => {
    const carousel = await service.replace(c.req.param("id"), await body(c));
    return c.json({ carousel, warnings: (await service.inspect(carousel)).warnings });
  });

  app.patch("/api/carousels/:id", async (c) => {
    const input = (await body(c)) as { ops?: unknown[] };
    const carousel = await service.edit(c.req.param("id"), input.ops ?? []);
    return c.json({ carousel, warnings: (await service.inspect(carousel)).warnings });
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
    const input = (await body(c)) as { carousel: unknown; slide: number };
    const carousel = parseCarousel(input.carousel);
    const result = await service.render(carousel, { kind: "svg", slide: input.slide });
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
