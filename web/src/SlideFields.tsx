import { AlignVerticalJustifyCenter, AlignVerticalJustifyStart, ArrowLeft, ArrowRight, Copy, Trash2, UserRound } from "lucide-react";
import type { Carousel, Slide } from "../../src/core/schema.ts";
import { ImagePicker } from "./ImagePicker";
import { Card, Chips, IconButton, Segmented, TextArea, TextInput, Toggle } from "./ui";

const SIZE_OPTIONS = [
  { value: "auto", label: "Automático" },
  { value: "xl", label: "Capa" },
  { value: "lg", label: "Grande" },
  { value: "md", label: "Médio" },
  { value: "sm", label: "Pequeno" },
] as const;

const MARKUP = [
  ["**negrito**", "negrito"],
  ["==destaque==", "destaque"],
  ["# ", "título"],
  ["## 01 ", "seção"],
  ["### ", "subtítulo"],
  ["- ", "item"],
] as const;

type Props = {
  style: Carousel["style"];
  slide: Slide;
  position: number;
  total: number;
  onChange: (patch: Partial<Slide>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onMove: (delta: -1 | 1) => void;
};

export function SlideFields({ style, slide, position, total, onChange, onDuplicate, onRemove, onMove }: Props) {
  const image = slide.image;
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
          <div className="flex items-center gap-1.5">
            <IconButton label="Mover para a esquerda" size="sm" onClick={() => onMove(-1)} disabled={position === 1}>
              <ArrowLeft />
            </IconButton>
            <IconButton label="Mover para a direita" size="sm" onClick={() => onMove(1)} disabled={position === total}>
              <ArrowRight />
            </IconButton>
            <IconButton label="Duplicar slide" size="sm" onClick={onDuplicate} disabled={total >= 20}>
              <Copy />
            </IconButton>
            <IconButton label="Tirar slide" size="sm" onClick={onRemove} disabled={total === 1}>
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
          hint={
            <div className="flex flex-wrap gap-1.5" aria-label="Marcação aceita">
              {MARKUP.map(([code, name]) => (
                <span key={code} className="inline-flex items-center gap-1.5 rounded-full bg-chip px-2.5 py-1 text-[11px] text-soft">
                  <code className="font-mono text-ink">{code.trim()}</code>
                  {name}
                </span>
              ))}
            </div>
          }
        />
        <Chips
          label="Tamanho do texto"
          hint={style === "notes" && slide.textSize === "auto" ? "Igual em todos os slides" : undefined}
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
      </Card>
    </>
  );
}
