import { readFile } from "node:fs/promises";
import path from "node:path";
import { imageMime, resolveAssets } from "./core/assets.ts";
import { fitSlide, lintCarousel, type Warning } from "./core/fit.ts";
import { applyOperations } from "./core/ops.ts";
import type { OutputKind, Rendered } from "./core/render.ts";
import { CarouselError, FORMATS, parseCarousel, type Carousel, type Format } from "./core/schema.ts";
import type { Store } from "./store/files.ts";

export type RenderRequest = { kind: OutputKind; format?: Format; slide?: number; allowFiles?: boolean; baseDir?: string };
export type RenderResult = { bytes: Uint8Array; mime: string; filename: string; warnings: Rendered["warnings"] };

const MIME: Record<OutputKind, string> = { png: "image/png", zip: "application/zip", pdf: "application/pdf", svg: "image/svg+xml" };

function slug(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "carrossel";
}

export type LocalFiles = { baseDir: string };

const isLocalPath = (src: string) => !/^(data:|https?:\/\/|asset:)/i.test(src);

export function createService(store: Store) {
  async function importLocalImages(carousel: Carousel, files?: LocalFiles): Promise<Carousel> {
    if (!files) return carousel;
    const imported = new Map<string, Promise<string>>();
    const toAsset = (src: string) => {
      if (!isLocalPath(src)) return Promise.resolve(src);
      if (!imported.has(src)) {
        const file = path.resolve(files.baseDir, src);
        imported.set(
          src,
          readFile(file)
            .catch(() => {
              throw new CarouselError(`Arquivo de imagem não encontrado: ${file}`);
            })
            .then((bytes) => store.putAsset(new Uint8Array(bytes), imageMime(bytes, file))),
        );
      }
      return imported.get(src)!;
    };
    const slides = await Promise.all(carousel.slides.map(async (slide) => (slide.image ? { ...slide, image: { ...slide.image, src: await toAsset(slide.image.src) } } : slide)));
    const avatar = carousel.profile.avatar ? await toAsset(carousel.profile.avatar) : undefined;
    return { ...carousel, slides, profile: { ...carousel.profile, avatar } };
  }

  async function warnings(carousel: Carousel, options: { allowFiles?: boolean } = {}): Promise<Warning[]> {
    try {
      return (await inspect(carousel, options)).warnings;
    } catch (error) {
      if (error instanceof CarouselError) return [{ slide: 0, slideId: "", message: error.message }];
      throw error;
    }
  }

  async function render(input: Carousel | unknown, request: RenderRequest): Promise<RenderResult> {
    const single = request.kind === "png" || request.kind === "svg";
    const carousel = parseCarousel(input);
    if (single && request.slide === undefined) throw new CarouselError("Escolha o slide (slide = 1, 2, …) para PNG ou SVG. Para todos, use zip ou pdf.");
    const index = request.slide !== undefined ? request.slide - 1 : undefined;
    if (index !== undefined && !carousel.slides[index]) throw new CarouselError(`O slide ${request.slide} não existe: o carrossel tem ${carousel.slides.length}.`);
    const { renderCarousel, slideFileName, toPdf, toZip } = await import("./core/render.ts");
    const rendered = await renderCarousel(carousel, {
      format: request.format,
      png: request.kind === "png" || request.kind === "zip",
      raster: request.kind === "pdf",
      lint: request.kind !== "svg",
      only: index !== undefined ? [index] : undefined,
      allowFiles: request.allowFiles,
      baseDir: request.baseDir,
      resolveAsset: store.resolveAsset,
    });
    const base = slug(rendered.carousel.title);
    const first = rendered.slides[0]!;
    switch (request.kind) {
      case "svg":
        return { bytes: new TextEncoder().encode(first.svg), mime: MIME.svg, filename: `${base}-${slideFileName(rendered.carousel, first.index).replace(".png", ".svg")}`, warnings: rendered.warnings };
      case "png":
        return { bytes: first.png!, mime: MIME.png, filename: `${base}-${slideFileName(rendered.carousel, first.index)}`, warnings: rendered.warnings };
      case "zip":
        return { bytes: await toZip(rendered), mime: MIME.zip, filename: `${base}-${rendered.carousel.format}.zip`, warnings: rendered.warnings };
      case "pdf":
        return { bytes: await toPdf(rendered), mime: MIME.pdf, filename: `${base}-${rendered.carousel.format}.pdf`, warnings: rendered.warnings };
    }
  }

  async function inspect(carousel: Carousel, options: { allowFiles?: boolean; baseDir?: string } = {}) {
    const env = await resolveAssets(carousel, { ...options, resolveAsset: store.resolveAsset });
    const { width, height } = FORMATS[carousel.format];
    return {
      id: carousel.id,
      title: carousel.title,
      format: carousel.format,
      size: `${width}x${height}`,
      theme: carousel.theme,
      warnings: lintCarousel(carousel, env),
      slides: carousel.slides.map((slide, index) => {
        const fit = fitSlide(carousel, slide, env);
        return { position: index + 1, id: slide.id, text: slide.text, image: slide.image?.src, fontSize: fit.fontSize, lines: fit.lines, imageSize: fit.imageHeight ? `${fit.imageWidth}x${fit.imageHeight}` : undefined, fits: !fit.overflow };
      }),
    };
  }

  async function renderPngs(input: Carousel | unknown, request: Omit<RenderRequest, "kind" | "slide">) {
    const { renderCarousel, pngFiles } = await import("./core/render.ts");
    const rendered = await renderCarousel(parseCarousel(input), { format: request.format, png: true, allowFiles: request.allowFiles, baseDir: request.baseDir, resolveAsset: store.resolveAsset });
    return { files: pngFiles(rendered), warnings: rendered.warnings };
  }

  return {
    store,
    render,
    renderPngs,
    inspect,
    list: () => store.list(),
    get: (id: string) => store.get(id),
    warnings,
    async create(input: unknown, files?: LocalFiles) {
      return store.create(await importLocalImages(parseCarousel(input), files));
    },
    async replace(id: string, input: unknown, files?: LocalFiles) {
      return store.replace(id, await importLocalImages(parseCarousel(input), files));
    },
    remove: (id: string) => store.remove(id),
    async edit(id: string, ops: unknown[], files?: LocalFiles) {
      if (!Array.isArray(ops) || ops.length === 0) throw new CarouselError("Envie ops: uma lista com pelo menos uma operação.");
      return store.update(id, (current) => importLocalImages(applyOperations(current, ops), files));
    },
  };
}

export type Service = ReturnType<typeof createService>;
