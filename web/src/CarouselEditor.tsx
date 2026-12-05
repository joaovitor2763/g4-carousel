import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Hash,
  Image as ImageIcon,
  LayoutGrid,
  Moon,
  NotebookPen,
  PanelsTopLeft,
  Plus,
  Sun,
  UserRound,
  AtSign,
  Type,
} from "lucide-react";
import { FORMATS, type Carousel, type Slide } from "../../src/core/schema.ts";
import { exportUrl } from "./api";
import { ImagePicker } from "./ImagePicker";
import { Shell } from "./Shell";
import { SlideFields } from "./SlideFields";
import { SlidePreview } from "./SlidePreview";
import { useCarousel, type SaveState } from "./useCarousel";
import { Button, Card, cx, IconButton, Menu, Notice, Segmented, Swatches, TextInput, Toggle } from "./ui";

const ACCENTS = ["#FFD60A", "#FF9F0A", "#30D158", "#0A84FF", "#BF5AF2", "#FF375F"];

const FORMAT_OPTIONS = [
  { value: "portrait", label: "4:5", hint: "Instagram" },
  { value: "tall", label: "3:4", hint: "Retrato" },
  { value: "square", label: "1:1", hint: "Quadrado" },
] as const;

type Tab = "slide" | "style" | "extra";

function nextId(slides: Slide[]) {
  const used = new Set(slides.map((s) => s.id));
  let n = slides.length + 1;
  while (used.has(`s${n}`)) n += 1;
  return `s${n}`;
}

function SaveStatus({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  return (
    <span
      className={cx(
        "hidden h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium sm:inline-flex",
        state === "error" ? "bg-rose-500/12 text-rose-600 dark:text-rose-300" : "bg-chip text-soft",
      )}
      aria-live="polite"
    >
      {state === "saving" && <span className="size-1.5 animate-pulse rounded-full bg-accent-strong" />}
      {state === "saved" && <Check className="size-3.5" />}
      {state === "saving" ? "Salvando" : state === "saved" ? "Salvo" : "Não salvou"}
    </span>
  );
}

function Stage({ carousel, index, onSelect, onAdd, warned }: { carousel: Carousel; index: number; onSelect: (index: number) => void; onAdd: () => void; warned: Set<string> }) {
  const { width, height } = FORMATS[carousel.format];
  const total = carousel.slides.length;
  return (
    <div className="flex flex-col gap-3 lg:sticky lg:top-[84px] lg:h-[calc(100dvh-108px)]">
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-[32px] bg-chip px-5 pt-5 pb-14 sm:px-8 sm:pt-8 sm:pb-16 lg:px-16 lg:pt-10">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,var(--color-card)_0%,transparent_70%)] opacity-70" />
        <div className="relative flex size-full items-center justify-center [container-type:size] max-lg:aspect-[var(--ratio)] max-lg:[container-type:inline-size]" style={{ ["--ratio" as string]: `${width} / ${height}` }}>
          <div key={carousel.slides[index]!.id} className="animate-pop" style={{ width: `min(100cqw, calc(100cqh * ${width / height}))` }}>
            <SlidePreview carousel={carousel} index={index} className="rounded-[14px] shadow-[0_24px_60px_rgb(0_0_0/0.22)]" />
          </div>
        </div>
        <IconButton label="Slide anterior" variant="card" className="absolute top-1/2 left-3 -translate-y-1/2 sm:left-4" onClick={() => onSelect(index - 1)} disabled={index === 0}>
          <ChevronLeft />
        </IconButton>
        <IconButton label="Próximo slide" variant="card" className="absolute top-1/2 right-3 -translate-y-1/2 sm:right-4" onClick={() => onSelect(index + 1)} disabled={index === total - 1}>
          <ChevronRight />
        </IconButton>
        <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-card/90 px-3 py-1 text-xs font-medium text-ink tabular-nums shadow-soft backdrop-blur">
          {index + 1} / {total}
        </span>
      </div>
      <div className="flex gap-2.5 overflow-x-auto rounded-[28px] bg-card p-2.5 shadow-soft" aria-label="Todos os slides">
        {carousel.slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(i)}
            aria-label={`Abrir slide ${i + 1}`}
            aria-current={i === index}
            className={cx(
              "relative w-[68px] shrink-0 overflow-hidden rounded-[14px] transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
              i === index ? "ring-2 ring-ink ring-offset-2 ring-offset-card" : "opacity-70 hover:opacity-100",
            )}
          >
            <SlidePreview carousel={carousel} index={i} />
            <span className="absolute bottom-1 left-1 flex size-5 items-center justify-center rounded-full bg-card/90 text-[10px] font-semibold text-ink tabular-nums">{i + 1}</span>
            {warned.has(s.id!) && <span className="absolute top-1 right-1 size-2.5 rounded-full bg-accent-strong ring-2 ring-card" aria-label="Revisar" />}
          </button>
        ))}
        <button
          type="button"
          onClick={onAdd}
          disabled={total >= 20}
          title={total >= 20 ? "Até 20 slides por carrossel" : "Novo slide"}
          aria-label="Novo slide"
          className="flex w-[68px] shrink-0 items-center justify-center rounded-[14px] border-2 border-dashed border-chip-hover text-soft transition hover:border-ink hover:text-ink disabled:opacity-40"
          style={{ aspectRatio: `${width} / ${height}` }}
        >
          <Plus className="size-5" />
        </button>
      </div>
    </div>
  );
}

