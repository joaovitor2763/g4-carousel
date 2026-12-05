import { Resvg } from "@resvg/resvg-js";
import { createElement } from "react";
import satori from "satori";
import { loadFonts, resolveAssets, type ResolveOptions } from "./assets.ts";
import { lintCarousel } from "./fit.ts";
import { SlideView, type Assets } from "./layout.ts";
import { pdfFromRasters, zipStore, type Raster } from "./pack.ts";
import { FORMATS, parseCarousel, type Carousel, type Format } from "./schema.ts";

export type OutputKind = "png" | "zip" | "pdf" | "svg";

export function withFormat(carousel: Carousel, format?: Format): Carousel {
  return format ? { ...carousel, format } : carousel;
}

export async function renderSlideSvg(carousel: Carousel, index: number, assets: Assets) {
  const slide = carousel.slides[index];
  if (!slide) throw new RangeError(`O slide ${index + 1} não existe`);
  const { width, height } = FORMATS[carousel.format];
  return satori(createElement(SlideView, { carousel, slide, index, assets }) as never, { width, height, fonts: await loadFonts() });
}

function rasterize(svg: string, width: number) {
  return new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { loadSystemFonts: false } }).render();
}

export function svgToPng(svg: string, width: number) {
  return rasterize(svg, width).asPng();
}

export type Rendered = { carousel: Carousel; slides: { index: number; id: string; svg: string; png?: Uint8Array; raster?: Raster }[]; warnings: ReturnType<typeof lintCarousel> };

export async function renderCarousel(input: unknown, options: ResolveOptions & { format?: Format; png?: boolean; raster?: boolean; only?: number[]; lint?: boolean } = {}): Promise<Rendered> {
  const carousel = withFormat(parseCarousel(input), options.format);
  const assets = await resolveAssets(carousel, options);
  const { width } = FORMATS[carousel.format];
  const indexes = options.only?.length ? options.only : carousel.slides.map((_, i) => i);
  const slides = await Promise.all(
    indexes.map(async (index) => {
      const svg = await renderSlideSvg(carousel, index, assets);
      const image = options.png || options.raster ? rasterize(svg, width) : undefined;
      return {
        index,
        id: carousel.slides[index]!.id!,
        svg,
        png: image && options.png ? new Uint8Array(image.asPng()) : undefined,
        raster: image && options.raster ? { data: image.pixels, width: image.width, height: image.height } : undefined,
      };
    }),
  );
  return { carousel, slides, warnings: options.lint === false ? [] : lintCarousel(carousel, assets) };
}

export function slideFileName(carousel: Carousel, index: number) {
  const { width, height } = FORMATS[carousel.format];
  return `${String(index + 1).padStart(2, "0")}-${width}x${height}.png`;
}

export function pngFiles(rendered: Rendered) {
  return rendered.slides.map((slide) => ({ name: slideFileName(rendered.carousel, slide.index), bytes: slide.png! }));
}

export function toZip(rendered: Rendered) {
  return zipStore(pngFiles(rendered));
}

export function toPdf(rendered: Rendered) {
  return pdfFromRasters(
    rendered.slides.map((slide) => slide.raster!),
    FORMATS[rendered.carousel.format],
    rendered.carousel.title,
  );
}
