import { Copy, Trash2 } from "lucide-react";
import { Field, IconButton, SegmentedControl, Select, Switch, TextField, TextareaField, Tooltip } from "@g4ai/ds";
import type { Slide } from "../../src/core/schema.ts";
import { ImagePicker } from "./ImagePicker";

const SIZE_OPTIONS = [
  { value: "auto", label: "Automático (maior que cabe)" },
  { value: "xl", label: "Capa (84 px)" },
  { value: "lg", label: "Grande (56 px)" },
  { value: "md", label: "Médio (44 px)" },
  { value: "sm", label: "Pequeno (36 px)" },
];

type Props = {
  slide: Slide;
  position: number;
  total: number;
  onChange: (patch: Partial<Slide>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
};

export function SlideFields({ slide, position, total, onChange, onDuplicate, onRemove }: Props) {
  const image = slide.image;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-section font-semibold text-ink">Slide {position}</span>
        <div className="flex items-center gap-1">
          <Tooltip content="Duplicar slide">
            <IconButton label="Duplicar slide" size="sm" onClick={onDuplicate}>
              <Copy />
            </IconButton>
          </Tooltip>
          <Tooltip content={total === 1 ? "O carrossel precisa de um slide" : "Tirar slide"}>
            <IconButton label="Tirar slide" size="sm" onClick={onRemove} disabled={total === 1}>
              <Trash2 />
            </IconButton>
          </Tooltip>
        </div>
      </div>
      <TextareaField
        label="Texto"
        hint="**negrito** · linha em branco separa parágrafos"
        value={slide.text}
        onChange={(text) => onChange({ text })}
        autosize
        minRows={5}
        maxRows={16}
        maxLength={1200}
        counter
        className="[&_textarea]:text-[16px] md:[&_textarea]:text-input"
      />
      <Select label="Tamanho do texto" value={slide.textSize} onValueChange={(value) => onChange({ textSize: value as Slide["textSize"] })} options={SIZE_OPTIONS} />
      <Field label="Posição">
        <SegmentedControl
          label="Posição"
          value={slide.align}
          onChange={(align) => onChange({ align })}
          options={[
            { value: "top", label: "No topo" },
            { value: "center", label: "No centro" },
          ]}
        />
      </Field>
      <Switch label="Mostrar perfil neste slide" checked={slide.showHeader} onCheckedChange={(showHeader) => onChange({ showHeader })} />
      <ImagePicker
        label="Imagem do slide"
        value={image?.src}
        onChange={(src) => onChange({ image: src ? { src, fit: image?.fit ?? "natural", rounded: image?.rounded ?? true, position: image?.position ?? "below", caption: image?.caption } : undefined })}
      />
      {image && (
        <div className="flex flex-col gap-4 rounded-lg border border-line p-3">
          <TextField label="Legenda" optional value={image.caption ?? ""} onChange={(caption) => onChange({ image: { ...image, caption: caption || undefined } })} placeholder="Imagem: Divulgação/Marca" />
          <Field label="Lugar da imagem">
            <SegmentedControl
              label="Lugar da imagem"
              value={image.position}
              onChange={(position) => onChange({ image: { ...image, position } })}
              options={[
                { value: "below", label: "Abaixo do texto" },
                { value: "above", label: "Acima do texto" },
              ]}
            />
          </Field>
          <Field label="Enquadramento">
            <SegmentedControl
              label="Enquadramento"
              value={image.fit}
              onChange={(fit) => onChange({ image: { ...image, fit } })}
              options={[
                { value: "natural", label: "Proporção original" },
                { value: "cover", label: "Preencher a largura" },
              ]}
            />
          </Field>
          <Switch label="Cantos arredondados" checked={image.rounded} onCheckedChange={(rounded) => onChange({ image: { ...image, rounded } })} />
        </div>
      )}
    </div>
  );
}
