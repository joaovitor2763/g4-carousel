import { Resvg } from "@resvg/resvg-js";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { createElement } from "react";
import satori from "satori";
import { loadFonts, resolveAssets, type ResolveOptions } from "./assets.ts";
import { lintCarousel } from "./fit.ts";
import { SlideView, type Assets } from "./layout.tsx";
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

export function svgToPng(svg: string, width: number) {
  return new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { loadSystemFonts: false } }).render().asPng();
}

export type Rendered = { carousel: Carousel; slides: { index: number; id: string; svg: string; png?: Uint8Array }[]; warnings: ReturnType<typeof lintCarousel> };

export async function renderCarousel(input: unknown, options: ResolveOptions & { format?: Format; png?: boolean; only?: number[] } = {}): Promise<Rendered> {
  const carousel = withFormat(parseCarousel(input), options.format);
  const assets = await resolveAssets(carousel, options);
  const { width } = FORMATS[carousel.format];
  const indexes = options.only?.length ? options.only : carousel.slides.map((_, i) => i);
  const slides = await Promise.all(
    indexes.map(async (index) => {
      const svg = await renderSlideSvg(carousel, index, assets);
      return { index, id: carousel.slides[index]!.id!, svg, png: options.png ? new Uint8Array(svgToPng(svg, width)) : undefined };
    }),
  );
  return { carousel, slides, warnings: lintCarousel(carousel, assets.measure) };
}

export function slideFileName(carousel: Carousel, index: number) {
  const { width, height } = FORMATS[carousel.format];
  return `${String(index + 1).padStart(2, "0")}-${width}x${height}.png`;
}

export async function toZip(rendered: Rendered) {
  const zip = new JSZip();
  for (const slide of rendered.slides) zip.file(slideFileName(rendered.carousel, slide.index), slide.png!);
  return zip.generateAsync({ type: "uint8array", compression: "STORE" });
}

export async function toPdf(rendered: Rendered) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(rendered.carousel.title);
  pdf.setCreator("g4-carousel");
  const { width, height } = FORMATS[rendered.carousel.format];
  for (const slide of rendered.slides) {
    const image = await pdf.embedPng(slide.png!);
    pdf.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
  }
  return pdf.save();
}