function StyleTab({ carousel, set }: { carousel: Carousel; set: (patch: Partial<Carousel>) => void }) {
  return (
    <Card title="Estilo e cores">
      <Segmented
        label="Estilo"
        value={carousel.style}
        onChange={(style) => set({ style })}
        options={[
          { value: "post", label: "Post com perfil", icon: <PanelsTopLeft /> },
          { value: "notes", label: "Nota", icon: <NotebookPen /> },
        ]}
      />
      <Segmented label="Formato" value={carousel.format} onChange={(format) => set({ format })} options={FORMAT_OPTIONS.map(({ value, label }) => ({ value, label }))} />
      <Segmented
        label="Tema do slide"
        value={carousel.theme}
        onChange={(theme) => set({ theme })}
        options={[
          { value: "light", label: "Claro", icon: <Sun /> },
          { value: "dark", label: "Escuro", icon: <Moon /> },
        ]}
      />
      <Swatches label="Cor de destaque" value={carousel.accent} onChange={(accent) => set({ accent })} colors={ACCENTS} />
    </Card>
  );
}

function ProfileTab({ carousel, set }: { carousel: Carousel; set: (patch: Partial<Carousel>) => void }) {
  const profile = carousel.profile;
  const header = carousel.header;
  return (
    <>
      <Card title="Perfil">
        <TextInput label="Nome" value={profile.name} onChange={(name) => set({ profile: { ...profile, name } })} maxLength={60} />
        <TextInput label="Usuário" prefix="@" value={profile.handle} onChange={(handle) => set({ profile: { ...profile, handle: handle.replace(/^@/, "") } })} />
        <ImagePicker label="Foto do perfil" round value={profile.avatar} onChange={(avatar) => set({ profile: { ...profile, avatar } })} />
        <Toggle icon={<BadgeCheck />} label="Conta verificada" checked={profile.verified} onChange={(verified) => set({ profile: { ...profile, verified } })} />
      </Card>
      <Card title="O que aparece">
        <div className="flex flex-col gap-2">
          <Toggle icon={<ImageIcon />} label="Foto" checked={header.avatar} onChange={(avatar) => set({ header: { ...header, avatar } })} />
          <Toggle icon={<Type />} label="Nome" checked={header.name} onChange={(name) => set({ header: { ...header, name } })} />
          <Toggle icon={<AtSign />} label="Usuário" checked={header.handle} onChange={(handle) => set({ header: { ...header, handle } })} />
          <Toggle icon={<BadgeCheck />} label="Selo de verificado" checked={header.verified} onChange={(verified) => set({ header: { ...header, verified } })} />
          <Toggle icon={<Hash />} label="Número da página" checked={carousel.pageNumber} onChange={(pageNumber) => set({ pageNumber })} />
        </div>
      </Card>
    </>
  );
}

function NoteTab({ carousel, set }: { carousel: Carousel; set: (patch: Partial<Carousel>) => void }) {
  const notes = carousel.notes;
  return (
    <Card title="Nota">
      <TextInput label="Data no topo" hint="opcional" value={notes.date} onChange={(date) => set({ notes: { ...notes, date } })} placeholder="4 de dezembro de 2026 às 7:12" maxLength={60} />
      <div className="flex flex-col gap-2">
        <Toggle icon={<LayoutGrid />} label="Botões e barra de ferramentas" checked={notes.controls} onChange={(controls) => set({ notes: { ...notes, controls } })} />
        <Toggle icon={<Hash />} label="Número da página" checked={carousel.pageNumber} onChange={(pageNumber) => set({ pageNumber })} />
      </div>
    </Card>
  );
}

