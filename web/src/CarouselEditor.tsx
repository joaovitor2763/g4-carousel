import { useState } from "react";
import { Download, Plus } from "lucide-react";
import {
  ActionMenu,
  ColorPicker,
  Field,
  Badge,
  Button,
  Callout,
  Empty,
  Page,
  PageHeading,
  PageSkeleton,
  SegmentedControl,
  Section,
  SortableList,
  Switch,
  TextField,
  ThemeToggle,
} from "@g4ai/ds";
import type { Carousel, Slide } from "../../src/core/schema.ts";
import { exportUrl } from "./api";
import { ImagePicker } from "./ImagePicker";
import { SlideFields } from "./SlideFields";
import { SlidePreview } from "./SlidePreview";
import { useCarousel, type SaveState } from "./useCarousel";

const ACCENTS = ["#FFD60A", "#FF9F0A", "#30D158", "#0A84FF", "#BF5AF2", "#FF375F"];

const SAVE_LABEL: Record<SaveState, string> = { idle: "", saving: "Salvando…", saved: "Salvo", error: "Não salvou" };

function nextId(slides: Slide[]) {
  const used = new Set(slides.map((s) => s.id));
  let n = slides.length + 1;
  while (used.has(`s${n}`)) n += 1;
  return `s${n}`;
}

function excerpt(slide: Slide) {
  const text = slide.text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  return text || (slide.image ? "Só imagem" : "Slide vazio");
}

