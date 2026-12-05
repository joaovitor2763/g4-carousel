import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { AlignVerticalJustifyCenter, AlignVerticalJustifyStart, ArrowLeft, ArrowRight, Bold, Copy, Heading1, Heading3, Highlighter, List, Trash2, UserRound } from "lucide-react";
import type { Carousel, Slide } from "../../src/core/schema.ts";
import { ImagePicker } from "./ImagePicker";
import { Card, cx, IconButton, Segmented, TextArea, TextInput, Toggle } from "./ui";

const SIZE_OPTIONS = [
  { value: "auto", label: "Auto", title: "Automático: o maior tamanho que cabe" },
  { value: "xl", label: "Capa", title: "Capa: 84 px" },
  { value: "lg", label: "G", title: "Grande" },
  { value: "md", label: "M", title: "Médio" },
  { value: "sm", label: "P", title: "Pequeno" },
] as const;

const LINE_PREFIX = /^(#{1,3}\s+(\d+[.)]?\s+)?|[-•]\s+)/;

type Edit = { text: string; start: number; end: number };

function wrap(text: string, start: number, end: number, mark: string): Edit {
  const selected = text.slice(start, end);
  if (selected.startsWith(mark) && selected.endsWith(mark) && selected.length >= mark.length * 2) {
    const inner = selected.slice(mark.length, -mark.length);
    return { text: text.slice(0, start) + inner + text.slice(end), start, end: start + inner.length };
  }
  if (text.slice(start - mark.length, start) === mark && text.slice(end, end + mark.length) === mark) {
    return { text: text.slice(0, start - mark.length) + selected + text.slice(end + mark.length), start: start - mark.length, end: end - mark.length };
  }
  const inner = selected || "texto";
  return { text: text.slice(0, start) + mark + inner + mark + text.slice(end), start: start + mark.length, end: start + mark.length + inner.length };
}

function prefixLines(text: string, start: number, end: number, prefix: string): Edit {
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const toBreak = text.indexOf("\n", end);
  const to = toBreak === -1 ? text.length : toBreak;
  const lines = text.slice(from, to).split("\n");
  const kind = prefix.replace(/\d+[.)]?\s+$/, "").trim();
  const allHave = lines.every((line) => line.match(LINE_PREFIX)?.[1]?.replace(/\d+[.)]?\s+$/, "").trim() === kind);
  const next = lines.map((line) => (allHave ? line.replace(LINE_PREFIX, "") : prefix + line.replace(LINE_PREFIX, ""))).join("\n");
  return { text: text.slice(0, from) + next + text.slice(to), start: from, end: from + next.length };
}

