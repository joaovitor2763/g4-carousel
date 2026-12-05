import { useCallback, useEffect, useRef, useState } from "react";
import type { Carousel } from "../../src/core/schema.ts";
import { api, ApiError, type Warning } from "./api";

export type SaveState = "idle" | "saving" | "saved" | "error";

export function useCarousel(id: string) {
  const [carousel, setCarousel] = useState<Carousel | undefined>();
  const [loadError, setLoadError] = useState<string | undefined>();
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | undefined>();
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const pending = useRef<Carousel | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const inflight = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    api.get(id).then(setCarousel, (error: Error) => setLoadError(error.message));
  }, [id]);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    const next = pending.current;
    pending.current = undefined;
    if (!next) return inflight.current;
    setSaveState("saving");
    inflight.current = inflight.current.then(async () => {
      try {
        const result = await api.save(next);
        setWarnings(result.warnings);
        setSaveError(undefined);
        setSaveState(pending.current ? "saving" : "saved");
      } catch (error) {
        setSaveState("error");
        setSaveError(error instanceof ApiError ? [error.message, ...error.issues].join(" · ") : "Não consegui salvar");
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
      if (pending.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, []);

  return { carousel, loadError, saveState, saveError, warnings, update, flush };
}
