import { FORMATS, type Carousel, type Slide } from "./schema.ts";
import { lineTokens, parseText } from "./text.ts";

export const LAYOUT = {
  padding: 88,
  avatar: 132,
  headerGap: 56,
  nameSize: 42,
  handleSize: 38,
  imageGap: 48,
  captionSize: 24,
  paragraphGap: 0.9,
  lineHeight: 1.28,
  pageNumberSpace: 56,
} as const;

export type Measure = (text: string, fontSize: number, bold: boolean) => number;

const LADDER: readonly number[] = [96, 84, 72, 64, 56, 50, 44, 40, 36, 32];
const FIXED: Record<Exclude<Slide["textSize"], "auto">, number> = { sm: 36, md: 44, lg: 56, xl: 84 };

export type SlideFit = { fontSize: number; imageWidth: number; imageHeight: number; overflow: boolean; lines: number; textHeight: number; available: number };

export function headerHeight(carousel: Carousel, slide: Slide) {
  if (!slide.showHeader) return 0;
  const h = carousel.header;
  const textRows = (h.name ? LAYOUT.nameSize * 1.2 : 0) + (h.handle && carousel.profile.handle ? LAYOUT.handleSize * 1.25 : 0);
  const height = Math.max(h.avatar ? LAYOUT.avatar : 0, textRows);
  return height > 0 ? height + LAYOUT.headerGap : 0;
}

export function countLines(text: string, fontSize: number, width: number, measure: Measure) {
  const paragraphs = parseText(text);
  let lines = 0;
  for (const paragraph of paragraphs) {
    for (const line of paragraph) {
      let used = 0;
      let rows = 1;
      for (const token of lineTokens(line)) {
        const w = measure(token.text, fontSize, token.bold);
        if (used > 0 && used + w > width) {
          rows += 1;
          used = w;
        } else used += w;
      }
      lines += rows;
    }
  }
  return { lines, paragraphs: paragraphs.length };
}

function heightFor(text: string, fontSize: number, width: number, measure: Measure) {
  const { lines, paragraphs } = countLines(text, fontSize, width, measure);
  return { lines, height: lines * fontSize * LAYOUT.lineHeight + Math.max(0, paragraphs - 1) * fontSize * LAYOUT.paragraphGap };
}

export type FitEnv = { measure: Measure; ratio?: (src: string) => number | undefined };

const DEFAULT_RATIO = 16 / 9;
const MIN_IMAGE_SHARE = 0.3;
const PREFERRED_IMAGE_SHARE = 0.42;

function fitText(text: string, sizes: readonly number[], width: number, budget: number, measure: Measure) {
  let last = { fontSize: sizes[0]!, lines: 0, height: 0 };
  for (const fontSize of sizes) {
    const { lines, height } = heightFor(text, fontSize, width, measure);
    last = { fontSize, lines, height };
    if (height <= budget) break;
  }
  return last;
}

export function fitSlide(carousel: Carousel, slide: Slide, env: FitEnv | Measure): SlideFit {
  const { measure, ratio } = typeof env === "function" ? { measure: env, ratio: undefined } : env;
  const { width, height } = FORMATS[carousel.format];
  const contentWidth = width - LAYOUT.padding * 2;
  const bottom = carousel.pageNumber ? LAYOUT.pageNumberSpace : 0;
  const available = height - LAYOUT.padding * 2 - bottom - headerHeight(carousel, slide);
  const hasText = slide.text.trim().length > 0;
  const sizes = slide.textSize === "auto" ? LADDER : [FIXED[slide.textSize]];

  if (!slide.image) {
    if (!hasText) return { fontSize: FIXED.md, imageWidth: 0, imageHeight: 0, overflow: false, lines: 0, textHeight: 0, available };
    const text = fitText(slide.text, sizes, contentWidth, available, measure);
    return { fontSize: text.fontSize, imageWidth: 0, imageHeight: 0, overflow: text.height > available, lines: text.lines, textHeight: text.height, available };
  }

  const caption = slide.image.caption ? LAYOUT.captionSize * 1.6 : 0;
  const gap = hasText ? LAYOUT.imageGap : 0;
  const imageRatio = ratio?.(slide.image.src) ?? DEFAULT_RATIO;
  const natural = Math.min(contentWidth / imageRatio, available - caption);
  const floor = Math.min(natural, available * MIN_IMAGE_SHARE);

  if (!hasText) {
    const imageHeight = Math.round(slide.image.fit === "cover" ? available - caption : natural);
    return { fontSize: FIXED.md, imageWidth: imageWidth(slide, imageHeight, imageRatio, contentWidth), imageHeight, overflow: false, lines: 0, textHeight: 0, available: 0 };
  }

  const room = available - caption - gap;
  const preferred = Math.min(natural, available * PREFERRED_IMAGE_SHARE);
  const choose = (minimum: number) => {
    for (const fontSize of sizes) {
      const measured = heightFor(slide.text, fontSize, contentWidth, measure);
      const imageHeight = Math.min(natural, room - measured.height);
      if (imageHeight >= minimum) return { fontSize, lines: measured.lines, height: measured.height, imageHeight };
    }
    return undefined;
  };
  const picked = choose(preferred) ?? choose(floor);
  const smallest = sizes[sizes.length - 1]!;
  const fallback = heightFor(slide.text, smallest, contentWidth, measure);
  const text = picked ?? { fontSize: smallest, lines: fallback.lines, height: fallback.height, imageHeight: floor };
  const imageHeight = Math.floor(text.imageHeight);
  const budget = room - imageHeight;
  return {
    fontSize: text.fontSize,
    imageWidth: imageWidth(slide, imageHeight, imageRatio, contentWidth),
    imageHeight,
    overflow: text.height > budget,
    lines: text.lines,
    textHeight: text.height,
    available: budget,
  };
}

function imageWidth(slide: Slide, imageHeight: number, ratio: number, contentWidth: number) {
  return slide.image?.fit === "cover" ? contentWidth : Math.round(Math.min(contentWidth, imageHeight * ratio));
}

export type Warning = { slide: number; slideId: string; message: string };

export function lintCarousel(carousel: Carousel, env: FitEnv | Measure): Warning[] {
  const warnings: Warning[] = [];
  carousel.slides.forEach((slide, index) => {
    const at = { slide: index + 1, slideId: slide.id ?? `s${index + 1}` };
    const fit = fitSlide(carousel, slide, env);
    if (fit.overflow) {
      warnings.push({ ...at, message: `O texto não cabe: precisa de ${Math.round(fit.textHeight)} px e há ${Math.round(fit.available)} px. Encurte o texto, tire a imagem ou divida o slide.` });
    }
    if (!slide.text.trim() && !slide.image) warnings.push({ ...at, message: "Slide vazio: sem texto e sem imagem." });
    if ((slide.text.match(/\*\*/g)?.length ?? 0) % 2 === 1) warnings.push({ ...at, message: "Há um ** sem par: o negrito não fecha." });
  });
  if (carousel.header.avatar && !carousel.profile.avatar) {
    warnings.push({ slide: 0, slideId: "", message: "O cabeçalho mostra avatar, mas o perfil não tem foto: o slide usa as iniciais." });
  }
  return warnings;
}