type Props = {
  style: Carousel["style"];
  slide: Slide;
  position: number;
  total: number;
  nextSection: number;
  onChange: (patch: Partial<Slide>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onMove: (delta: -1 | 1) => void;
};

function Tool({ label, shortcut, onClick, children }: { label: string; shortcut?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-label={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[12px] font-semibold text-soft transition-[background-color,color,transform] duration-150 hover:bg-card hover:text-ink active:scale-95 [&_svg]:size-4"
    >
      {children}
    </button>
  );
}

export function SlideFields({ style, slide, position, total, nextSection, onChange, onDuplicate, onRemove, onMove }: Props) {
  const image = slide.image;
  const textarea = useRef<HTMLTextAreaElement>(null);

  const apply = (make: (text: string, start: number, end: number) => Edit) => {
    const el = textarea.current;
    if (!el) return;
    const edit = make(slide.text, el.selectionStart, el.selectionEnd);
    onChange({ text: edit.text });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(edit.start, edit.end);
    });
  };

  const shortcuts = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(event.metaKey || event.ctrlKey)) return;
    const key = event.key.toLowerCase();
    if (key === "b") {
      event.preventDefault();
      apply((t, s, e) => wrap(t, s, e, "**"));
    } else if (key === "e") {
      event.preventDefault();
      apply((t, s, e) => wrap(t, s, e, "=="));
    }
  };

  const section = String(nextSection).padStart(2, "0");
  const toolbar = (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-chip-hover/70 px-2 py-1.5" role="toolbar" aria-label="Formatação">
      <Tool label="Negrito" shortcut="⌘B" onClick={() => apply((t, s, e) => wrap(t, s, e, "**"))}>
        <Bold />
      </Tool>
      <Tool label="Destaque" shortcut="⌘E" onClick={() => apply((t, s, e) => wrap(t, s, e, "=="))}>
        <Highlighter />
      </Tool>
      <span className="mx-1 h-4 w-px bg-chip-hover" aria-hidden />
      <Tool label="Título" onClick={() => apply((t, s, e) => prefixLines(t, s, e, "# "))}>
        <Heading1 />
      </Tool>
      <Tool label={`Seção ${section}`} onClick={() => apply((t, s, e) => prefixLines(t, s, e, `## ${section} `))}>
        <span className="tabular-nums">{section}</span>
      </Tool>
      <Tool label="Subtítulo" onClick={() => apply((t, s, e) => prefixLines(t, s, e, "### "))}>
        <Heading3 />
      </Tool>
      <Tool label="Item de lista" onClick={() => apply((t, s, e) => prefixLines(t, s, e, "- "))}>
        <List />
      </Tool>
    </div>
  );

  return (
    <>
      <Card
        title={
          <span className="flex items-baseline gap-2">
            Slide {position}
            <span className="text-sm font-normal text-soft">de {total}</span>
          </span>
        }
        action={
          <div className="flex items-center gap-1">
            <IconButton label="Mover para antes" size="sm" variant="ghost" onClick={() => onMove(-1)} disabled={position === 1}>
              <ArrowLeft />
            </IconButton>
            <IconButton label="Mover para depois" size="sm" variant="ghost" onClick={() => onMove(1)} disabled={position === total}>
              <ArrowRight />
            </IconButton>
            <span className="mx-0.5 h-5 w-px bg-chip-hover" aria-hidden />
            <IconButton label="Duplicar slide (⌘D)" size="sm" variant="ghost" onClick={onDuplicate} disabled={total >= 20}>
              <Copy />
            </IconButton>
            <IconButton label="Tirar slide" size="sm" variant="ghost" onClick={onRemove} disabled={total === 1} className="hover:bg-rose-500/12 hover:text-rose-600">
              <Trash2 />
            </IconButton>
          </div>
        }
      >
        <TextArea
          label="Texto"
          value={slide.text}
          onChange={(text) => onChange({ text })}
          maxLength={2000}
          toolbar={toolbar}
          textareaRef={textarea}
          onKeyDown={shortcuts}
          placeholder={style === "notes" ? "# Um título com ==destaque==\n## 01 Uma seção\n- Um item" : "Uma frase curta com **negrito**."}
        />
        <Segmented
          label={style === "notes" && slide.textSize === "auto" ? "Tamanho do texto · igual em todos os slides" : "Tamanho do texto"}
          value={slide.textSize}
          onChange={(textSize) => onChange({ textSize })}
          options={SIZE_OPTIONS.map((o) => ({ ...o }))}
        />
        <Segmented
          label="Posição do texto"
          value={slide.align}
          onChange={(align) => onChange({ align })}
          options={[
            { value: "top", label: "No topo", icon: <AlignVerticalJustifyStart /> },
            { value: "center", label: "No centro", icon: <AlignVerticalJustifyCenter /> },
          ]}
        />
        {style === "post" && <Toggle icon={<UserRound />} label="Perfil neste slide" checked={slide.showHeader} onChange={(showHeader) => onChange({ showHeader })} />}
      </Card>
      <Card title="Imagem">
        <ImagePicker
          label="Imagem do slide"
          value={image?.src}
          onChange={(src) => onChange({ image: src ? { src, fit: image?.fit ?? "natural", rounded: image?.rounded ?? true, position: image?.position ?? "below", caption: image?.caption } : undefined })}
        />
        <div className={cx("grid transition-[grid-template-rows,opacity] duration-300 ease-[var(--ease-out)]", image ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
          <div className="flex min-h-0 flex-col gap-5 overflow-hidden">
            {image && (
              <>
                <TextInput label="Legenda" hint="opcional" value={image.caption ?? ""} onChange={(caption) => onChange({ image: { ...image, caption: caption || undefined } })} placeholder="Imagem: Divulgação/Marca" maxLength={120} />
                <Segmented
                  label="Lugar da imagem"
                  value={image.position}
                  onChange={(position) => onChange({ image: { ...image, position } })}
                  options={[
                    { value: "below", label: "Abaixo do texto" },
                    { value: "above", label: "Acima do texto" },
                  ]}
                />
                <Segmented
                  label="Enquadramento"
                  value={image.fit}
                  onChange={(fit) => onChange({ image: { ...image, fit } })}
                  options={[
                    { value: "natural", label: "Original" },
                    { value: "cover", label: "Preencher" },
                  ]}
                />
                <Toggle label="Cantos arredondados" checked={image.rounded} onChange={(rounded) => onChange({ image: { ...image, rounded } })} />
              </>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}