export function CarouselEditor({ id }: { id: string }) {
  const { carousel, loadError, saveState, saveError, warnings, update, flush } = useCarousel(id);
  const [selected, setSelected] = useState(0);
  const [tab, setTab] = useState<Tab>("slide");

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
        <div className="grid gap-4 pt-4 lg:grid-cols-[minmax(0,1fr)_420px]" aria-busy="true" aria-label="Abrindo o carrossel">
          <div className="h-[60dvh] animate-pulse rounded-[32px] bg-chip lg:h-[calc(100dvh-108px)]" />
          <div className="h-[60dvh] animate-pulse rounded-[28px] bg-card" />
        </div>
      </Shell>
    );
  }

  const index = Math.min(selected, carousel.slides.length - 1);
  const slide = carousel.slides[index]!;
  const set = (patch: Partial<Carousel>) => update((c) => ({ ...c, ...patch }));
  const setSlide = (patch: Partial<Slide>) => update((c) => ({ ...c, slides: c.slides.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
  const insert = (make: (c: Carousel) => Slide) => {
    update((c) => ({ ...c, slides: [...c.slides.slice(0, index + 1), make(c), ...c.slides.slice(index + 1)] }));
    setSelected(index + 1);
    setTab("slide");
  };
  const addSlide = () => insert((c) => ({ id: nextId(c.slides), text: "", textSize: "auto", align: c.style === "notes" ? "top" : "center", showHeader: true }));
  const duplicate = () => insert((c) => ({ ...structuredClone(slide), id: nextId(c.slides) }));
  const remove = () => {
    update((c) => ({ ...c, slides: c.slides.filter((_, i) => i !== index) }));
    setSelected(Math.max(0, index - 1));
  };
  const move = (delta: -1 | 1) => {
    const to = index + delta;
    update((c) => {
      const slides = [...c.slides];
      [slides[index], slides[to]] = [slides[to]!, slides[index]!];
      return { ...c, slides };
    });
    setSelected(to);
  };
  const download = async (kind: "zip" | "pdf", format: Carousel["format"]) => {
    await flush();
    window.location.href = exportUrl(carousel.id!, kind, format);
  };
  const warned = new Set(warnings.map((w) => w.slideId));
  const slideWarnings = warnings.filter((w) => w.slideId === slide.id || w.slide === 0);
  const extraLabel = carousel.style === "notes" ? "Nota" : "Perfil";

  return (
    <Shell
      nav={
        <>
          <a href="/" aria-label="Voltar aos carrosséis" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-chip text-ink transition-colors hover:bg-chip-hover focus-visible:outline-2 focus-visible:outline-ink">
            <ArrowLeft className="size-[18px]" />
          </a>
          <input
            aria-label="Nome do carrossel"
            value={carousel.title}
            onChange={(event) => set({ title: event.target.value })}
            maxLength={120}
            className="h-11 min-w-0 flex-1 rounded-full bg-transparent px-3 text-[16px] font-medium tracking-tight text-ink outline-none transition-colors hover:bg-chip focus:bg-chip sm:max-w-[420px] sm:text-[17px]"
          />
          <SaveStatus state={saveState} />
        </>
      }
      actions={
        <Menu
          label="Exportar"
          icon={<Download />}
          items={[
            ...FORMAT_OPTIONS.map(({ value, label, hint }) => {
              const { width, height } = FORMATS[value];
              return { label: `PNGs ${label}`, hint: `${hint} · ${width}×${height}${value === carousel.format ? " · atual" : ""}`, icon: <ImageIcon />, onSelect: () => void download("zip", value) };
            }),
            { label: "PDF", hint: "LinkedIn · um slide por página", icon: <FileText />, onSelect: () => void download("pdf", carousel.format) },
          ]}
        />
      }
    >
      <div className="grid gap-4 pt-2 lg:grid-cols-[minmax(0,1fr)_420px] lg:pt-3">
        <div className="flex min-w-0 flex-col gap-3">
          {saveError && <Notice tone="bad">A última mudança não foi salva. {saveError}</Notice>}
          {slideWarnings.map((w) => (
            <Notice key={w.message}>{w.message}</Notice>
          ))}
          <Stage carousel={carousel} index={index} onSelect={setSelected} onAdd={addSlide} warned={warned} />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <Segmented
            label="Painel"
            hideLabel
            value={tab}
            onChange={setTab}
            options={[
              { value: "slide", label: `Slide ${index + 1}` },
              { value: "style", label: "Visual" },
              { value: "extra", label: extraLabel, icon: carousel.style === "notes" ? <NotebookPen /> : <UserRound /> },
            ]}
          />
          <div key={tab} className="animate-rise flex flex-col gap-3">
            {tab === "slide" && (
              <SlideFields style={carousel.style} slide={slide} position={index + 1} total={carousel.slides.length} onChange={setSlide} onDuplicate={duplicate} onRemove={remove} onMove={move} />
            )}
            {tab === "style" && <StyleTab carousel={carousel} set={set} />}
            {tab === "extra" && (carousel.style === "notes" ? <NoteTab carousel={carousel} set={set} /> : <ProfileTab carousel={carousel} set={set} />)}
          </div>
          <Button variant="ghost" icon={<Plus />} onClick={addSlide} disabled={carousel.slides.length >= 20} className="self-start">
            Novo slide depois deste
          </Button>
        </div>
      </div>
    </Shell>
  );
}
