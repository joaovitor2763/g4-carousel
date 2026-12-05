import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Download, FileText, Image as ImageIcon, NotebookPen, Palette, PenLine, Smartphone, Type, UserRound } from "lucide-react";
import { FORMATS } from "../../src/core/formats.ts";
import type { Carousel, Slide } from "../../src/core/schema.ts";
import { exportUrl } from "./api";
import { FeedPanel, FORMAT_OPTIONS, NoteTab, ProfileTab, StyleTab } from "./EditorPanels";
import { FeedSimulator, type DeviceTheme, type Platform } from "./FeedSimulator";
import { Shell } from "./Shell";
import { SlideFields } from "./SlideFields";
import { Stage } from "./Stage";
import { withTransition } from "./transitions";
import { useCarousel, type SaveState } from "./useCarousel";
import { cx, Menu, notify, Notice, Segmented } from "./ui";

type Tab = "slide" | "style" | "extra";
type View = "edit" | "feed";

function nextId(slides: Slide[]) {
  const used = new Set(slides.map((s) => s.id));
  let n = slides.length + 1;
  while (used.has(`s${n}`)) n += 1;
  return `s${n}`;
}

function sectionCount(slides: Slide[], upTo: number) {
  return slides.slice(0, upTo + 1).reduce((count, slide) => count + (slide.text.match(/^##\s+\d+/gm)?.length ?? 0), 0);
}

function SaveStatus({ state }: { state: SaveState }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (state === "idle") return;
    setVisible(true);
    if (state !== "saved") return;
    const timer = window.setTimeout(() => setVisible(false), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);
  return (
    <span className="hidden w-[92px] shrink-0 sm:block" aria-live="polite">
      <span
        key={state}
        className={cx(
          "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-opacity duration-500",
          visible ? "opacity-100" : "opacity-0",
          state === "error" ? "animate-shake bg-rose-500/12 text-rose-600 dark:text-rose-300" : state === "saved" ? "animate-[fade_600ms_ease-out] bg-accent/30 text-ink" : "bg-chip text-soft",
        )}
      >
        {state === "saving" && <span className="size-1.5 animate-pulse rounded-full bg-accent-strong" />}
        {state === "saved" && <Check className="size-3.5" />}
        {state === "saving" ? "Salvando" : state === "saved" ? "Salvo" : state === "error" ? "Não salvou" : ""}
      </span>
    </span>
  );
}

function typing(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

export function CarouselEditor({ id }: { id: string }) {
  const { carousel, loadError, saveState, saveError, warnings, update, flush } = useCarousel(id);
  const [selected, setSelected] = useState(0);
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  const [tab, setTab] = useState<Tab>("slide");
  const [view, setView] = useState<View>("edit");
  const [platform, setPlatform] = useState<Platform>("instagram");
  const [deviceTheme, setDeviceTheme] = useState<DeviceTheme>(() => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"));
  const [busy, setBusy] = useState<string | undefined>();
  const actions = useRef<{ select: (i: number) => void; duplicate: () => void; add: () => void }>(undefined);

  useEffect(() => {
    sessionStorage.setItem("last-carousel", id);
    const onKey = (event: KeyboardEvent) => {
      const a = actions.current;
      if (!a) return;
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void flush();
      } else if (mod && event.key.toLowerCase() === "d") {
        event.preventDefault();
        a.duplicate();
      } else if (mod && event.key === "Enter") {
        event.preventDefault();
        a.add();
      } else if (!mod && !typing(event.target) && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        a.select(selected + (event.key === "ArrowRight" ? 1 : -1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [id, flush, selected]);

  if (loadError) {
    return (
      <Shell>
        <div className="mx-auto flex max-w-md flex-col items-start gap-4 pt-20">
          <h1 className="text-[32px] font-medium tracking-tight text-ink">Não encontrei este carrossel</h1>
          <p className="text-soft">{loadError}</p>
          <a href="/" className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-frame">
            Ver carrosséis
          </a>
        </div>
      </Shell>
    );
  }
  if (!carousel) {
    return (
      <Shell>
        <div className="grid gap-4 pt-2 lg:grid-cols-[minmax(0,1fr)_420px]" aria-busy="true" aria-label="Abrindo o carrossel">
          <div className="h-[46dvh] animate-pulse rounded-[32px] bg-card lg:h-[calc(100dvh-124px)]" />
          <div className="h-[60dvh] animate-pulse rounded-[28px] bg-card/70" />
        </div>
      </Shell>
    );
  }

  const total = carousel.slides.length;
  const index = Math.min(selected, total - 1);
  const slide = carousel.slides[index]!;
  const select = (to: number) => {
    const next = Math.min(Math.max(to, 0), total - 1);
    if (next === index) return;
    setDirection(next > index ? 1 : -1);
    setSelected(next);
  };
  const set = (patch: Partial<Carousel>) => update((c) => ({ ...c, ...patch }));
  const setSlide = (patch: Partial<Slide>) => update((c) => ({ ...c, slides: c.slides.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
  const insert = (make: (c: Carousel) => Slide) => {
    if (total >= 20) return notify("Até 20 slides por carrossel.");
    update((c) => ({ ...c, slides: [...c.slides.slice(0, index + 1), make(c), ...c.slides.slice(index + 1)] }));
    setDirection(1);
    setSelected(index + 1);
    setTab("slide");
  };
  const addSlide = () => insert((c) => ({ id: nextId(c.slides), text: "", textSize: "auto", align: c.style === "notes" ? "top" : "center", showHeader: true }));
  const duplicate = () => insert((c) => ({ ...structuredClone(slide), id: nextId(c.slides) }));
  const remove = () => {
    const removed = slide;
    const at = index;
    update((c) => ({ ...c, slides: c.slides.filter((s) => s.id !== removed.id) }));
    setDirection(-1);
    setSelected(Math.max(0, at - 1));
    notify(`Slide ${at + 1} removido`, {
      label: "Desfazer",
      run: () => {
        update((c) => ({ ...c, slides: [...c.slides.slice(0, at), removed, ...c.slides.slice(at)] }));
        setSelected(at);
      },
    });
  };
  const move = (delta: -1 | 1) => {
    const to = index + delta;
    update((c) => {
      const slides = [...c.slides];
      [slides[index], slides[to]] = [slides[to]!, slides[index]!];
      return { ...c, slides };
    });
    setDirection(delta);
    setSelected(to);
  };
  const reorder = (from: number, to: number) => {
    const selectedId = slide.id;
    update((c) => {
      const slides = [...c.slides];
      const [moved] = slides.splice(from, 1);
      slides.splice(to, 0, moved!);
      return { ...c, slides };
    });
    const order = [...carousel.slides];
    const [moved] = order.splice(from, 1);
    order.splice(to, 0, moved!);
    setDirection(0);
    setSelected(order.findIndex((s) => s.id === selectedId));
  };
  actions.current = { select, duplicate, add: addSlide };

  const download = async (kind: "zip" | "pdf", format: Carousel["format"]) => {
    setBusy(kind === "pdf" ? "Gerando PDF…" : `Gerando ${total} PNGs…`);
    try {
      await flush();
      const response = await fetch(exportUrl(carousel.id!, kind, format));
      if (!response.ok) throw new Error(((await response.json().catch(() => ({}))) as { error?: string }).error ?? "Não consegui exportar");
      const name = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? `carrossel.${kind}`;
      const url = URL.createObjectURL(await response.blob());
      const link = Object.assign(document.createElement("a"), { href: url, download: name });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      notify(`${name} baixado`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não consegui exportar");
    } finally {
      setBusy(undefined);
    }
  };

  const warned = new Set(warnings.map((w) => w.slideId));
  const slideWarnings = warnings.filter((w) => w.slideId === slide.id || w.slide === 0);
  const notes = carousel.style === "notes";
  const switchView = (next: View) => withTransition(() => setView(next));
  const viewSwitch = (
    <div className="w-[172px] sm:w-[200px]">
      <Segmented
        label="Modo"
        hideLabel
        size="sm"
        value={view}
        onChange={switchView}
        options={[
          { value: "edit", label: "Slide", icon: <PenLine /> },
          { value: "feed", label: "Feed", icon: <Smartphone /> },
        ]}
      />
    </div>
  );

  return (
    <Shell
      compact
      nav={
        <>
          <a href="/" aria-label="Voltar aos carrosséis" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-chip text-ink transition-[background-color,transform] duration-150 hover:bg-chip-hover active:scale-95 focus-visible:outline-2 focus-visible:outline-ink">
            <ArrowLeft className="size-[18px]" />
          </a>
          <label className="group relative flex min-w-0 flex-1 items-center sm:max-w-[420px]">
            <input
              aria-label="Nome do carrossel"
              value={carousel.title}
              onChange={(event) => set({ title: event.target.value })}
              maxLength={120}
              className="h-11 w-full min-w-0 truncate rounded-full bg-transparent pr-9 pl-3 text-[16px] font-medium tracking-tight text-ink outline-none transition-colors hover:bg-chip focus:bg-chip sm:text-[17px]"
            />
            <PenLine className="pointer-events-none absolute right-3 size-3.5 text-soft opacity-0 transition-opacity group-hover:opacity-100" />
          </label>
          <SaveStatus state={saveState} />
        </>
      }
      actions={
        <Menu
          label="Exportar"
          icon={<Download />}
          busy={busy}
          items={[
            ...FORMAT_OPTIONS.map(({ value, label, hint }) => {
              const { width, height } = FORMATS[value];
              return { label: `PNGs ${label}`, hint: `${hint} · ${width}×${height}`, tag: value === carousel.format ? "atual" : undefined, icon: <ImageIcon />, onSelect: () => void download("zip", value) };
            }),
            { label: "PDF", hint: "LinkedIn · um slide por página", icon: <FileText />, onSelect: () => void download("pdf", carousel.format) },
          ]}
        />
      }
    >
      <div className="grid gap-4 pt-1 lg:grid-cols-[minmax(0,1fr)_420px] lg:pt-2">
        <div className="flex min-w-0 flex-col gap-3">
          {saveError && <Notice tone="bad">A última mudança não foi salva. {saveError}</Notice>}
          {view === "edit" ? (
            <Stage carousel={carousel} index={index} direction={direction} onSelect={select} onAdd={addSlide} onReorder={reorder} warned={warned} corner={viewSwitch} />
          ) : (
            <div className="relative flex flex-col overflow-hidden rounded-[32px] bg-chip max-lg:min-h-[640px] lg:sticky lg:top-[92px] lg:h-[calc(100dvh-124px)]" style={{ viewTransitionName: "stage" }}>
              <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
                {viewSwitch}
                <span className="text-xs text-soft max-sm:hidden">Simulação. A aparência real pode variar.</span>
              </div>
              <div className={cx("flex min-h-0 flex-1 justify-center overflow-y-auto p-3 [scrollbar-width:thin] sm:p-6", platform === "x" ? "items-start" : "items-center")}>
                <FeedSimulator carousel={carousel} index={index} onIndex={select} platform={platform} theme={deviceTheme} />
              </div>
            </div>
          )}
          {view === "edit" &&
            slideWarnings.map((w) => (
              <Notice key={w.message}>{w.message}</Notice>
            ))}
        </div>
        {view === "feed" ? (
          <div className="flex min-w-0 animate-[fade_200ms_ease-out_both] flex-col gap-3">
            <FeedPanel carousel={carousel} set={set} platform={platform} setPlatform={setPlatform} theme={deviceTheme} setTheme={setDeviceTheme} />
          </div>
        ) : (
          <div className="flex min-w-0 flex-col gap-3">
            <Segmented
              label="Painel"
              hideLabel
              value={tab}
              onChange={setTab}
              options={[
                { value: "slide", label: "Texto", icon: <Type /> },
                { value: "style", label: "Visual", icon: <Palette /> },
                { value: "extra", label: notes ? "Nota" : "Perfil", icon: notes ? <NotebookPen /> : <UserRound /> },
              ]}
            />
            <div key={tab} className="flex animate-[fade_200ms_var(--ease-out)_both] flex-col gap-3">
              {tab === "slide" && (
                <SlideFields
                  style={carousel.style}
                  slide={slide}
                  position={index + 1}
                  total={total}
                  nextSection={sectionCount(carousel.slides, index) + 1}
                  onChange={setSlide}
                  onDuplicate={duplicate}
                  onRemove={remove}
                  onMove={move}
                />
              )}
              {tab === "style" && <StyleTab carousel={carousel} set={set} />}
              {tab === "extra" && (notes ? <NoteTab carousel={carousel} set={set} /> : <ProfileTab carousel={carousel} set={set} />)}
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
