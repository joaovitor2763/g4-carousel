import { useEffect, useMemo, useState } from "react";
import { FORMATS, type Carousel } from "../../src/core/schema.ts";
import { api } from "./api";

const cache = new Map<string, string>();

function previewKey(carousel: Carousel, index: number) {
  const { slides, updatedAt, createdAt, title, ...rest } = carousel;
  const shared = carousel.style === "notes" ? slides.map((s) => [s.text, s.textSize, s.image?.src]) : undefined;
  return JSON.stringify({ rest, slide: slides[index], index, total: slides.length, shared });
}

export async function primePreview(carousel: Carousel, index: number) {
  const key = previewKey(carousel, index);
  if (cache.has(key)) return;
  const svg = await api.preview(carousel, index + 1, new AbortController().signal);
  cache.set(key, URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
}

export function SlidePreview({ carousel, index, className = "", fill, cover }: { carousel: Carousel; index: number; className?: string; fill?: boolean; cover?: boolean }) {
  const key = useMemo(() => previewKey(carousel, index), [carousel, index]);
  const [url, setUrl] = useState<string | undefined>(() => cache.get(key));
  const [previous, setPrevious] = useState<string | undefined>();
  const show = (next: string) =>
    setUrl((current) => {
      if (current && current !== next) setPrevious(current);
      return next;
    });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cached = cache.get(key);
    if (cached) {
      show(cached);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api.preview(carousel, index + 1, controller.signal).then(
        (svg) => {
          const next = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
          cache.set(key, next);
          setFailed(false);
          show(next);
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
    <div className={`${fill ? "absolute inset-0" : "relative"} overflow-hidden ${className}`} style={fill ? undefined : { aspectRatio: `${width} / ${height}` }}>
      {previous && url && <img src={previous} alt="" aria-hidden draggable={false} className={`absolute inset-0 size-full ${cover ? "object-cover object-top" : "object-contain"}`} />}
      {url ? (
        <img key={url} src={url} alt={`Slide ${index + 1}`} draggable={false} onAnimationEnd={() => setPrevious(undefined)} className={`absolute inset-0 size-full ${previous ? "animate-[fade_120ms_ease-out_both]" : ""} ${cover ? "object-cover object-top" : "object-contain"}`} />
      ) : failed ? (
        <div className="absolute inset-0 flex items-center justify-center bg-chip p-4 text-center text-xs text-soft">Não consegui desenhar este slide</div>
      ) : (
        <div className="absolute inset-0 animate-pulse bg-chip" />
      )}
    </div>
  );
}
