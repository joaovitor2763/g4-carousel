import { useEffect, useRef, useState, type ReactNode } from "react";
import { BadgeCheck, BarChart2, Bookmark, ChevronLeft, ChevronRight, Heart, MessageCircle, MoreHorizontal, Repeat2, Send, Share, UserRound } from "lucide-react";
import { FORMATS } from "../../src/core/formats.ts";
import type { Carousel } from "../../src/core/schema.ts";
import { assetUrl } from "./api";
import { SlidePreview } from "./SlidePreview";
import { cx } from "./ui";

export type Platform = "instagram" | "x";
export type DeviceTheme = "light" | "dark";

const X_MAX_IMAGES = 4;

const THEMES = {
  light: { bg: "#ffffff", text: "#0f1419", muted: "#536471", line: "#eff3f4", link: "#1d9bf0", igLink: "#00376b", chip: "#efefef" },
  dark: { bg: "#000000", text: "#e7e9ea", muted: "#71767b", line: "#2f3336", link: "#1d9bf0", igLink: "#e0f1ff", chip: "#262626" },
};

type Colors = (typeof THEMES)["light"];

function Avatar({ carousel, size, ring }: { carousel: Carousel; size: number; ring?: boolean }) {
  const { avatar, name, handle } = carousel.profile;
  const initials = (name || handle)
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const inner = avatar ? (
    <img src={assetUrl(avatar)} alt="" className="size-full rounded-full object-cover" />
  ) : !initials ? (
    <span className="flex size-full items-center justify-center rounded-full bg-[#cfd9de] text-white">
      <UserRound style={{ width: size * 0.55, height: size * 0.55 }} strokeWidth={2.4} />
    </span>
  ) : (
    <span className="flex size-full items-center justify-center rounded-full bg-[#d9d9d6] font-semibold text-[#3a3a3a]" style={{ fontSize: size * 0.36 }}>
      {initials}
    </span>
  );
  return (
    <span className={cx("block shrink-0 rounded-full", ring && "bg-[conic-gradient(from_200deg,#f7d64a,#ff6b3d,#d6249f,#285aeb,#f7d64a)] p-[2px]")} style={{ width: size, height: size }}>
      <span className={cx("block size-full rounded-full", ring && "bg-[var(--feed-bg)] p-[2px]")}>{inner}</span>
    </span>
  );
}

