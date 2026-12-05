import { useId, useState, type DragEvent } from "react";
import { ImagePlus, Link2, X } from "lucide-react";
import { api, assetUrl } from "./api";
import { Button, cx, IconButton, Label, notify } from "./ui";

const MAX = 8 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export function ImagePicker({ label, value, onChange, round }: { label: string; value?: string; onChange: (src: string | undefined) => void; round?: boolean }) {
  const id = useId();
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [url, setUrl] = useState("");

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return notify("Use PNG, JPEG, WebP ou GIF.");
    if (file.size > MAX) return notify("A imagem passa de 8 MB.");
    setUploading(true);
    try {
      onChange(await api.upload(file));
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não consegui enviar a imagem");
    } finally {
      setUploading(false);
    }
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void upload(event.dataTransfer.files[0]);
  };

  if (value) {
    return (
      <div>
        <Label>{label}</Label>
        <div className="flex items-center gap-3 rounded-2xl bg-chip p-2 pr-3">
          <img src={assetUrl(value)} alt="" className={cx("size-14 object-cover", round ? "rounded-full" : "rounded-xl")} />
          <span className="min-w-0 flex-1 truncate text-[13px] text-soft">{value.startsWith("asset:") ? "Imagem enviada" : value}</span>
          <IconButton label="Tirar imagem" size="sm" variant="card" onClick={() => onChange(undefined)}>
            <X />
          </IconButton>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <label
        htmlFor={id}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={cx(
          "flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed p-3 transition-colors",
          dragging ? "border-ink bg-chip" : "border-chip-hover hover:bg-chip",
          uploading && "pointer-events-none opacity-60",
        )}
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-chip text-ink">
          <ImagePlus className="size-[18px]" />
        </span>
        <span className="flex flex-col">
          <span className="text-sm font-medium text-ink">{uploading ? "Enviando…" : "Escolha ou arraste uma imagem"}</span>
          <span className="text-xs text-soft">PNG, JPEG, WebP ou GIF até 8 MB</span>
        </span>
        <input id={id} type="file" accept={TYPES.join(",")} className="sr-only" onChange={(event) => void upload(event.target.files?.[0])} />
      </label>
      <div className="mt-2 flex items-center gap-2">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-soft" />
          <input
            aria-label="Link da imagem"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="Ou cole um link https://…"
            className="h-10 w-full rounded-full bg-chip pr-3 pl-10 text-[16px] text-ink outline-none placeholder:text-soft/70 focus:ring-2 focus:ring-ink sm:text-[13px]"
          />
        </div>
        <Button
          size="sm"
          variant="primary"
          disabled={!/^https?:\/\/\S+$/.test(url)}
          onClick={() => {
            onChange(url);
            setUrl("");
          }}
        >
          Usar
        </Button>
      </div>
    </div>
  );
}
