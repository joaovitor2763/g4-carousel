import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { loadMeasure } from "../src/core/assets.ts";
import { fitSlide, lintCarousel } from "../src/core/fit.ts";
import { applyOperation, applyOperations } from "../src/core/ops.ts";
import { renderCarousel, toPdf } from "../src/core/render.ts";
import { CarouselError, EXAMPLE, parseCarousel } from "../src/core/schema.ts";
import { parseText } from "../src/core/text.ts";

const PNG_1x1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const base = () => parseCarousel(EXAMPLE);

function pngSize(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

describe("carousel spec", () => {
  it("fills defaults and gives every slide a unique id", () => {
    const carousel = parseCarousel({ profile: { name: "Ana" }, slides: [{ text: "a", id: "x" }, { text: "b", id: "x" }, { text: "c" }] });
    expect(carousel.format).toBe("portrait");
    expect(carousel.header).toEqual({ avatar: true, name: true, handle: true, verified: true });
    expect(new Set(carousel.slides.map((s) => s.id)).size).toBe(3);
  });

  it("explains invalid input by path", () => {
    expect(() => parseCarousel({ profile: { name: "" }, slides: [] })).toThrowError(CarouselError);
    try {
      parseCarousel({ profile: { name: "" }, slides: [] });
    } catch (error) {
      expect((error as CarouselError).issues.join(" ")).toMatch(/profile\.name.*slides/s);
    }
  });

  it("parses bold runs, lines and paragraphs", () => {
    expect(parseText("**R$ 1.621** por mês\n→ item\n\nsegundo")).toEqual([
      [
        [
          { text: "R$ 1.621", bold: true },
          { text: " por mês", bold: false },
        ],
        [{ text: "→ item", bold: false }],
      ],
      [[{ text: "segundo", bold: false }]],
    ]);
  });
});

describe("edit operations", () => {
  it("changes only the fields sent in updateSlide", () => {
    const carousel = base();
    const before = carousel.slides[1]!;
    const after = applyOperation(carousel, { op: "updateSlide", slide: before.id, set: { textSize: "lg" } }).slides[1]!;
    expect(after).toEqual({ ...before, textSize: "lg" });
  });

  it("changes only the profile fields sent in settings", () => {
    const carousel = parseCarousel({ ...EXAMPLE, profile: { name: "Ana", handle: "ana", verified: true, avatar: PNG_1x1 } });
    const after = applyOperation(carousel, { op: "settings", set: { profile: { name: "Bia" }, theme: "dark" } });
    expect(after.profile).toEqual({ name: "Bia", handle: "ana", verified: true, avatar: PNG_1x1 });
    expect(after.theme).toBe("dark");
    expect(applyOperation(after, { op: "settings", set: { profile: { avatar: null } } }).profile.avatar).toBeUndefined();
  });

  it("adds, moves, duplicates and removes slides by id", () => {
    let carousel = applyOperations(base(), [
      { op: "addSlide", at: 0, slide: { text: "nova capa" } },
      { op: "duplicateSlide", slide: "s1" },
      { op: "moveSlide", slide: "s2", to: 0 },
    ]);
    expect(carousel.slides.map((s) => s.text.slice(0, 9))).toEqual(["**R$ 1.62", "nova capa", "E se você", "E se você"]);
    carousel = applyOperation(carousel, { op: "updateSlide", slide: "s1", set: { image: { src: PNG_1x1 } } });
    expect(carousel.slides.find((s) => s.id === "s1")!.image).toMatchObject({ fit: "natural", rounded: true, position: "below" });
    carousel = applyOperation(carousel, { op: "updateSlide", slide: "s1", set: { image: null } });
    expect(carousel.slides.find((s) => s.id === "s1")!.image).toBeUndefined();
    expect(() => applyOperation(carousel, { op: "removeSlide", slide: "nope" })).toThrow(/não existe/);
  });

  it("refuses to remove the last slide", () => {
    const single = parseCarousel({ profile: { name: "Ana" }, slides: [{ text: "só" }] });
    expect(() => applyOperation(single, { op: "removeSlide", slide: "s1" })).toThrow(/pelo menos um slide/);
  });
});

describe("fitting", () => {
  it("picks a bigger font for a short cover than for a dense slide", async () => {
    const measure = await loadMeasure();
    const carousel = parseCarousel({ ...EXAMPLE, slides: [{ text: "Curta" }, { text: "palavra ".repeat(80) }] });
    const [cover, dense] = carousel.slides.map((slide) => fitSlide(carousel, slide, measure));
    expect(cover!.fontSize).toBeGreaterThan(dense!.fontSize);
    expect(dense!.overflow).toBe(false);
  });

  it("warns when the text cannot fit at the chosen size", async () => {
    const carousel = parseCarousel({ ...EXAMPLE, slides: [{ text: "palavra ".repeat(140), textSize: "xl" }] });
    const warnings = lintCarousel(carousel, await loadMeasure());
    expect(warnings.some((w) => w.slideId === "s1" && /não cabe/.test(w.message))).toBe(true);
  });

  it("keeps the image ratio and leaves room for the text", async () => {
    const measure = await loadMeasure();
    const carousel = parseCarousel({ ...EXAMPLE, slides: [{ text: "Um texto médio sobre a imagem abaixo.", image: { src: "x" } }] });
    const fit = fitSlide(carousel, carousel.slides[0]!, { measure, ratio: () => 2 });
    expect(fit.imageWidth / fit.imageHeight).toBeCloseTo(2, 1);
    expect(fit.overflow).toBe(false);
  });
});

describe("rendering", () => {
  it("renders PNGs at 1080×1350 and 1080×1080", async () => {
    const portrait = await renderCarousel(EXAMPLE, { png: true, only: [0] });
    expect(pngSize(portrait.slides[0]!.png!)).toEqual({ width: 1080, height: 1350 });
    const square = await renderCarousel(EXAMPLE, { png: true, only: [0], format: "square" });
    expect(pngSize(square.slides[0]!.png!)).toEqual({ width: 1080, height: 1080 });
  });

  it("embeds slide images and the avatar", async () => {
    const rendered = await renderCarousel({ ...EXAMPLE, profile: { name: "Ana", avatar: PNG_1x1 }, slides: [{ text: "oi", image: { src: PNG_1x1, caption: "Crédito" } }] });
    expect(rendered.slides[0]!.svg.match(/data:image\/png/g)?.length).toBe(2);
    expect(rendered.warnings).toEqual([]);
  });

  it("refuses local files unless allowed", async () => {
    await expect(renderCarousel({ ...EXAMPLE, slides: [{ text: "", image: { src: "foto.png" } }] })).rejects.toThrow(/não aceita/);
  });

  it("writes one PDF page per slide", async () => {
    const rendered = await renderCarousel(EXAMPLE, { png: true });
    const pdf = await PDFDocument.load(await toPdf(rendered));
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getPage(0).getSize()).toEqual({ width: 1080, height: 1350 });
  });
});
