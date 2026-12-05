import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { FORMATS } from "../../src/core/formats.ts";
import type { Carousel } from "../../src/core/schema.ts";
import { SlidePreview } from "./SlidePreview";
import { cx, IconButton } from "./ui";

type Props = {
  carousel: Carousel;
  index: number;
  direction: -1 | 0 | 1;
  onSelect: (index: number) => void;
  onAdd: () => void;
  onReorder: (from: number, to: number) => void;
  warned: Set<string>;
  notices: string[];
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

type Drag = { from: number; over: number; dx: number; step: number };
type Pending = Drag & { active: boolean; x: number; y: number; centers: number[]; timer?: number; pointer: number; target: HTMLElement };

function useReorder(strip: RefObject<HTMLDivElement | null>, total: number, onReorder: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<Drag | undefined>();
  const [settling, setSettling] = useState(false);
  const live = useRef<Pending | undefined>(undefined);
  const suppressClick = useRef(false);

  useEffect(() => {
    const el = strip.current;
    const block = (event: TouchEvent) => {
      if (live.current?.active) event.preventDefault();
    };
    el?.addEventListener("touchmove", block, { passive: false });
    return () => el?.removeEventListener("touchmove", block);
  }, [strip]);

  const activate = () => {
    const d = live.current;
    if (!d || d.active) return;
    d.active = true;
    d.target.setPointerCapture(d.pointer);
    navigator.vibrate?.(8);
    setDrag({ from: d.from, over: d.from, dx: 0, step: d.step });
  };

  const end = (commit: boolean) => {
    const d = live.current;
    live.current = undefined;
    if (!d) return;
    window.clearTimeout(d.timer);
    if (!d.active) return;
    suppressClick.current = true;
    setSettling(true);
    setDrag(undefined);
    if (commit && d.over !== d.from) onReorder(d.from, d.over);
    requestAnimationFrame(() => requestAnimationFrame(() => setSettling(false)));
  };

  const handlers = (i: number) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || total < 2) return;
      const items = [...(strip.current?.querySelectorAll<HTMLElement>("[data-thumb]") ?? [])];
      const centers = items.map((el) => el.offsetLeft + el.offsetWidth / 2);
      const step = (centers[1] ?? 0) - (centers[0] ?? 0);
      live.current = { from: i, over: i, dx: 0, step, active: false, x: event.clientX, y: event.clientY, centers, pointer: event.pointerId, target: event.currentTarget };
      if (event.pointerType !== "mouse") live.current.timer = window.setTimeout(activate, 260);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const d = live.current;
      if (!d) return;
      const dx = event.clientX - d.x;
      if (!d.active) {
        const moved = Math.hypot(dx, event.clientY - d.y);
        if (event.pointerType === "mouse" && moved > 5) activate();
        else if (event.pointerType !== "mouse" && moved > 8) return end(false);
        if (!d.active) return;
      }
      const center = d.centers[d.from]! + dx;
      let over = 0;
      d.centers.forEach((c, k) => {
        if (Math.abs(c - center) < Math.abs(d.centers[over]! - center)) over = k;
      });
      d.dx = dx;
      d.over = over;
      setDrag({ from: d.from, over, dx, step: d.step });
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
    onClickCapture: (event: MouseEvent) => {
      if (!suppressClick.current) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (!event.altKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
      event.preventDefault();
      event.stopPropagation();
      const to = i + (event.key === "ArrowLeft" ? -1 : 1);
      if (to >= 0 && to < total) onReorder(i, to);
    },
  });

  const offset = (i: number) => {
    if (!drag) return 0;
    if (i === drag.from) return drag.dx;
    if (drag.from < drag.over && i > drag.from && i <= drag.over) return -drag.step;
    if (drag.over < drag.from && i >= drag.over && i < drag.from) return drag.step;
    return 0;
  };

  return { drag, settling, handlers, offset };
}

