import { useState } from "react";
import { Button, FileDropzone, TextField, notify } from "@g4ai/ds";
import { api, assetUrl } from "./api";

const MAX = 8 * 1024 * 1024;

export function ImagePicker({ label, value, onChange, round }: { label: string; value?: string; onChange: (src: string | undefined) => void; round?: boolean }) {
  const [uploading, setUploading] = useState(false);
  const [url, setUrl] = useState("");

  const upload = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setUploading(true);
    try {
      onChange(await api.upload(file));
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não consegui enviar a imagem", undefined, "bad");
    } finally {
      setUploading(false);
    }
  };

  if (value) {
    return (
      <div className="flex flex-col gap-2">
        <span className="text-label font-medium text-ink">{label}</span>
        <div className="flex items-center gap-3">
          <img src={assetUrl(value)} alt="" className={`size-14 border border-line object-cover ${round ? "rounded-full" : "rounded-md"}`} />
          <Button variant="ghost" size="sm" onClick={() => onChange(undefined)}>
            Tirar imagem
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <FileDropzone label={label} accept="image/png,image/jpeg,image/webp,image/gif" maxSize={MAX} onFiles={upload} disabled={uploading} hint="PNG, JPEG, WebP ou GIF até 8 MB" />
      <div className="flex items-end gap-2">
        <TextField className="flex-1" label="Ou cole um link" value={url} onChange={setUrl} placeholder="https://…" size="sm" />
        <Button
          variant="ghost"
          size="sm"
          disabled={!/^https?:\/\/\S+$/.test(url)}
          disabledReason="Cole um link que começa com https://"
          onClick={() => {
            onChange(url);
            setUrl("");
          }}
        >
          Usar link
        </Button>
      </div>
    </div>
  );
}
