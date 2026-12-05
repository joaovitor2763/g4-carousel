import { useCallback, useEffect, useRef, useState } from "react";
import type { Carousel } from "../../src/core/schema.ts";
import { api, ApiError, type Warning } from "./api";

export type SaveState = "idle" | "saving" | "saved" | "error";

const preloaded = new Map<string, Carousel>();

export async function preloadCarousel(id: string) {
  const carousel = await api.get(id);
  preloaded.set(id, carousel);
  return carousel;
}

export function useCarousel(id: string) {
  const [carousel, setCarousel] = useState<Carousel | undefined>(() => preloaded.get(id));
  const [loadError, setLoadError] = useState<string | undefined>();
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | undefined>();
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const pending = useRef<Carousel | undefined>(undefined);
  const saving = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const inflight = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    api.get(id).then(
      (fresh) => {
        preloaded.delete(id);
        setCarousel((current) => (current && JSON.stringify(current) === JSON.stringify(fresh) ? current : fresh));
      },
      (error: Error) => setLoadError(error.message),
    );
  }, [id]);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    const next = pending.current;
    if (!next) return inflight.current;
    pending.current = undefined;
    saving.current += 1;
    setSaveState("saving");
    inflight.current = inflight.current.then(async () => {
      try {
        const result = await api.save(next);
        setWarnings(result.warnings);
        setSaveError(undefined);
        if (saving.current === 1 && !pending.current) setSaveState("saved");
      } catch (error) {
        pending.current ??= next;
        setSaveState("error");
        setSaveError(error instanceof ApiError ? [error.message, ...error.issues].join(" · ") : "Não consegui salvar");
      } finally {
        saving.current -= 1;
      }
    });
    return inflight.current;
  }, []);

  const update = useCallback(
    (change: (current: Carousel) => Carousel) => {
      setCarousel((current) => {
        if (!current) return current;
        const next = change(current);
        pending.current = next;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => void flush(), 700);
        return next;
      });
    },
    [flush],
  );

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (pending.current || saving.current > 0) event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, []);

  return { carousel, loadError, saveState, saveError, warnings, update, flush };
}
