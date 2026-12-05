import type { ReactNode } from "react";
import { fitSlide, LAYOUT, type FitEnv } from "./fit.ts";
import { FORMATS, type Carousel, type Slide } from "./schema.ts";
import { lineTokens, parseText } from "./text.ts";

export const PALETTES = {
  light: { background: "#FFFFFF", text: "#0F1419", muted: "#536471", avatar: "#E6E9EC", caption: "#8B98A5" },
  dark: { background: "#000000", text: "#E7E9EA", muted: "#71767B", avatar: "#2F3336", caption: "#71767B" },
} as const;

const VERIFIED = "#1D9BF0";
const BADGE = "M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

function VerifiedBadge({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ marginLeft: 10, flexShrink: 0 }}>
      <path d={BADGE} fill={VERIFIED} />
      <path d="m8.5 12 2.4 2.4 4.6-4.8" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Header({ carousel, avatar }: { carousel: Carousel; avatar?: string }) {
  const { profile, header } = carousel;
  const palette = PALETTES[carousel.theme];
  const showHandle = header.handle && profile.handle.length > 0;
  return (
    <div style={{ display: "flex", alignItems: "center", marginBottom: LAYOUT.headerGap }}>
      {header.avatar &&
        (avatar ? (
          <img src={avatar} width={LAYOUT.avatar} height={LAYOUT.avatar} style={{ borderRadius: LAYOUT.avatar, objectFit: "cover", marginRight: 28 }} />
        ) : (
          <div
            style={{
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
            }}
          >
            {initials(profile.name)}
          </div>
        ))}
      {(header.name || showHandle) && (
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {header.name && (
            <div style={{ display: "flex", alignItems: "center", fontSize: LAYOUT.nameSize, fontWeight: 700, color: palette.text, lineHeight: 1.2 }}>
              <span>{profile.name}</span>
              {header.verified && profile.verified && <VerifiedBadge size={LAYOUT.nameSize} />}
            </div>
          )}
          {showHandle && <div style={{ display: "flex", fontSize: LAYOUT.handleSize, color: palette.muted, lineHeight: 1.25 }}>@{profile.handle}</div>}
        </div>
      )}
    </div>
  );
}

function Body({ text, fontSize, color }: { text: string; fontSize: number; color: string }) {
  const paragraphs = parseText(text);
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", color, fontSize, lineHeight: LAYOUT.lineHeight, letterSpacing: -0.2 }}>
      {paragraphs.map((paragraph, p) => (
        <div key={p} style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: p === 0 ? 0 : fontSize * LAYOUT.paragraphGap }}>
          {paragraph.map((line, l) => (
            <div key={l} style={{ display: "flex", flexWrap: "wrap", width: "100%" }}>
              {line.length === 0 ? (
                <span> </span>
              ) : (
                lineTokens(line).map((token, t) => (
                  <span key={t} style={{ fontWeight: token.bold ? 700 : 400, whiteSpace: "pre" }}>
                    {token.text}
                  </span>
                ))
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export type Assets = FitEnv & { avatar?: string; images: Map<string, string> };

export function SlideView({ carousel, slide, index, assets }: { carousel: Carousel; slide: Slide; index: number; assets: Assets }): ReactNode {
  const { width, height } = FORMATS[carousel.format];
  const palette = PALETTES[carousel.theme];
  const fit = fitSlide(carousel, slide, assets);
  const image = slide.image ? assets.images.get(slide.image.src) : undefined;
  const hasText = slide.text.trim().length > 0;
  const above = slide.image?.position === "above";
  const radius = slide.image?.rounded ? 28 : 0;
  const imageBlock = slide.image && (
    <div style={{ display: "flex", flexDirection: "column", marginTop: hasText && !above ? LAYOUT.imageGap : 0, marginBottom: hasText && above ? LAYOUT.imageGap : 0 }}>
      {image ? (
        <img src={image} width={fit.imageWidth} height={fit.imageHeight} style={{ objectFit: "cover", borderRadius: radius }} />
      ) : (
        <div style={{ display: "flex", width: fit.imageWidth, height: fit.imageHeight, borderRadius: radius, background: palette.avatar }} />
      )}
      {slide.image.caption && <div style={{ display: "flex", marginTop: 14, fontSize: LAYOUT.captionSize, color: palette.caption }}>{slide.image.caption}</div>}
    </div>
  );
  return (
    <div
      style={{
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
      }}
    >
      {slide.showHeader && <Header carousel={carousel} avatar={assets.avatar} />}
      {slide.image?.position === "above" && imageBlock}
      {hasText && <Body text={slide.text} fontSize={fit.fontSize} color={palette.text} />}
      {slide.image?.position !== "above" && imageBlock}
      {carousel.pageNumber && (
        <div style={{ display: "flex", position: "absolute", right: LAYOUT.padding, bottom: LAYOUT.padding - 8, fontSize: 28, color: palette.muted }}>
          {`${index + 1}/${carousel.slides.length}`}
        </div>
      )}
    </div>
  );
}
