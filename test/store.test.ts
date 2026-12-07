import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EXAMPLE } from "../src/core/schema.ts";
import { createService } from "../src/service.ts";
import { createStore } from "../src/store/files.ts";

const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "carousel-store-"));
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe("store", () => {
  it("survives concurrent edits of the same carousel", async () => {
    const service = createService(createStore(dir));
    const { id } = await service.create(EXAMPLE);
    await Promise.all(Array.from({ length: 15 }, (_, n) => service.edit(id!, [{ op: "addSlide", slide: { text: `extra ${n}` } }])));
    const saved = await service.get(id!);
    expect(saved.slides).toHaveLength(17);
    expect(() => JSON.parse(JSON.stringify(saved))).not.toThrow();
  });

  it("stores a local image path as an asset so every entry point can show it", async () => {
    const service = createService(createStore(dir));
    const specDir = await mkdtemp(path.join(tmpdir(), "carousel-spec-"));
    await writeFile(path.join(specDir, "photo.png"), PNG);
    const saved = await service.create({ ...EXAMPLE, slides: [{ text: "a", image: { src: "photo.png" } }] }, { baseDir: specDir });
    expect(saved.slides[0]!.image!.src).toMatch(/^asset:[a-f0-9]{64}\.png$/);
    expect((await service.warnings(saved)).filter((w) => /imagem/i.test(w.message))).toEqual([]);
    await rm(specDir, { recursive: true, force: true });
  });

  it("checks a local image path relative to the spec folder", async () => {
    const specDir = await mkdtemp(path.join(tmpdir(), "carousel-spec-"));
    await writeFile(path.join(specDir, "photo.png"), PNG);
    await writeFile(path.join(specDir, "spec.json"), JSON.stringify({ ...EXAMPLE, slides: [{ text: "a", image: { src: "photo.png" } }] }));
    const cli = fileURLToPath(new URL("../bin/carousel.mjs", import.meta.url));
    const { stdout } = await promisify(execFile)(process.execPath, [cli, "check", path.join(specDir, "spec.json")], { cwd: tmpdir(), env: { ...process.env, CAROUSEL_DATA: dir } });
    expect(JSON.parse(stdout).slides[0].imageSize).toBeTruthy();
    await rm(specDir, { recursive: true, force: true });
  });

  it("reports an unreachable image as a warning after saving", async () => {
    const service = createService(createStore(dir));
    const saved = await service.create({ ...EXAMPLE, slides: [{ text: "a", image: { src: "asset:" + "0".repeat(64) + ".png" } }] });
    const warnings = await service.warnings(saved);
    expect(saved.id).toBeTruthy();
    expect(warnings[0]!.message).toContain("não existe");
    expect(JSON.parse(await readFile(path.join(dir, "carousels", `${saved.id}.json`), "utf8")).id).toBe(saved.id);
  });
});