function Caption({ text, colors, link, prefix }: { text: string; colors: Colors; link: string; prefix?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 125 || text.split("\n").length > 2;
  const shown = open || !long ? text : text.slice(0, 110).split("\n").slice(0, 2).join("\n").trimEnd();
  const parts = shown.split(/(#[\p{L}\d_]+|@[\w.]+)/u);
  return (
    <p className="text-[14px] leading-[1.35] whitespace-pre-wrap" style={{ color: colors.text }}>
      {prefix}
      {parts.map((part, i) => (/^[#@]/.test(part) ? <span key={i} style={{ color: link }}>{part}</span> : part))}
      {long && !open && (
        <button type="button" onClick={() => setOpen(true)} className="ml-1" style={{ color: colors.muted }}>
          … mais
        </button>
      )}
    </p>
  );
}

function InstagramPost({ carousel, index, onIndex, colors }: { carousel: Carousel; index: number; onIndex: (index: number) => void; colors: Colors }) {
  const track = useRef<HTMLDivElement>(null);
  const total = carousel.slides.length;
  const { width, height } = FORMATS[carousel.format];
  const handle = carousel.profile.handle || "seuusuario";
  const [counter, setCounter] = useState(true);
  useEffect(() => {
    setCounter(true);
    const timer = window.setTimeout(() => setCounter(false), 2000);
    return () => window.clearTimeout(timer);
  }, [index]);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const target = index * el.clientWidth;
    if (Math.abs(el.scrollLeft - target) > 2) el.scrollTo({ left: target, behavior: "smooth" });
  }, [index]);

  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    if (next !== index && Math.abs(el.scrollLeft - next * el.clientWidth) < 4) onIndex(next);
  };

  return (
    <article style={{ color: colors.text }}>
      <header className="flex items-center gap-2.5 px-3 py-2.5">
        <Avatar carousel={carousel} size={34} ring />
        <span className="flex min-w-0 flex-1 items-center gap-1 text-[14px] font-semibold">
          <span className="truncate">{handle}</span>
          {carousel.profile.verified && <BadgeCheck className="size-3.5 shrink-0 fill-[#0095f6] text-white" />}
        </span>
        <MoreHorizontal className="size-5" />
      </header>
      <div className="group relative">
        <div ref={track} onScroll={onScroll} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ aspectRatio: `${width} / ${height}` }}>
          {carousel.slides.map((slide, i) => (
            <div key={slide.id} className="w-full shrink-0 snap-center">
              <SlidePreview carousel={carousel} index={i} />
            </div>
          ))}
        </div>
        {total > 1 && (
          <span className={cx("absolute top-3 right-3 rounded-full bg-black/65 px-2 py-0.5 text-[12px] font-medium text-white tabular-nums transition-opacity duration-500", counter ? "opacity-100" : "opacity-0")}>
            {index + 1}/{total}
          </span>
        )}
        {index > 0 && (
          <button type="button" aria-label="Slide anterior" onClick={() => onIndex(index - 1)} className="absolute top-1/2 left-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-black opacity-0 shadow transition group-hover:opacity-100 focus-visible:opacity-100">
            <ChevronLeft className="size-4" />
          </button>
        )}
        {index < total - 1 && (
          <button type="button" aria-label="Próximo slide" onClick={() => onIndex(index + 1)} className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-black opacity-0 shadow transition group-hover:opacity-100 focus-visible:opacity-100">
            <ChevronRight className="size-4" />
          </button>
        )}
      </div>
      <div className="relative flex items-center px-3 pt-2.5 pb-1.5">
        <div className="flex items-center gap-4">
          <Heart className="size-6" />
          <MessageCircle className="size-6 -scale-x-100" />
          <Send className="size-[22px]" />
        </div>
        {total > 1 && (
          <Dots total={total} index={index} colors={colors} />
        )}
        <Bookmark className="ml-auto size-6" />
      </div>
      <div className="flex flex-col gap-1 px-3 pb-4">
        <span className="text-[14px] font-semibold">1.284 curtidas</span>
        <Caption
          text={carousel.caption || "Escreva a legenda ao lado para ver como ela fica aqui."}
          colors={colors}
          link={colors.igLink}
          prefix={<span className="mr-1 font-semibold">{handle}</span>}
        />
        <span className="text-[14px]" style={{ color: colors.muted }}>
          Ver todos os 48 comentários
        </span>
        <span className="text-[11px]" style={{ color: colors.muted }}>
          Há 2 horas
        </span>
      </div>
    </article>
  );
}

function Dots({ total, index, colors }: { total: number; index: number; colors: Colors }) {
  const first = Math.min(Math.max(index - 2, 0), Math.max(total - 5, 0));
  return (
    <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-1" aria-hidden>
      {Array.from({ length: Math.min(total, 5) }, (_, n) => {
        const i = first + n;
        const edge = total > 5 && ((n === 0 && first > 0) || (n === 4 && first + 5 < total));
        return (
          <span
            key={i}
            className="rounded-full transition-all duration-200"
            style={{ width: edge ? 4 : 6, height: edge ? 4 : 6, background: i === index ? "#0095f6" : colors.muted, opacity: i === index ? 1 : 0.45 }}
          />
        );
      })}
    </div>
  );
}

function XMedia({ carousel, onIndex }: { carousel: Carousel; onIndex: (index: number) => void }) {
  const count = Math.min(carousel.slides.length, X_MAX_IMAGES);
  const { width, height } = FORMATS[carousel.format];
  const cell = (i: number, className = "") => (
    <button key={carousel.slides[i]!.id} type="button" onClick={() => onIndex(i)} aria-label={`Abrir slide ${i + 1}`} className={cx("relative min-h-0 overflow-hidden", className)}>
      <SlidePreview carousel={carousel} index={i} fill cover />
    </button>
  );
  if (count === 1) {
    return (
      <button type="button" onClick={() => onIndex(0)} aria-label="Abrir slide 1" className="block w-full overflow-hidden rounded-2xl border border-[var(--feed-line)]" style={{ aspectRatio: `${width} / ${Math.min(height, width * 1.25)}` }}>
        <span className="relative block size-full">
          <SlidePreview carousel={carousel} index={0} fill cover />
        </span>
      </button>
    );
  }
  return (
    <div className="grid aspect-[16/9] grid-cols-2 gap-0.5 overflow-hidden rounded-2xl border border-[var(--feed-line)]" style={{ gridTemplateRows: count > 2 ? "1fr 1fr" : "1fr" }}>
      {count === 3 ? (
        <>
          {cell(0, "row-span-2")}
          {cell(1)}
          {cell(2)}
        </>
      ) : (
        Array.from({ length: count }, (_, i) => cell(i))
      )}
    </div>
  );
}

function XPost({ carousel, onIndex, colors }: { carousel: Carousel; onIndex: (index: number) => void; colors: Colors }) {
  const { name, handle, verified } = carousel.profile;
  const actions: [ReactNode, string][] = [
    [<MessageCircle key="r" className="size-[18px]" />, "48"],
    [<Repeat2 key="t" className="size-[18px]" />, "112"],
    [<Heart key="l" className="size-[18px]" />, "1,2 mil"],
    [<BarChart2 key="v" className="size-[18px]" />, "38 mil"],
  ];
  return (
    <article className="flex gap-2.5 border-b px-3 pt-3 pb-2" style={{ borderColor: colors.line, color: colors.text }}>
      <Avatar carousel={carousel} size={40} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 items-center gap-1 text-[15px]">
          <span className="truncate font-bold">{name || "Seu nome"}</span>
          {verified && <BadgeCheck className="size-[18px] shrink-0 fill-[#1d9bf0] text-white" />}
          <span className="truncate" style={{ color: colors.muted }}>
            @{handle || "seuusuario"} · 2 h
          </span>
          <MoreHorizontal className="ml-auto size-[18px] shrink-0" style={{ color: colors.muted }} />
        </div>
        {carousel.caption && <Caption text={carousel.caption} colors={colors} link={colors.link} />}
        <XMedia carousel={carousel} onIndex={onIndex} />
        <div className="flex items-center justify-between pt-1 pr-2 text-[13px]" style={{ color: colors.muted }}>
          {actions.map(([icon, count]) => (
            <span key={count} className="flex items-center gap-1">
              {icon}
              {count}
            </span>
          ))}
          <span className="flex items-center gap-3">
            <Bookmark className="size-[18px]" />
            <Share className="size-[18px]" />
          </span>
        </div>
      </div>
    </article>
  );
}

function GhostPost({ colors, lines }: { colors: Colors; lines?: boolean }) {
  if (lines) {
    return (
      <div className="flex gap-2.5 px-3 pt-3 pb-5 opacity-70" aria-hidden>
        <span className="size-10 shrink-0 rounded-full" style={{ background: colors.chip }} />
        <span className="flex flex-1 flex-col gap-2 pt-1">
          <span className="h-2.5 w-32 rounded-full" style={{ background: colors.chip }} />
          <span className="h-2.5 w-[85%] rounded-full" style={{ background: colors.chip }} />
          <span className="h-2.5 w-[60%] rounded-full" style={{ background: colors.chip }} />
        </span>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5 px-3 py-4 opacity-60" aria-hidden>
      <div className="flex items-center gap-2.5">
        <span className="size-8 rounded-full" style={{ background: colors.chip }} />
        <span className="h-2.5 w-28 rounded-full" style={{ background: colors.chip }} />
      </div>
      <span className="aspect-square w-full rounded-md" style={{ background: colors.chip }} />
    </div>
  );
}

export function FeedSimulator({ carousel, index, onIndex, platform, theme }: { carousel: Carousel; index: number; onIndex: (index: number) => void; platform: Platform; theme: DeviceTheme }) {
  const colors = THEMES[theme];
  const vars = { background: colors.bg, ["--feed-bg" as string]: colors.bg, ["--feed-line" as string]: colors.line };
  if (platform === "x") {
    return (
      <div key="x" className="my-auto w-full max-w-[560px] animate-[fade_240ms_var(--ease-out)_both] overflow-hidden rounded-[24px] shadow-float ring-1 ring-black/5 dark:ring-white/8" style={vars}>
        <div className="grid grid-cols-2 border-b text-[15px]" style={{ borderColor: colors.line }}>
          <span className="flex justify-center pt-3.5">
            <span className="flex flex-col items-center gap-3 font-bold" style={{ color: colors.text }}>
              Para você
              <span className="h-1 w-full rounded-full bg-[#1d9bf0]" />
            </span>
          </span>
          <span className="flex justify-center pt-3.5 font-medium" style={{ color: colors.muted }}>
            Seguindo
          </span>
        </div>
        <XPost carousel={carousel} onIndex={onIndex} colors={colors} />
        <GhostPost colors={colors} lines />
      </div>
    );
  }
  return (
    <div className="relative flex size-full items-center justify-center [container-type:size] max-sm:[container-type:normal]">
      <div
        key="instagram"
        className="relative flex w-[min(380px,100cqw,calc(100cqh*0.5))] animate-[fade_240ms_var(--ease-out)_both] flex-col overflow-hidden rounded-[44px] shadow-float ring-[8px] ring-rim outline-1 outline-offset-[8px] outline-black/8 max-sm:w-full max-sm:rounded-[24px] max-sm:ring-0 max-sm:outline-0"
        style={{ ...vars, height: "min(760px, 100cqh)" }}
      >
        <div className="flex h-12 shrink-0 items-end justify-between px-4 pb-2" style={{ color: colors.text }}>
          <span className="text-[17px] font-semibold tracking-tight">Início</span>
          <span className="flex items-center gap-4">
            <Heart className="size-[22px]" />
            <Send className="size-[20px]" />
          </span>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain border-t [scrollbar-width:none]" style={{ borderColor: colors.line }}>
          <InstagramPost carousel={carousel} index={index} onIndex={onIndex} colors={colors} />
          <GhostPost colors={colors} />
        </div>
      </div>
    </div>
  );
}

export { X_MAX_IMAGES };
