import { describe, expect, it } from "vitest";
import { loadMeasure } from "../src/core/assets.ts";
import { fitSlide, lintCarousel } from "../src/core/fit.ts";
import { applyOperation, applyOperations } from "../src/core/ops.ts";
import { renderCarousel, toPdf } from "../src/core/render.ts";
import { CarouselError, EXAMPLE, parseCarousel } from "../src/core/schema.ts";
import { parseBlocks } from "../src/core/text.ts";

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
    expect(() => parseCarousel({ accent: "amarelo", slides: [] })).toThrowError(CarouselError);
    try {
      parseCarousel({ accent: "amarelo", slides: [] });
    } catch (error) {
      expect((error as CarouselError).issues.join(" ")).toMatch(/accent.*slides/s);
    }
  });

  it("parses bold runs, lines and paragraphs", () => {
    const blocks = parseBlocks("**R$ 1.621** por mês\n→ item\n\nsegundo");
    expect(blocks.map((b) => [b.kind, b.lines.length, b.afterBlank])).toEqual([
      ["paragraph", 2, false],
      ["paragraph", 1, true],
    ]);
    expect(blocks[0]!.lines[0]).toEqual([
      { text: "R$ 1.621", bold: true, highlight: false },
      { text: " por mês", bold: false, highlight: false },
    ]);
  });

  it("parses note headings, numbered sections, items and highlights", () => {
    const blocks = parseBlocks("# Título com ==destaque==\nLinha\n\n## 01 Contas\n### Sub\n- um\n- dois");
    expect(blocks.map((b) => b.kind)).toEqual(["title", "paragraph", "section", "subtitle", "item", "item"]);
    expect(blocks[0]!.lines[0]!.find((r) => r.highlight)?.text).toBe("destaque");
    expect(blocks[2]!.lines[0]![0]).toMatchObject({ text: "01 ", accent: true });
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

  it("warns when a post has no profile name", async () => {
    const warnings = lintCarousel(parseCarousel({ slides: [{ text: "oi" }] }), await loadMeasure());
    expect(warnings.some((w) => /profile\.name/.test(w.message))).toBe(true);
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

describe("notes style", () => {
  const note = (text: string, extra: object = {}) =>
    parseCarousel({ style: "notes", format: "tall", pageNumber: true, notes: { date: "4 de dezembro" }, slides: [{ text, align: "top" }, { text: "curto", align: "top" }], ...extra });

  it("needs no profile and uses one font size for all auto slides", async () => {
    const carousel = note("# Título\n- " + "item longo ".repeat(30));
    const measure = await loadMeasure();
    const sizes = carousel.slides.map((slide) => fitSlide(carousel, slide, measure).fontSize);
    expect(sizes[0]).toBe(sizes[1]);
    expect(lintCarousel(carousel, measure)).toEqual([]);
  });

  it("gives the text more room without the phone chrome", async () => {
    const measure = await loadMeasure();
    const text = "- linha\n".repeat(26);
    const withChrome = note(text);
    const bare = note(text, { notes: { controls: false } });
    expect(fitSlide(bare, bare.slides[0]!, measure).available).toBeGreaterThan(fitSlide(withChrome, withChrome.slides[0]!, measure).available);
  });

  it("renders 1080×1440 with the accent colour on highlights", async () => {
    const rendered = await renderCarousel(note("# Como ==dobramos== a retenção", { accent: "#30D158" }), { png: true, only: [0] });
    expect(pngSize(rendered.slides[0]!.png!)).toEqual({ width: 1080, height: 1440 });
    expect(rendered.slides[0]!.svg).toContain("rgba(48, 209, 88");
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
    const rendered = await renderCarousel({ ...EXAMPLE, title: "Título é ção" }, { raster: true });
    const pdf = Buffer.from(toPdf(rendered)).toString("latin1");
    expect(pdf.startsWith("%PDF-1.7")).toBe(true);
    expect(pdf.match(/\/Type\/Page\//g)).toHaveLength(2);
    expect(pdf).toContain("/MediaBox[0 0 1080 1350]");
    expect(pdf).toContain("/Width 1080/Height 1350");
    const start = pdf.lastIndexOf("\nxref\n") + 1;
    const xref = pdf.slice(start);
    const offsets = [...xref.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    offsets.forEach((offset, i) => expect(pdf.startsWith(`${i + 1} 0 obj`, offset)).toBe(true));
    expect(Number(/startxref\n(\d+)/.exec(pdf)![1])).toBe(start);
  });
});

describe("review regressions", () => {
  it("keeps the other image settings when an operation changes only one", () => {
    const carousel = parseCarousel({ ...EXAMPLE, slides: [{ id: "s1", text: "a", image: { src: PNG_1x1, fit: "cover", position: "above", rounded: false } }] });
    const next = applyOperation(carousel, { op: "updateSlide", slide: "s1", set: { image: { caption: "Foto: Ana" } } });
    expect(next.slides[0]!.image).toMatchObject({ src: PNG_1x1, fit: "cover", position: "above", rounded: false, caption: "Foto: Ana" });
  });

  it("shows the notes date only on the first slide when asked", async () => {
    const carousel = parseCarousel({ style: "notes", notes: { date: "5 de dezembro", dateOn: "first" }, slides: [{ text: "um" }, { text: "dois" }] });
    const { slides } = await renderCarousel(carousel);
    expect(slides[0]!.svg).not.toBe(slides[1]!.svg);
    const hidden = await renderCarousel(applyOperation(carousel, { op: "settings", set: { notes: { dateOn: "none" } } }));
    const all = await renderCarousel(applyOperation(carousel, { op: "settings", set: { notes: { dateOn: "all" } } }));
    expect(all.slides[1]!.svg.length).toBeGreaterThan(slides[1]!.svg.length);
    expect(hidden.carousel.notes.date).toBe("5 de dezembro");
    expect(hidden.slides[0]!.svg.length).toBeLessThan(slides[0]!.svg.length);
  });

  it("stores the feed caption through a settings operation", () => {
    const next = applyOperation(base(), { op: "settings", set: { caption: "Legenda com #hashtag" } });
    expect(next.caption).toBe("Legenda com #hashtag");
    expect(next.slides).toEqual(base().slides);
  });

  it("wraps a word wider than the slide instead of cutting it", async () => {
    const measure = await loadMeasure();
    const carousel = parseCarousel({ ...EXAMPLE, slides: [{ text: "https://example.com/" + "a".repeat(120), textSize: "lg" }] });
    expect(fitSlide(carousel, carousel.slides[0]!, measure).lines).toBeGreaterThan(1);
  });
});
