import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { FORMATS, type Carousel } from "../../src/core/schema.ts";
import { SlidePreview } from "./SlidePreview";
import { cx, IconButton } from "./ui";

type Props = {
  carousel: Carousel;
  index: number;
  direction: -1 | 0 | 1;
  onSelect: (index: number) => void;
  onAdd: () => void;
  warned: Set<string>;
  corner: ReactNode;
};

function useSwipe(onSwipe: (delta: -1 | 1) => void) {
  const start = useRef<{ x: number; y: number } | undefined>(undefined);
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType !== "mouse") start.current = { x: event.clientX, y: event.clientY };
    },
    onPointerUp: (event: PointerEvent) => {
      const from = start.current;
      start.current = undefined;
      if (!from) return;
      const dx = event.clientX - from.x;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(event.clientY - from.y)) onSwipe(dx < 0 ? 1 : -1);
    },
  };
}

export function Stage({ carousel, index, direction, onSelect, onAdd, warned, corner }: Props) {
  const { width, height } = FORMATS[carousel.format];
  const total = carousel.slides.length;
  const strip = useRef<HTMLDivElement>(null);
  const swipe = useSwipe((delta) => onSelect(Math.min(Math.max(index + delta, 0), total - 1)));

  useEffect(() => {
    strip.current?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [index]);

  const enter = direction > 0 ? "animate-slide-in-right" : direction < 0 ? "animate-slide-in-left" : "animate-fade";

  return (
    <div
      className="relative flex h-[46dvh] min-h-[330px] flex-col overflow-hidden rounded-[32px] bg-card shadow-soft max-lg:sticky max-lg:top-[68px] max-lg:z-10 lg:sticky lg:top-[92px] lg:h-[calc(100dvh-124px)]"
      style={{ viewTransitionName: "stage" }}
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        {corner}
        <span className="flex items-baseline gap-1 text-soft tabular-nums" aria-label={`Slide ${index + 1} de ${total}`}>
          <span className="text-[28px] leading-none font-light tracking-tight text-ink sm:text-[34px]">{String(index + 1).padStart(2, "0")}</span>
          <span className="text-[13px]">/ {String(total).padStart(2, "0")}</span>
        </span>
      </div>
      <div className="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center px-12 py-4 sm:px-20 sm:py-6" {...swipe}>
        <div className="flex size-full items-center justify-center [container-type:size]">
          <div key={carousel.slides[index]!.id} className={enter} style={{ width: `min(100cqw, calc(100cqh * ${width / height}))` }}>
            <div style={{ viewTransitionName: "slide-hero" }}>
              <SlidePreview carousel={carousel} index={index} className="rounded-[14px] shadow-[0_1px_2px_rgb(0_0_0/0.06),0_20px_40px_-12px_rgb(0_0_0/0.22)] ring-1 ring-black/6 dark:ring-white/10" />
            </div>
          </div>
        </div>
        <IconButton label="Slide anterior (←)" variant="chip" className="absolute top-1/2 left-3 -translate-y-1/2 max-sm:hidden sm:left-5" onClick={() => onSelect(index - 1)} disabled={index === 0}>
          <ChevronLeft />
        </IconButton>
        <IconButton label="Próximo slide (→)" variant="chip" className="absolute top-1/2 right-3 -translate-y-1/2 max-sm:hidden sm:right-5" onClick={() => onSelect(index + 1)} disabled={index === total - 1}>
          <ChevronRight />
        </IconButton>
      </div>
      <div className="flex justify-center px-3 pb-3 sm:pb-4">
        <div ref={strip} className="flex max-w-full gap-2 overflow-x-auto rounded-[22px] bg-chip px-2.5 pt-2.5 pb-2 [scrollbar-width:none]" aria-label="Todos os slides">
          {carousel.slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(i)}
              aria-label={`Abrir slide ${i + 1}`}
              aria-current={i === index}
              className="group flex w-12 shrink-0 animate-[fade_240ms_var(--ease-out)_both] flex-col items-center gap-1 focus-visible:outline-none sm:w-14"
            >
              <span
                className={cx(
                  "relative block w-full overflow-hidden rounded-[10px] transition-[transform,box-shadow,opacity] duration-200 ease-[var(--ease-spring)] group-focus-visible:ring-2 group-focus-visible:ring-ink",
                  i === index ? "scale-[1.06] ring-2 ring-accent ring-offset-2 ring-offset-chip" : "opacity-60 group-hover:opacity-100",
                )}
              >
                <SlidePreview carousel={carousel} index={i} />
                {warned.has(s.id!) && <span className="absolute top-1 right-1 size-2 rounded-full bg-accent-strong ring-2 ring-card" aria-label="Revisar" />}
              </span>
              <span className={cx("text-[11px] tabular-nums transition-colors", i === index ? "font-semibold text-ink" : "text-soft")}>{i + 1}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onAdd}
            disabled={total >= 20}
            title={total >= 20 ? "Até 20 slides por carrossel" : "Novo slide (⌘↵)"}
            aria-label="Novo slide"
            className="flex w-12 shrink-0 flex-col items-center gap-1 text-soft transition-colors hover:text-ink disabled:opacity-40 sm:w-14"
          >
            <span className="flex w-full items-center justify-center rounded-[10px] border-2 border-dashed border-chip-hover transition-colors hover:border-ink" style={{ aspectRatio: `${width} / ${height}` }}>
              <Plus className="size-4" />
            </span>
            <span className="text-[11px]">novo</span>
          </button>
        </div>
      </div>
    </div>
  );
}