export function Stage({ carousel, index, direction, onSelect, onAdd, onReorder, warned, notices, corner }: Props) {
  const { width, height } = FORMATS[carousel.format];
  const total = carousel.slides.length;
  const strip = useRef<HTMLDivElement>(null);
  const reorder = useReorder(strip, total, onReorder);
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
      {notices.length > 0 && (
        <div className="flex justify-center px-4 pb-2.5">
          <span role="status" title={notices.join("\n")} className="inline-flex max-w-full animate-pop items-center gap-2 rounded-full bg-accent/20 py-1.5 pr-3.5 pl-3 text-[12px] leading-tight text-ink ring-1 ring-accent-strong/25 dark:bg-accent/15">
            <span className="size-1.5 shrink-0 rounded-full bg-accent-strong" />
            <span className="line-clamp-2">{notices[0]}</span>
            {notices.length > 1 && <span className="shrink-0 text-soft">+{notices.length - 1}</span>}
          </span>
        </div>
      )}
      <div className="flex justify-center px-3 pb-3 sm:pb-4">
        <div ref={strip} className="flex max-w-full gap-3 overflow-x-auto rounded-[24px] bg-chip px-3.5 pt-3.5 pb-2.5 [scrollbar-width:none]" aria-label="Todos os slides. Arraste para reordenar.">
          {carousel.slides.map((s, i) => {
            const dragging = reorder.drag?.from === i;
            return (
            <button
              key={s.id}
              data-thumb
              type="button"
              onClick={() => onSelect(i)}
              {...reorder.handlers(i)}
              aria-label={`Abrir slide ${i + 1}`}
              aria-current={i === index}
              aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
              title="Arraste para reordenar (⌥←/→)"
              className={cx(
                "group relative flex w-12 shrink-0 animate-[fade_240ms_var(--ease-out)_both] touch-pan-x flex-col items-center gap-1.5 select-none focus-visible:outline-none [-webkit-touch-callout:none] sm:w-14",
                dragging ? "z-10 cursor-grabbing" : "cursor-pointer",
                !dragging && !reorder.settling && "transition-transform duration-200 ease-[var(--ease-out)]",
              )}
              style={{ transform: `translateX(${reorder.offset(i)}px)` }}
            >
              <span
                className={cx(
                  "pointer-events-none relative block w-full overflow-hidden rounded-[10px] transition-[transform,box-shadow,opacity] duration-200 ease-[var(--ease-spring)] group-focus-visible:ring-2 group-focus-visible:ring-ink",
                  i === index ? "scale-[1.06] ring-2 ring-accent ring-offset-2 ring-offset-chip" : "opacity-60 group-hover:opacity-100",
                  dragging && "scale-[1.14] opacity-100 shadow-[0_12px_24px_-6px_rgb(0_0_0/0.35)]",
                )}
              >
                <SlidePreview carousel={carousel} index={i} />
                {warned.has(s.id!) && <span className="absolute top-1 right-1 size-2 rounded-full bg-accent-strong ring-2 ring-card" aria-label="Revisar" />}
              </span>
              <span className={cx("text-[11px] leading-none tabular-nums transition-colors", i === index ? "font-semibold text-ink" : "text-soft", dragging && "opacity-0")}>{i + 1}</span>
            </button>
            );
          })}
          <button
            type="button"
            onClick={onAdd}
            disabled={total >= 20}
            title={total >= 20 ? "Até 20 slides por carrossel" : "Novo slide (⌘↵)"}
            aria-label="Novo slide"
            className="flex w-12 shrink-0 flex-col items-center gap-1.5 text-soft transition-colors hover:text-ink disabled:opacity-40 sm:w-14"
          >
            <span className="flex w-full items-center justify-center rounded-[10px] border-2 border-dashed border-chip-hover transition-colors hover:border-ink" style={{ aspectRatio: `${width} / ${height}` }}>
              <Plus className="size-4" />
            </span>
            <span className="text-[11px] leading-none">novo</span>
          </button>
        </div>
      </div>
    </div>
  );
}
