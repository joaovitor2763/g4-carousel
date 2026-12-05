import { useEffect, useMemo, useState } from "react";
import { FORMATS, type Carousel } from "../../src/core/schema.ts";
import { api } from "./api";

const cache = new Map<string, string>();

function previewKey(carousel: Carousel, index: number) {
  const { slides, updatedAt, createdAt, title, ...rest } = carousel;
  const shared = carousel.style === "notes" ? slides.map((s) => [s.text, s.textSize, s.image?.src]) : undefined;
  return JSON.stringify({ rest, slide: slides[index], index, total: slides.length, shared });
}

export function SlidePreview({ carousel, index, className = "" }: { carousel: Carousel; index: number; className?: string }) {
  const key = useMemo(() => previewKey(carousel, index), [carousel, index]);
  const [url, setUrl] = useState<string | undefined>(() => cache.get(key));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cached = cache.get(key);
    if (cached) {
      setUrl(cached);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api.preview(carousel, index + 1, controller.signal).then(
        (svg) => {
          const next = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
          cache.set(key, next);
          setFailed(false);
          setUrl(next);
        },
        (error: Error) => {
          if (error.name !== "AbortError") setFailed(true);
        },
      );
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key, carousel, index]);

  const { width, height } = FORMATS[carousel.format];
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ aspectRatio: `${width} / ${height}` }}>
      {url ? (
        <img src={url} alt={`Slide ${index + 1}`} className="absolute inset-0 size-full object-contain" />
      ) : failed ? (
        <div className="absolute inset-0 flex items-center justify-center bg-chip p-4 text-center text-xs text-soft">Não consegui desenhar este slide</div>
      ) : (
        <div className="absolute inset-0 animate-pulse bg-chip" />
      )}
    </div>
  );
}
