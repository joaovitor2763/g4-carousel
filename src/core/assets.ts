import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { imageSize } from "image-size";
import type opentype from "opentype.js";
import type { Font } from "satori";
import type { Measure } from "./fit.ts";
import type { Assets } from "./layout.ts";
import { CarouselError, type Carousel } from "./schema.ts";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml" };

let fonts: Promise<Font[]> | undefined;
let measurer: Promise<Measure> | undefined;

export function loadFonts() {
  fonts ??= (async () => {
    const dir = fileURLToPath(new URL("../../fonts", import.meta.url));
    const weights = [
      [400, "Inter-Regular.woff"],
      [500, "Inter-Medium.woff"],
      [600, "Inter-SemiBold.woff"],
      [700, "Inter-Bold.woff"],
    ] as const;
    return Promise.all(
      weights.map(async ([weight, file]) => ({ name: "Inter", weight, style: "normal" as const, data: await readFile(path.join(dir, file)) })),
    );
  })();
  return fonts;
}

export function loadMeasure() {
  measurer ??= Promise.all([loadFonts(), import("opentype.js")]).then(([list, { default: opentype }]) => {
    const parse = (weight: number) => {
      const data = list.find((font) => font.weight === weight)!.data as Buffer;
      return opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
    };
    const regular = parse(400);
    const bold = parse(700);
    const cache = new Map<string, number>();
    return (text: string, fontSize: number, isBold: boolean) => {
      const key = `${isBold ? 1 : 0}${text}`;
      let unit = cache.get(key);
      if (unit === undefined) {
        const font = isBold ? bold : regular;
        let total = 0;
        let previous: opentype.Glyph | undefined;
        for (const char of text) {
          const glyph = font.charToGlyph(char);
          total += glyph.advanceWidth ?? 0;
          if (previous) total += font.getKerningValue(previous, glyph);
          previous = glyph;
        }
        unit = total / font.unitsPerEm;
        cache.set(key, unit);
      }
      return unit * fontSize - 0.2 * text.length;
    };
  });
  return measurer;
}

export type ResolveOptions = { baseDir?: string; allowFiles?: boolean; resolveAsset?: (src: string) => Promise<string | undefined> };

export function imageMime(bytes: Uint8Array, file: string) {
  return sniff(bytes, MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream");
}

function sniff(bytes: Uint8Array, fallback: string) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57) return "image/webp";
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return "image/gif";
  return fallback;
}

function toDataUri(bytes: Uint8Array, mime: string) {
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new CarouselError(`Imagem acima de ${MAX_IMAGE_BYTES / 1024 / 1024} MB`);
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

export async function resolveImage(src: string, options: ResolveOptions = {}): Promise<string> {
  if (src.startsWith("data:image/")) return src;
  const asset = await options.resolveAsset?.(src);
  if (asset) return asset;
  if (/^https?:\/\//i.test(src)) {
    const response = await fetch(src, { signal: AbortSignal.timeout(15_000) }).catch(() => {
      throw new CarouselError(`Não consegui baixar a imagem: ${src}`);
    });
    if (!response.ok) throw new CarouselError(`Não consegui baixar a imagem (${response.status}): ${src}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const type = response.headers.get("content-type")?.split(";")[0] ?? "";
    return toDataUri(bytes, type.startsWith("image/") ? type : sniff(bytes, "image/png"));
  }
  if (!options.allowFiles) throw new CarouselError(`Imagem não aceita aqui: use URL https ou data URI (${src.slice(0, 60)})`);
  const file = path.resolve(options.baseDir ?? process.cwd(), src);
  const bytes = new Uint8Array(await readFile(file).catch(() => {
    throw new CarouselError(`Arquivo de imagem não encontrado: ${file}`);
  }));
  return toDataUri(bytes, sniff(bytes, MIME[path.extname(file).toLowerCase()] ?? "image/png"));
}

const ratios = new Map<string, number | undefined>();

function cachedRatio(src: string, dataUri: string) {
  if (!src.startsWith("asset:")) return imageRatio(dataUri);
  if (!ratios.has(src)) ratios.set(src, imageRatio(dataUri));
  return ratios.get(src);
}

export function imageRatio(dataUri: string) {
  try {
    const size = imageSize(Buffer.from(dataUri.slice(dataUri.indexOf(",") + 1), "base64"));
    const rotated = (size.orientation ?? 1) >= 5;
    const [w, h] = rotated ? [size.height, size.width] : [size.width, size.height];
    return w && h ? w / h : undefined;
  } catch {
    return undefined;
  }
}

export async function resolveAssets(carousel: Carousel, options: ResolveOptions = {}): Promise<Assets> {
  const images = new Map<string, string>();
  const sources = new Set(carousel.slides.flatMap((slide) => (slide.image ? [slide.image.src] : [])));
  await Promise.all([...sources].map(async (src) => images.set(src, await resolveImage(src, options))));
  const avatar = carousel.profile.avatar && carousel.header.avatar ? await resolveImage(carousel.profile.avatar, options) : undefined;
  const ratios = new Map<string, number>();
  for (const [src, data] of images) {
    const ratio = cachedRatio(src, data);
    if (ratio) ratios.set(src, ratio);
  }
  return { avatar, images, measure: await loadMeasure(), ratio: (src: string) => ratios.get(src) };
}
