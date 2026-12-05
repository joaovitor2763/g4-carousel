import { createElement as h, Fragment, type ReactNode } from "react";
import { breakLongTokens, contentBox, fitSlide, LAYOUT, NOTES, type FitEnv, type Measure } from "./fit.ts";
import { FORMATS, type Carousel, type Slide } from "./schema.ts";
import { lineTokens, parseBlocks, typography } from "./text.ts";

export const PALETTES = {
  light: { background: "#FFFFFF", text: "#0F1419", muted: "#536471", avatar: "#E6E9EC", caption: "#8B98A5" },
  dark: { background: "#000000", text: "#E7E9EA", muted: "#71767B", avatar: "#2F3336", caption: "#71767B" },
} as const;

const VERIFIED = "#1D9BF0";
const BADGE =
  "M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

function VerifiedBadge({ size }: { size: number }) {
  return h(
    "svg",
    { width: size, height: size, viewBox: "0 0 24 24", style: { marginLeft: 10, flexShrink: 0 } },
    h("path", { d: BADGE, fill: VERIFIED }),
    h("path", { d: "m8.5 12 2.4 2.4 4.6-4.8", fill: "none", stroke: "#FFFFFF", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" }),
  );
}

function Header({ carousel, avatar }: { carousel: Carousel; avatar?: string }) {
  const { profile, header } = carousel;
  const palette = PALETTES[carousel.theme];
  const showHandle = header.handle && profile.handle.length > 0;
  return h(
    "div",
    { style: { display: "flex", alignItems: "center", marginBottom: LAYOUT.headerGap } },
    header.avatar &&
      (avatar
        ? h("img", { src: avatar, width: LAYOUT.avatar, height: LAYOUT.avatar, style: { borderRadius: LAYOUT.avatar, objectFit: "cover", marginRight: 28 } })
        : h(
            "div",
            {
              style: {
                display: "flex",
                width: LAYOUT.avatar,
                height: LAYOUT.avatar,
                borderRadius: LAYOUT.avatar,
                background: palette.avatar,
                color: palette.muted,
                alignItems: "center",
                justifyContent: "center",
                fontSize: 48,
                fontWeight: 600,
                marginRight: 28,
              },
            },
            initials(profile.name),
          )),
    (header.name || showHandle) &&
      h(
        "div",
        { style: { display: "flex", flexDirection: "column", justifyContent: "center" } },
        header.name &&
          h(
            "div",
            { style: { display: "flex", alignItems: "center", fontSize: LAYOUT.nameSize, fontWeight: 700, color: palette.text, lineHeight: 1.2 } },
            h("span", null, profile.name),
            header.verified && profile.verified && h(VerifiedBadge, { size: LAYOUT.nameSize }),
          ),
        showHandle && h("div", { style: { display: "flex", fontSize: LAYOUT.handleSize, color: palette.muted, lineHeight: 1.25 } }, "@", profile.handle),
      ),
  );
}

function withAlpha(hex: string, alpha: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

type BodyColors = { text: string; accent: string; highlightText?: string; highlightBackground: string };

function Body({
  text,
  base,
  colors,
  style,
  width,
  measure,
}: {
  text: string;
  base: number;
  colors: BodyColors;
  style: Carousel["style"];
  width: number;
  measure: Measure;
}) {
  const blocks = parseBlocks(text);
  return h(
    "div",
    { style: { display: "flex", flexDirection: "column", width: "100%", color: colors.text, letterSpacing: -0.2 } },
    blocks.map((block, b) => {
      const type = typography(block, blocks[b - 1], base, style);
      const lines = block.lines.map((line, l) =>
        h(
          "div",
          { key: l, style: { display: "flex", flexWrap: "wrap", width: "100%" } },
          line.length === 0
            ? h("span", null, " ")
            : breakLongTokens(lineTokens(line), type.size, width - type.indent, measure).map((token, t) =>
                h(
                  "span",
                  {
                    key: t,
                    style: {
                      fontWeight: token.bold ? 700 : 400,
                      whiteSpace: "pre",
                      color: token.accent ? colors.accent : token.highlight ? colors.highlightText : undefined,
                      backgroundColor: token.highlight ? colors.highlightBackground : undefined,
                    },
                  },
                  token.text,
                ),
              ),
        ),
      );
      return h(
        "div",
        { key: b, style: { display: "flex", width: "100%", marginTop: type.gap, fontSize: type.size, lineHeight: type.lineHeight } },
        block.kind === "item" && h("div", { style: { display: "flex", width: type.indent, flexShrink: 0, paddingLeft: type.size * 0.2 } }, "\u2022"),
        h("div", { style: { display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 } }, lines),
      );
    }),
  );
}

export type Assets = FitEnv & { avatar?: string; images: Map<string, string> };

type SlideProps = { carousel: Carousel; slide: Slide; index: number; assets: Assets };

function imageBlock({
  slide,
  fit,
  hasText,
  src,
  placeholder,
  captionColor,
}: {
  slide: Slide;
  fit: ReturnType<typeof fitSlide>;
  hasText: boolean;
  src?: string;
  placeholder: string;
  captionColor: string;
}) {
  if (!slide.image) return null;
  const above = slide.image.position === "above";
  const radius = slide.image.rounded ? 28 : 0;
  return h(
    "div",
    {
      style: {
        display: "flex",
        flexDirection: "column",
        marginTop: hasText && !above ? LAYOUT.imageGap : 0,
        marginBottom: hasText && above ? LAYOUT.imageGap : 0,
      },
    },
    src
      ? h("img", { src: src, width: fit.imageWidth, height: fit.imageHeight, style: { objectFit: "cover", borderRadius: radius } })
      : h("div", { style: { display: "flex", width: fit.imageWidth, height: fit.imageHeight, borderRadius: radius, background: placeholder } }),
    slide.image.caption && h("div", { style: { display: "flex", marginTop: 14, fontSize: LAYOUT.captionSize, color: captionColor } }, slide.image.caption),
  );
}

function PostSlide({ carousel, slide, index, assets }: SlideProps) {
  const { width, height } = FORMATS[carousel.format];
  const palette = PALETTES[carousel.theme];
  const fit = fitSlide(carousel, slide, assets);
  const hasText = slide.text.trim().length > 0;
  const image = imageBlock({
    slide,
    fit,
    hasText,
    src: slide.image ? assets.images.get(slide.image.src) : undefined,
    placeholder: palette.avatar,
    captionColor: palette.caption,
  });
  const colors = {
    text: palette.text,
    accent: carousel.accent,
    highlightBackground: withAlpha(carousel.accent, carousel.theme === "dark" ? 0.3 : 0.42),
    highlightText: carousel.theme === "dark" ? carousel.accent : undefined,
  };
  return h(
    "div",
    {
      style: {
        display: "flex",
        flexDirection: "column",
        width,
        height,
        background: palette.background,
        padding: LAYOUT.padding,
        paddingBottom: LAYOUT.padding + (carousel.pageNumber ? LAYOUT.pageNumberSpace : 0),
        justifyContent: slide.align === "center" ? "center" : "flex-start",
        fontFamily: "Inter",
        position: "relative",
        boxSizing: "border-box",
      },
    },
    slide.showHeader && h(Header, { carousel: carousel, avatar: assets.avatar }),
    slide.image?.position === "above" && image,
    hasText && h(Body, { text: slide.text, base: fit.fontSize, colors: colors, style: "post", width: contentBox(carousel).width, measure: assets.measure }),
    slide.image?.position !== "above" && image,
    carousel.pageNumber &&
      h(
        "div",
        { style: { display: "flex", position: "absolute", right: LAYOUT.padding, bottom: LAYOUT.padding - 8, fontSize: 28, color: palette.muted } },
        `${index + 1}/${carousel.slides.length}`,
      ),
  );
}

const NOTE_PALETTES = {
  dark: { background: "#000000", text: "#FFFFFF", muted: "#8E8E93", chrome: "#1C1C1E", icon: "#FFFFFF", placeholder: "#2C2C2E" },
  light: { background: "#FAF8F3", text: "#1C1B19", muted: "#8F8C85", chrome: "#EEEBE4", icon: "#2A2925", placeholder: "#E6E2D9" },
} as const;

function Icon({ size, color, paths, strokeWidth = 2 }: { size: number; color: string; paths: string[]; strokeWidth?: number }) {
  return h(
    "svg",
    { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: strokeWidth, strokeLinecap: "round", strokeLinejoin: "round" },
    paths.map((d) => h("path", { key: d, d: d })),
  );
}

const ICONS = {
  back: ["m15 18-6-6 6-6"],
  share: ["M12 2v13", "m16 6-4-4-4 4", "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"],
  list: ["M3 6h.01", "M3 12h.01", "M3 18h.01", "M8 6h13", "M8 12h13", "M8 18h13"],
  clip: ["m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"],
  pen: ["M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z", "m15 5 4 4"],
  compose: [
    "M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7",
    "M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z",
  ],
};

function NotesSlide({ carousel, slide, index, assets }: SlideProps) {
  const { width, height } = FORMATS[carousel.format];
  const palette = NOTE_PALETTES[carousel.theme];
  const fit = fitSlide(carousel, slide, assets);
  const box = contentBox(carousel);
  const hasText = slide.text.trim().length > 0;
  const { notes } = carousel;
  const image = imageBlock({
    slide,
    fit,
    hasText,
    src: slide.image ? assets.images.get(slide.image.src) : undefined,
    placeholder: palette.placeholder,
    captionColor: palette.muted,
  });
  const colors = {
    text: palette.text,
    accent: carousel.accent,
    highlightBackground: withAlpha(carousel.accent, carousel.theme === "dark" ? 0.3 : 0.42),
    highlightText: carousel.theme === "dark" ? carousel.accent : undefined,
  };
  const controlsTop = NOTES.top;
  const dateTop = notes.controls ? controlsTop + NOTES.controlsSize + 20 : NOTES.top;
  const circle = (size: number, children: ReactNode, extra: Record<string, number> = {}) =>
    h(
      "div",
      {
        style: {
          display: "flex",
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size,
          background: palette.chrome,
          alignItems: "center",
          justifyContent: "center",
          ...extra,
        },
      },
      children,
    );
  return h(
    "div",
    { style: { display: "flex", width, height, background: palette.background, fontFamily: "Inter", position: "relative" } },
    notes.controls &&
      h(
        Fragment,
        null,
        circle(NOTES.controlsSize, h(Icon, { size: 46, color: palette.icon, paths: ICONS.back, strokeWidth: 2.4 }), { left: 48, top: controlsTop }),
        h(
          "div",
          {
            style: {
              display: "flex",
              position: "absolute",
              right: 48,
              top: controlsTop,
              width: 240,
              height: NOTES.controlsSize,
              borderRadius: NOTES.controlsSize,
              background: palette.chrome,
              alignItems: "center",
              justifyContent: "space-around",
              paddingLeft: 26,
              paddingRight: 26,
            },
          },
          h(Icon, { size: 40, color: palette.icon, paths: ICONS.share }),
          h(
            "div",
            { style: { display: "flex", alignItems: "center" } },
            [0, 1, 2].map((dot) =>
              h("div", { key: dot, style: { display: "flex", width: 9, height: 9, borderRadius: 9, background: palette.icon, marginLeft: dot ? 7 : 0 } }),
            ),
          ),
        ),
      ),
    ((notes.date && notes.dateOn !== "none") || carousel.pageNumber) &&
      h(
        "div",
        {
          style: {
            display: "flex",
            position: "absolute",
            left: NOTES.paddingX,
            right: NOTES.paddingX,
            top: dateTop,
            height: NOTES.dateRow,
            alignItems: "center",
            justifyContent: "center",
            fontSize: 31,
            color: palette.muted,
          },
        },
        h("span", null, notes.dateOn === "all" || (notes.dateOn === "first" && index === 0) ? notes.date : ""),
        carousel.pageNumber && h("span", { style: { position: "absolute", right: 0 } }, `${index + 1}/${carousel.slides.length}`),
      ),
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
          justifyContent: slide.align === "center" ? "center" : "flex-start",
        },
      },
      slide.image?.position === "above" && image,
      hasText && h(Body, { text: slide.text, base: fit.fontSize, colors: colors, style: "notes", width: box.width, measure: assets.measure }),
      slide.image?.position !== "above" && image,
    ),
    notes.controls &&
      h(
        Fragment,
        null,
        h(
          "div",
          {
            style: {
              display: "flex",
              position: "absolute",
              left: 70,
              bottom: 76,
              width: 400,
              height: 108,
              borderRadius: 108,
              background: palette.chrome,
              alignItems: "center",
              justifyContent: "space-around",
              paddingLeft: 30,
              paddingRight: 30,
            },
          },
          h(Icon, { size: 46, color: palette.icon, paths: ICONS.list }),
          h(Icon, { size: 44, color: palette.icon, paths: ICONS.clip }),
          h(Icon, { size: 44, color: palette.icon, paths: ICONS.pen }),
        ),
        circle(108, h(Icon, { size: 46, color: palette.muted, paths: ICONS.compose }), { right: 70, bottom: 76 }),
      ),
  );
}

export function SlideView(props: SlideProps): ReactNode {
  return props.carousel.style === "notes" ? h(NotesSlide, { ...props }) : h(PostSlide, { ...props });
}
