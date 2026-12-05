import { existsSync } from "node:fs";
import path from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { EXAMPLE } from "../core/schema.ts";
import { createService } from "../service.ts";
import { createStore } from "../store/files.ts";
import { createApp } from "./app.ts";

const port = Number(process.env.PORT ?? 8787);
const store = createStore();
const app = createApp(createService(store), { allowedHosts: process.env.ALLOWED_HOSTS?.split(",").map((host) => host.trim()).filter(Boolean) });
const web = path.resolve(import.meta.dirname, "../../web/dist");

if (existsSync(web)) {
  const root = path.relative(process.cwd(), web);
  app.use("/*", serveStatic({ root }));
  app.get("*", serveStatic({ root, path: "index.html" }));
}

serve({ fetch: app.fetch, port, hostname: process.env.HOST ?? "127.0.0.1" }, (info) => {
  console.log(`g4-carousel: http://${info.address}:${info.port} (dados em ${store.root})`);
  void import("../core/render.ts").then(({ renderCarousel }) => renderCarousel(EXAMPLE, { only: [0], lint: false })).catch(() => undefined);
});
