import type { Carousel, CarouselInput } from "../../src/core/schema.ts";
import type { Summary } from "../../src/store/files.ts";

export type Warning = { slide: number; slideId: string; message: string };

export class ApiError extends Error {
  constructor(
    message: string,
    readonly issues: string[] = [],
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string; issues?: string[] };
    throw new ApiError(body.error ?? `Erro ${response.status}`, body.issues ?? []);
  }
  if (response.status === 204) return undefined as T;
  return response.headers.get("content-type")?.includes("json") ? ((await response.json()) as T) : ((await response.text()) as T);
}

const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  list: () => call<{ carousels: Summary[] }>("/api/carousels").then((r) => r.carousels),
  get: (id: string) => call<{ carousel: Carousel }>(`/api/carousels/${id}`).then((r) => r.carousel),
  create: (input: CarouselInput) => call<{ carousel: Carousel; warnings: Warning[] }>("/api/carousels", json("POST", input)),
  save: (carousel: Carousel) => call<{ carousel: Carousel; warnings: Warning[] }>(`/api/carousels/${carousel.id}`, json("PUT", carousel)),
  remove: (id: string) => call<void>(`/api/carousels/${id}`, { method: "DELETE" }),
  preview: (carousel: Carousel, slide: number, signal: AbortSignal) => call<string>("/api/preview", { ...json("POST", { carousel, slide }), signal }),
  upload: (file: File) => call<{ src: string }>("/api/assets", { method: "POST", headers: { "content-type": file.type }, body: file }).then((r) => r.src),
};

export function assetUrl(src: string | undefined) {
  if (!src) return undefined;
  return src.startsWith("asset:") ? `/api/assets/${src.slice(6)}` : src;
}

export function exportUrl(id: string, kind: "zip" | "pdf", format: Carousel["format"]) {
  return `/api/carousels/${id}/render?kind=${kind}&format=${format}`;
}
