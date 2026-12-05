import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CarouselError, parseCarousel, type Carousel } from "../core/schema.ts";

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const MIME: Record<string, string> = Object.fromEntries(Object.entries(EXT).map(([mime, ext]) => [ext, mime]));
const RESOLVED_LIMIT = 64 * 1024 * 1024;
const ASSET = /^asset:([a-f0-9]{64}\.(png|jpg|webp|gif))$/;
const ID = /^[a-z0-9-]{6,40}$/;

export type Summary = { id: string; title: string; slides: number; style: Carousel["style"]; format: Carousel["format"]; theme: Carousel["theme"]; updatedAt?: string };

export function dataDir() {
  return path.resolve(process.env.CAROUSEL_DATA ?? fileURLToPath(new URL("../../data", import.meta.url)));
}

export function createStore(root = dataDir()) {
  const carousels = path.join(root, "carousels");
  const assets = path.join(root, "assets");
  const resolved = new Map<string, string>();
  let resolvedBytes = 0;
  const file = (id: string) => {
    if (!ID.test(id)) throw new CarouselError(`Id inválido: ${id}`);
    return path.join(carousels, `${id}.json`);
  };
  const write = async (target: string, data: string | Uint8Array) => {
    await mkdir(path.dirname(target), { recursive: true });
    const temp = `${target}.${process.pid}.${randomUUID()}.tmp`;
    await writeFile(temp, data);
    await rename(temp, target);
  };

  async function get(id: string): Promise<Carousel> {
    const raw = await readFile(file(id), "utf8").catch(() => {
      throw new CarouselError(`O carrossel ${id} não existe.`, [], 404);
    });
    return parseCarousel(JSON.parse(raw));
  }

  async function save(carousel: Carousel): Promise<Carousel> {
    const id = carousel.id ?? randomUUID().slice(0, 8);
    const now = new Date().toISOString();
    const stored = parseCarousel({ ...carousel, id, createdAt: carousel.createdAt ?? now, updatedAt: now });
    await write(file(id), JSON.stringify(stored, null, 2));
    return stored;
  }

  const locks = new Map<string, Promise<unknown>>();
  function update(id: string, change: (current: Carousel) => Carousel | Promise<Carousel>): Promise<Carousel> {
    const run = (locks.get(id) ?? Promise.resolve()).catch(() => undefined).then(async () => save(await change(await get(id))));
    locks.set(id, run);
    void run.finally(() => {
      if (locks.get(id) === run) locks.delete(id);
    }).catch(() => undefined);
    return run;
  }

  return {
    root,
    get,
    save,
    update,
    async create(input: unknown) {
      const carousel = parseCarousel(input);
      return save({ ...carousel, id: undefined, createdAt: undefined });
    },
    replace(id: string, input: unknown) {
      const next = parseCarousel(input);
      return update(id, (current) => ({ ...next, id, createdAt: current.createdAt }));
    },
    async remove(id: string) {
      await rm(file(id), { force: true });
    },
    async list(): Promise<Summary[]> {
      const names = await readdir(carousels).catch(() => [] as string[]);
      const items: (Summary | undefined)[] = await Promise.all(
        names
          .filter((name) => name.endsWith(".json"))
          .map(async (name) => {
            try {
              const c = await get(name.slice(0, -5));
              return { id: c.id!, title: c.title, slides: c.slides.length, style: c.style, format: c.format, theme: c.theme, updatedAt: c.updatedAt } satisfies Summary;
            } catch {
              return undefined;
            }
          }),
      );
      return items.filter((item): item is Summary => !!item).sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
    },
    async putAsset(bytes: Uint8Array, mime: string) {
      const ext = EXT[mime];
      if (!ext) throw new CarouselError("Imagem precisa ser PNG, JPEG, WebP ou GIF.");
      if (bytes.byteLength > 8 * 1024 * 1024) throw new CarouselError("Imagem acima de 8 MB.");
      const name = `${createHash("sha256").update(bytes).digest("hex")}.${ext}`;
      await write(path.join(assets, name), bytes);
      return `asset:${name}`;
    },
    async readAsset(name: string) {
      const match = ASSET.exec(`asset:${name}`);
      if (!match) return undefined;
      const bytes = await readFile(path.join(assets, match[1]!)).catch(() => undefined);
      return bytes ? { bytes, mime: MIME[match[2]!]! } : undefined;
    },
    async resolveAsset(src: string) {
      const match = ASSET.exec(src);
      if (!match) return undefined;
      const cached = resolved.get(src);
      if (cached) {
        resolved.delete(src);
        resolved.set(src, cached);
        return cached;
      }
      const bytes = await readFile(path.join(assets, match[1]!)).catch(() => {
        throw new CarouselError(`Imagem ${src} não existe neste servidor.`);
      });
      const uri = `data:${MIME[match[2]!]};base64,${bytes.toString("base64")}`;
      resolved.set(src, uri);
      resolvedBytes += uri.length;
      for (const [key, value] of resolved) {
        if (resolvedBytes <= RESOLVED_LIMIT) break;
        resolved.delete(key);
        resolvedBytes -= value.length;
      }
      return uri;
    },
  };
}

export type Store = ReturnType<typeof createStore>;
