import { useEffect, useMemo, useState } from "react";
import { FORMATS } from "../../src/core/formats.ts";
import type { Carousel } from "../../src/core/schema.ts";
import { api } from "./api";

const CACHE_LIMIT = 240;
const cache = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

function previewKey(carousel: Carousel, index: number) {
  const { slides, updatedAt, createdAt, title, ...rest } = carousel;
  const shared = carousel.style === "notes" ? slides.map((s) => [s.text, s.textSize, s.image?.src]) : undefined;
  return JSON.stringify({ rest, slide: slides[index], index, total: slides.length, shared });
}

function load(key: string, carousel: Carousel, index: number) {
  const cached = cache.get(key);
  if (cached) return Promise.resolve(cached);
  let request = pending.get(key);
  if (!request) {
    request = api
      .preview(carousel, index + 1)
      .then((svg) => {
        const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        cache.set(key, url);
        if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
        return url;
      })
      .finally(() => pending.delete(key));
    pending.set(key, request);
  }
  return request;
}

export async function primePreview(carousel: Carousel, index: number) {
  await load(previewKey(carousel, index), carousel, index);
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
    let live = true;
    const timer = window.setTimeout(() => {
      load(key, carousel, index).then(
        (next) => {
          if (!live) return;
          setFailed(false);
          show(next);
        },
        () => live && setFailed(true),
      );
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(timer);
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
