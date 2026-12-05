import { resolveAssets } from "./core/assets.ts";
import { fitSlide, lintCarousel } from "./core/fit.ts";
import { applyOperations } from "./core/ops.ts";
import { renderCarousel, slideFileName, toPdf, toZip, type OutputKind } from "./core/render.ts";
import { CarouselError, FORMATS, parseCarousel, type Carousel, type Format } from "./core/schema.ts";
import type { Store } from "./store/files.ts";

export type RenderRequest = { kind: OutputKind; format?: Format; slide?: number; allowFiles?: boolean; baseDir?: string };
export type RenderResult = { bytes: Uint8Array; mime: string; filename: string; warnings: Awaited<ReturnType<typeof renderCarousel>>["warnings"] };

const MIME: Record<OutputKind, string> = { png: "image/png", zip: "application/zip", pdf: "application/pdf", svg: "image/svg+xml" };

function slug(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "carrossel";
}

export function createService(store: Store) {
  async function render(input: Carousel | unknown, request: RenderRequest): Promise<RenderResult> {
    const single = request.kind === "png" || request.kind === "svg";
    const carousel = parseCarousel(input);
    if (single && request.slide === undefined) throw new CarouselError("Escolha o slide (slide = 1, 2, …) para PNG ou SVG. Para todos, use zip ou pdf.");
    const index = request.slide !== undefined ? request.slide - 1 : undefined;
    if (index !== undefined && !carousel.slides[index]) throw new CarouselError(`O slide ${request.slide} não existe: o carrossel tem ${carousel.slides.length}.`);
    const rendered = await renderCarousel(carousel, {
      format: request.format,
      png: request.kind !== "svg",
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

  async function inspect(carousel: Carousel, options: { allowFiles?: boolean } = {}) {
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

  return {
    store,
    render,
    inspect,
    list: () => store.list(),
    get: (id: string) => store.get(id),
    create: (input: unknown) => store.create(input),
    replace: (id: string, input: unknown) => store.replace(id, input),
    remove: (id: string) => store.remove(id),
    async edit(id: string, ops: unknown[]) {
      if (!Array.isArray(ops) || ops.length === 0) throw new CarouselError("Envie ops: uma lista com pelo menos uma operação.");
      return store.save(applyOperations(await store.get(id), ops));
    },
  };
}

export type Service = ReturnType<typeof createService>;
