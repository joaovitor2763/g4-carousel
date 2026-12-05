import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EXAMPLE } from "../src/core/schema.ts";
import { createApp } from "../src/server/app.ts";
import { createService } from "../src/service.ts";
import { createStore } from "../src/store/files.ts";

function zipNames(bytes: Uint8Array) {
  const view = Buffer.from(bytes);
  const end = view.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let at = view.readUInt32LE(end + 16);
  const names: string[] = [];
  for (let i = 0; i < view.readUInt16LE(end + 10); i++) {
    expect(view.readUInt32LE(at)).toBe(0x02014b50);
    const nameLength = view.readUInt16LE(at + 28);
    expect(view.readUInt32LE(view.readUInt32LE(at + 42))).toBe(0x04034b50);
    names.push(view.toString("utf8", at + 46, at + 46 + nameLength));
    at += 46 + nameLength + view.readUInt16LE(at + 30) + view.readUInt16LE(at + 32);
  }
  return names;
}

const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

let dir: string;
let app: ReturnType<typeof createApp>;
const json = (method: string, body: unknown) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "carousel-"));
  app = createApp(createService(createStore(dir)));
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe("HTTP API", () => {
  it("creates, edits, exports and deletes a carousel", async () => {
    const created = await app.request("/api/carousels", json("POST", EXAMPLE));
    expect(created.status).toBe(201);
    const { carousel } = (await created.json()) as { carousel: { id: string } };

    const edited = await app.request(`/api/carousels/${carousel.id}`, json("PATCH", { ops: [{ op: "settings", set: { theme: "dark" } }, { op: "addSlide", slide: { text: "fim" } }] }));
    const body = (await edited.json()) as { carousel: { theme: string; slides: unknown[] } };
    expect(body.carousel.theme).toBe("dark");
    expect(body.carousel.slides).toHaveLength(3);

    const zip = await app.request(`/api/carousels/${carousel.id}/render?kind=zip&format=square`);
    expect(zip.headers.get("content-type")).toBe("application/zip");
    expect(zipNames(new Uint8Array(await zip.arrayBuffer()))).toEqual(["01-1080x1080.png", "02-1080x1080.png", "03-1080x1080.png"]);

    const pdf = await app.request(`/api/carousels/${carousel.id}/render?kind=pdf`);
    expect(pdf.headers.get("content-type")).toBe("application/pdf");

    expect((await app.request(`/api/carousels/${carousel.id}`, { method: "DELETE" })).status).toBe(204);
    expect((await app.request(`/api/carousels/${carousel.id}`)).status).toBe(404);
  });

  it("renders a spec without saving it", async () => {
    const response = await app.request("/api/render?kind=png&slide=1", json("POST", EXAMPLE));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
  });

  it("stores an uploaded image and uses it in a slide", async () => {
    const upload = await app.request("/api/assets", { method: "POST", headers: { "content-type": "image/png" }, body: PNG });
    const { src } = (await upload.json()) as { src: string };
    expect(src).toMatch(/^asset:[a-f0-9]{64}\.png$/);
    const svg = await app.request("/api/preview", json("POST", { carousel: { ...EXAMPLE, slides: [{ text: "a", image: { src } }] }, slide: 1 }));
    expect(await svg.text()).toContain("data:image/png;base64");
  });

  it("answers invalid input with the issues", async () => {
    const response = await app.request("/api/carousels", json("POST", { style: "story", slides: [] }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { issues: string[] };
    expect(body.issues.map((issue) => issue.split(":")[0])).toEqual(["style", "slides"]);
  });

  it("refuses local file paths over HTTP", async () => {
    const response = await app.request("/api/render?kind=png&slide=1", json("POST", { ...EXAMPLE, slides: [{ text: "", image: { src: "/etc/passwd" } }] }));
    expect(response.status).toBe(400);
  });

  it("refuses cross-site requests", async () => {
    const plain = await app.request("/api/carousels", { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify(EXAMPLE) });
    expect(plain.status).toBe(400);
    const foreign = await app.request("/api/carousels", { headers: { host: "evil.example:8787" } });
    expect(foreign.status).toBe(403);
  });

  it("answers 404 only for a missing carousel", async () => {
    const { carousel } = (await (await app.request("/api/carousels", json("POST", EXAMPLE))).json()) as { carousel: { id: string } };
    const badSlide = await app.request(`/api/carousels/${carousel.id}`, json("PATCH", { ops: [{ op: "removeSlide", slide: "nao-existe" }] }));
    expect(badSlide.status).toBe(400);
    const missing = await app.request("/api/carousels/abcdef12", json("PATCH", { ops: [{ op: "removeSlide", slide: "s1" }] }));
    expect(missing.status).toBe(404);
    expect((await app.request("/api/preview", json("POST", null))).status).toBe(400);
  });
});