export function CarouselEditor({ id }: { id: string }) {
  const { carousel, loadError, saveState, saveError, warnings, update, flush } = useCarousel(id);
  const [selected, setSelected] = useState(0);

  if (loadError) {
    return (
      <Page width="medium">
        <PageHeading title="Carrossel" crumbs={[{ label: "Carrosséis", href: "/" }]} />
        <Empty title="Não encontrei este carrossel" hint={loadError} action={<Button href="/">Ver carrosséis</Button>} />
      </Page>
    );
  }
  if (!carousel) return <PageSkeleton label="Abrindo o carrossel" anatomy="record" />;

  const index = Math.min(selected, carousel.slides.length - 1);
  const slide = carousel.slides[index]!;
  const set = (patch: Partial<Carousel>) => update((c) => ({ ...c, ...patch }));
  const setSlide = (patch: Partial<Slide>) => update((c) => ({ ...c, slides: c.slides.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
  const addSlide = () => {
    update((c) => ({ ...c, slides: [...c.slides.slice(0, index + 1), { id: nextId(c.slides), text: "", textSize: "auto", align: "center", showHeader: true }, ...c.slides.slice(index + 1)] }));
    setSelected(index + 1);
  };
  const duplicate = () => {
    update((c) => ({ ...c, slides: [...c.slides.slice(0, index + 1), { ...structuredClone(slide), id: nextId(c.slides) }, ...c.slides.slice(index + 1)] }));
    setSelected(index + 1);
  };
  const remove = () => {
    update((c) => ({ ...c, slides: c.slides.filter((_, i) => i !== index) }));
    setSelected(Math.max(0, index - 1));
  };
  const download = async (kind: "zip" | "pdf", format: Carousel["format"]) => {
    await flush();
    window.location.href = exportUrl(carousel.id!, kind, format);
  };
  const slideWarnings = warnings.filter((w) => w.slideId === slide.id);

  return (
    <Page width="full">
      <PageHeading
        title={carousel.title}
        crumbs={[{ label: "Carrosséis", href: "/" }]}
        actions={
          <div className="flex items-center gap-2">
            {saveState !== "idle" && <span className={`text-caption ${saveState === "error" ? "text-rose" : "text-muted"}`}>{SAVE_LABEL[saveState]}</span>}
            <ThemeToggle compact />
            <ActionMenu
              variant="primary"
              label="Exportar"
              trigger={
                <>
                  <Download /> Exportar
                </>
              }
              actions={[
                { label: "PNGs 4:5 (Instagram)", onSelect: () => void download("zip", "portrait") },
                { label: "PNGs 1:1 (quadrado)", onSelect: () => void download("zip", "square") },
                { label: "PDF (LinkedIn)", onSelect: () => void download("pdf", carousel.format), separator: true },
              ]}
            />
          </div>
        }
      />
      {saveError && (
        <div className="mt-4">
          <Callout tone="bad" title="A última mudança não foi salva">
            {saveError}
          </Callout>
        </div>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(320px,400px)_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Carrossel">
            <div className="flex flex-col gap-4">
              <TextField label="Nome do carrossel" value={carousel.title} onChange={(title) => set({ title })} />
              <Field label="Estilo">
                <SegmentedControl
                  label="Estilo"
                  value={carousel.style}
                  onChange={(style) => set({ style })}
                  options={[
                    { value: "post", label: "Post com perfil" },
                    { value: "notes", label: "Nota de celular" },
                  ]}
                />
              </Field>
              <Field label="Formato">
                <SegmentedControl
                  label="Formato"
                  value={carousel.format}
                  onChange={(format) => set({ format })}
                  options={[
                    { value: "portrait", label: "4:5" },
                    { value: "tall", label: "3:4" },
                    { value: "square", label: "1:1" },
                  ]}
                />
              </Field>
              <Field label="Tema do slide">
                <SegmentedControl
                  label="Tema do slide"
                  value={carousel.theme}
                  onChange={(theme) => set({ theme })}
                  options={[
                    { value: "light", label: "Claro" },
                    { value: "dark", label: "Escuro" },
                  ]}
                />
              </Field>
              <ColorPicker label="Cor de destaque" value={carousel.accent} onChange={(accent) => set({ accent: accent.toUpperCase() })} swatches={ACCENTS} hint="Usada em ==destaque== e no número das seções" />
            </div>
          </Section>
          {carousel.style === "notes" ? (
            <Section title="Nota">
              <div className="flex flex-col gap-4">
                <TextField label="Data" optional value={carousel.notes.date} onChange={(date) => set({ notes: { ...carousel.notes, date } })} placeholder="4 de dezembro de 2026 às 7:12" />
                <Switch label="Barra de status" checked={carousel.notes.statusBar} onCheckedChange={(statusBar) => set({ notes: { ...carousel.notes, statusBar } })} />
                {carousel.notes.statusBar && <TextField label="Hora" value={carousel.notes.time} onChange={(time) => set({ notes: { ...carousel.notes, time } })} maxLength={8} />}
                <Switch label="Botões e barra de ferramentas" checked={carousel.notes.controls} onCheckedChange={(controls) => set({ notes: { ...carousel.notes, controls } })} />
                <Switch label="Número da página (1/4)" checked={carousel.pageNumber} onCheckedChange={(pageNumber) => set({ pageNumber })} />
              </div>
            </Section>
          ) : (
            <>
            <Section title="Perfil">
              <div className="flex flex-col gap-4">
                <TextField label="Nome" value={carousel.profile.name} onChange={(name) => set({ profile: { ...carousel.profile, name } })} />
                <TextField label="Usuário" prefix="@" value={carousel.profile.handle} onChange={(handle) => set({ profile: { ...carousel.profile, handle: handle.replace(/^@/, "") } })} />
                <ImagePicker label="Foto do perfil" round value={carousel.profile.avatar} onChange={(avatar) => set({ profile: { ...carousel.profile, avatar } })} />
                <Switch label="Conta verificada" checked={carousel.profile.verified} onCheckedChange={(verified) => set({ profile: { ...carousel.profile, verified } })} />
              </div>
            </Section>
            <Section title="O que aparece">
              <div className="flex flex-col gap-3">
                <Switch label="Foto" checked={carousel.header.avatar} onCheckedChange={(avatar) => set({ header: { ...carousel.header, avatar } })} />
                <Switch label="Nome" checked={carousel.header.name} onCheckedChange={(name) => set({ header: { ...carousel.header, name } })} />
                <Switch label="Usuário" checked={carousel.header.handle} onCheckedChange={(handle) => set({ header: { ...carousel.header, handle } })} />
                <Switch label="Selo de verificado" checked={carousel.header.verified} onCheckedChange={(verified) => set({ header: { ...carousel.header, verified } })} />
                <Switch label="Número da página (1/6)" checked={carousel.pageNumber} onCheckedChange={(pageNumber) => set({ pageNumber })} />
              </div>
            </Section>
            </>
          )}
          <Section
            title="Slides"
            action={
              <Button variant="ghost" size="sm" onClick={addSlide} disabled={carousel.slides.length >= 20} disabledReason="Até 20 slides por carrossel">
                <Plus /> Novo slide
              </Button>
            }
          >
            <SortableList
              label="Ordem dos slides"
              items={carousel.slides}
              getKey={(s) => s.id!}
              getLabel={(s) => excerpt(s)}
              onReorder={(slides) => {
                update((c) => ({ ...c, slides }));
                setSelected(slides.findIndex((s) => s.id === slide.id));
              }}
              renderItem={(s, { index: i }) => (
                <button
                  type="button"
                  onClick={() => setSelected(i)}
                  aria-current={i === index}
                  className={`flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left ${i === index ? "bg-soft text-ink" : "text-ink-soft hover:bg-soft"}`}
                >
                  <span className="w-5 shrink-0 text-caption tabular-nums text-muted">{i + 1}</span>
                  <span className="truncate text-control">{excerpt(s)}</span>
                  {warnings.some((w) => w.slideId === s.id) && <Badge tone="warn">Revisar</Badge>}
                </button>
              )}
            />
          </Section>
          <SlideFields style={carousel.style} slide={slide} position={index + 1} total={carousel.slides.length} onChange={setSlide} onDuplicate={duplicate} onRemove={remove} />
        </div>
        <div className="order-first flex min-w-0 flex-col gap-4 lg:order-none lg:sticky lg:top-4 lg:self-start">
          {slideWarnings.map((w) => (
            <Callout key={w.message} tone="warn" title={`Slide ${index + 1}`}>
              {w.message}
            </Callout>
          ))}
          <SlidePreview carousel={carousel} index={index} className="mx-auto w-full max-w-[560px]" />
          <div className="flex gap-3 overflow-x-auto pb-2" aria-label="Todos os slides">
            {carousel.slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelected(i)}
                aria-label={`Abrir slide ${i + 1}`}
                aria-current={i === index}
                className={`w-24 shrink-0 rounded-lg outline-offset-2 ${i === index ? "outline-2 outline-primary" : ""}`}
              >
                <SlidePreview carousel={carousel} index={i} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </Page>
  );
}
