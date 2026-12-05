import { useEffect, useMemo, useState } from "react";
import { Skeleton } from "@g4ai/ds";
import type { Carousel } from "../../src/core/schema.ts";
import { api } from "./api";

const cache = new Map<string, string>();

export function SlidePreview({ carousel, index, className }: { carousel: Carousel; index: number; className?: string }) {
  const slide = carousel.slides[index]!;
  const key = useMemo(() => {
    const { slides, updatedAt, createdAt, title, ...rest } = carousel;
    return JSON.stringify({ rest, slide, index, total: slides.length });
  }, [carousel, slide, index]);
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

  const ratio = carousel.format === "portrait" ? "aspect-[4/5]" : "aspect-square";
  return (
    <div className={`relative overflow-hidden rounded-lg border border-line ${ratio} ${className ?? ""}`}>
      {url ? (
        <img src={url} alt={`Slide ${index + 1}`} className="absolute inset-0 size-full" />
      ) : failed ? (
        <div className="absolute inset-0 flex items-center justify-center bg-soft p-4 text-center text-caption text-muted">Não consegui desenhar este slide</div>
      ) : (
        <Skeleton className="absolute inset-0 size-full" />
      )}
    </div>
  );
}
