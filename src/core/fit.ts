import { FORMATS, type Carousel, type Slide } from "./schema.ts";
import { lineTokens, parseBlocks, typography } from "./text.ts";

export const LAYOUT = {
  padding: 88,
  avatar: 132,
  headerGap: 56,
  nameSize: 42,
  handleSize: 38,
  imageGap: 48,
  captionSize: 24,
  pageNumberSpace: 56,
} as const;

export const NOTES = {
  paddingX: 66,
  top: 64,
  controlsSize: 104,
  dateRow: 76,
  bottomControls: 236,
  bottomPadding: 72,
} as const;

export type Measure = (text: string, fontSize: number, bold: boolean) => number;

const LADDERS = {
  post: [96, 84, 72, 64, 56, 50, 44, 40, 36, 32],
  notes: [44, 40, 37, 34, 32, 30, 28, 26, 24, 22],
} as const;
const FIXED = {
  post: { sm: 36, md: 44, lg: 56, xl: 84 },
  notes: { sm: 26, md: 30, lg: 36, xl: 44 },
} as const;

export type SlideFit = { fontSize: number; imageWidth: number; imageHeight: number; overflow: boolean; lines: number; textHeight: number; available: number };
export type ContentBox = { left: number; top: number; width: number; height: number };

export function headerHeight(carousel: Carousel, slide: Slide) {
  if (carousel.style !== "post" || !slide.showHeader) return 0;
  const h = carousel.header;
  const textRows = (h.name ? LAYOUT.nameSize * 1.2 : 0) + (h.handle && carousel.profile.handle ? LAYOUT.handleSize * 1.25 : 0);
  const height = Math.max(h.avatar ? LAYOUT.avatar : 0, textRows);
  return height > 0 ? height + LAYOUT.headerGap : 0;
}

export function notesTop(carousel: Carousel) {
  const { controls, date, dateOn } = carousel.notes;
  let top = NOTES.top;
  if (controls) top += NOTES.controlsSize + 20;
  if ((date && dateOn !== "none") || carousel.pageNumber) top += NOTES.dateRow;
  return top;
}

export function contentBox(carousel: Carousel): ContentBox {
  const { width, height } = FORMATS[carousel.format];
  if (carousel.style === "notes") {
    const top = notesTop(carousel) + 12;
    const bottom = carousel.notes.controls ? NOTES.bottomControls : NOTES.bottomPadding;
    return { left: NOTES.paddingX, top, width: width - NOTES.paddingX * 2, height: height - top - bottom };
  }
  const bottom = carousel.pageNumber ? LAYOUT.pageNumberSpace : 0;
  return { left: LAYOUT.padding, top: LAYOUT.padding, width: width - LAYOUT.padding * 2, height: height - LAYOUT.padding * 2 - bottom };
}

export function breakLongTokens<T extends { text: string; bold: boolean }>(tokens: T[], size: number, width: number, measure: Measure): T[] {
  return tokens.flatMap((token) => {
    if (measure(token.text, size, token.bold) <= width) return [token];
    const parts: T[] = [];
    let current = "";
    for (const char of token.text) {
      if (current && measure(current + char, size, token.bold) > width) {
        parts.push({ ...token, text: current });
        current = char;
      } else current += char;
    }
    if (current) parts.push({ ...token, text: current });
    return parts;
  });
}

function wrapRows(tokens: ReturnType<typeof lineTokens>, size: number, width: number, measure: Measure) {
  let used = 0;
  let rows = 1;
  for (const token of breakLongTokens(tokens, size, width, measure)) {
    const w = measure(token.text, size, token.bold);
    if (used > 0 && used + w > width) {
      rows += 1;
      used = w;
    } else used += w;
  }
  return rows;
}

export function measureText(text: string, base: number, width: number, measure: Measure, style: Carousel["style"]) {
  const blocks = parseBlocks(text);
  let lines = 0;
  let height = 0;
  blocks.forEach((block, i) => {
    const type = typography(block, blocks[i - 1], base, style);
    height += type.gap;
    for (const line of block.lines) {
      const rows = wrapRows(lineTokens(line), type.size, width - type.indent, measure);
      lines += rows;
      height += rows * type.size * type.lineHeight;
    }
  });
  return { lines, height };
}

export type FitEnv = { measure: Measure; ratio?: (src: string) => number | undefined };

const DEFAULT_RATIO = 16 / 9;
const MIN_IMAGE_SHARE = 0.3;
const PREFERRED_IMAGE_SHARE = 0.42;

const uniformCache = new WeakMap<Carousel, number>();

function uniformSize(carousel: Carousel, env: FitEnv | Measure) {
  let size = uniformCache.get(carousel);
  if (size === undefined) {
    const auto = carousel.slides.filter((s) => s.textSize === "auto" && s.text.trim());
    size = Math.min(...auto.map((s) => fitSlideAlone(carousel, s, env).fontSize), Infinity);
    uniformCache.set(carousel, size);
  }
  return size;
}

export function fitSlide(carousel: Carousel, slide: Slide, env: FitEnv | Measure): SlideFit {
  if (carousel.style !== "notes" || slide.textSize !== "auto") return fitSlideAlone(carousel, slide, env);
  const shared = uniformSize(carousel, env);
  return fitSlideAlone(carousel, slide, env, LADDERS.notes.filter((size) => size <= shared));
}

function fitSlideAlone(carousel: Carousel, slide: Slide, env: FitEnv | Measure, ladder?: readonly number[]): SlideFit {
  const { measure, ratio } = typeof env === "function" ? { measure: env, ratio: undefined } : env;
  const box = contentBox(carousel);
  const contentWidth = box.width;
  const available = box.height - headerHeight(carousel, slide);
  const hasText = slide.text.trim().length > 0;
  const heightFor = (text: string, size: number, width: number, m: Measure) => measureText(text, size, width, m, carousel.style);
  const fitText = (text: string, list: readonly number[], width: number, budget: number, m: Measure) => {
    let last = { fontSize: list[0]!, lines: 0, height: 0 };
    for (const fontSize of list) {
      const { lines, height } = heightFor(text, fontSize, width, m);
      last = { fontSize, lines, height };
      if (height <= budget) break;
    }
    return last;
  };
  const sizes: readonly number[] = ladder?.length ? ladder : slide.textSize === "auto" ? LADDERS[carousel.style] : [FIXED[carousel.style][slide.textSize]];

  if (!slide.image) {
    if (!hasText) return { fontSize: FIXED[carousel.style].md, imageWidth: 0, imageHeight: 0, overflow: false, lines: 0, textHeight: 0, available };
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
    return { fontSize: FIXED[carousel.style].md, imageWidth: imageWidth(slide, imageHeight, imageRatio, contentWidth), imageHeight, overflow: false, lines: 0, textHeight: 0, available: 0 };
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
    if ((slide.text.match(/==/g)?.length ?? 0) % 2 === 1) warnings.push({ ...at, message: "Há um == sem par: o destaque não fecha." });
  });
  if (carousel.style === "post" && !carousel.profile.name.trim()) {
    warnings.push({ slide: 0, slideId: "", message: "O estilo post precisa do nome do perfil (profile.name)." });
  }
  if (carousel.style === "post" && carousel.header.avatar && !carousel.profile.avatar) {
    warnings.push({ slide: 0, slideId: "", message: "O cabeçalho mostra avatar, mas o perfil não tem foto: o slide usa as iniciais." });
  }
  return warnings;
}
