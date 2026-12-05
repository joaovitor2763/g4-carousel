import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Copy, MoreHorizontal, NotebookPen, Plus, RotateCw, Terminal, Trash2 } from "lucide-react";
import { EXAMPLE_AVATAR } from "../../src/core/formats.ts";
import type { CarouselInput } from "../../src/core/schema.ts";
import type { Summary } from "../../src/store/files.ts";
import { api } from "./api";
import { beforeNavigate, navigate } from "./router";
import { Shell } from "./Shell";
import { primePreview } from "./SlidePreview";
import { Button, cx, formatRelative, notify } from "./ui";
import { preloadCarousel } from "./useCarousel";

const NEW_NOTE: CarouselInput = {
  title: "Nova nota",
  style: "notes",
  format: "tall",
  theme: "dark",
  pageNumber: true,
  notes: { date: new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }), dateOn: "first", controls: true },
  slides: [{ align: "top", text: "# Um título que promete um ==passo a passo==\nUma linha que explica o contexto.\n\n## 01 Primeira parte\n### Uma ideia por bloco\n- Um fato com número.\n- Outro fato com número." }],
};

const NEW_POST: CarouselInput = {
  title: "Novo post",
  profile: { name: "Instagram", handle: "instagram", verified: true, avatar: EXAMPLE_AVATAR },
  slides: [{ text: "Uma frase curta que prende a atenção no **primeiro slide**.", textSize: "xl", align: "top" }],
};

const FORMAT_LABEL = { portrait: "4:5", tall: "3:4", square: "1:1" } as const;

function useSampleSlides() {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    const render = (spec: CarouselInput) =>
      fetch("/api/render?kind=svg&slide=1", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(spec) })
        .then((r) => (r.ok ? r.blob() : Promise.reject()))
        .then((blob) => URL.createObjectURL(blob));
    Promise.all([render(NEW_POST), render(NEW_NOTE)]).then(
      (next) => alive && setUrls(next),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, []);
  return urls;
}

function CreateCard({ onCreate, creating }: { onCreate: (template: CarouselInput) => void; creating: boolean }) {
  const [post, note] = useSampleSlides();
  const option = "flex items-center gap-3 rounded-[18px] p-2.5 text-left transition-[background-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#121212] disabled:opacity-50";
  return (
    <div className="group animate-rise relative col-span-full flex min-h-[460px] flex-col overflow-hidden rounded-[28px] p-5 text-[#121212] min-[560px]:col-span-1 sm:p-6 lg:row-span-2">
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(160deg,#dcebfb_0%,#eef1f4_42%,#fbe7a6_100%)] dark:bg-[linear-gradient(160deg,#1d2a3a_0%,#1c1c1c_45%,#4a3d0c_100%)]" />
      <div aria-hidden className="absolute -right-10 -bottom-14 size-56 rounded-full bg-[#f7d64a]/60 blur-3xl dark:bg-[#f7d64a]/25" />
      <div className="relative dark:text-[#f2f2ef]">
        <p className="text-[22px] leading-tight font-medium tracking-tight">Comece um carrossel</p>
        <p className="mt-2 max-w-[28ch] text-sm opacity-60">Escolha o estilo. Dá para trocar depois sem perder o texto.</p>
      </div>
      <div className="relative my-5 flex min-h-[180px] flex-1 items-center justify-center" aria-hidden>
        {post && <img src={post} alt="" className="absolute w-[42%] max-w-[170px] -translate-x-[28%] -rotate-6 rounded-[10px] shadow-float transition-transform duration-500 ease-[var(--ease-out)] group-hover:-rotate-3" />}
        {note && <img src={note} alt="" className="absolute w-[42%] max-w-[170px] translate-x-[30%] translate-y-[6%] rotate-[5deg] rounded-[10px] shadow-float" />}
      </div>
      <div className="relative flex flex-col gap-1.5 rounded-[24px] bg-white/50 p-2 backdrop-blur-xl dark:bg-white/10 dark:text-[#f2f2ef]">
        <button type="button" disabled={creating} onClick={() => onCreate(NEW_POST)} className={`${option} hover:bg-white/80 dark:hover:bg-white/10`}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#121212] text-white dark:bg-white dark:text-[#121212]">
            <Plus className="size-[18px]" />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">Post com perfil</span>
            <span className="text-xs opacity-55">Foto, nome, selo e texto, como um tweet</span>
          </span>
        </button>
        <button type="button" disabled={creating} onClick={() => onCreate(NEW_NOTE)} className={`${option} hover:bg-white/80 dark:hover:bg-white/10`}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#f7d64a] text-[#121212]">
            <NotebookPen className="size-[18px]" />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">Nota de celular</span>
            <span className="text-xs opacity-55">Título com destaque, seções e itens</span>
          </span>
        </button>
      </div>
    </div>
  );
}

function CardMenu({ onDuplicate, onDelete }: { onDuplicate: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const item = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-chip [&_svg]:size-4";
  return (
    <div ref={ref} className="absolute top-3 right-3 z-10" onClick={(event) => event.preventDefault()}>
      <button
        type="button"
        aria-label="Mais ações"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cx(
          "flex size-9 items-center justify-center rounded-full bg-card/90 text-ink backdrop-blur transition-[opacity,transform,background-color] duration-200 hover:bg-card active:scale-95 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ink",
          open ? "opacity-100" : "opacity-0 group-hover:opacity-100 max-sm:opacity-100",
        )}
      >
        <MoreHorizontal className="size-4" />
      </button>
      {open && (
        <div role="menu" className="animate-pop absolute top-full right-0 mt-2 w-44 origin-top-right rounded-2xl bg-card p-1.5 shadow-float">
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              onDuplicate();
            }}
          >
            <Copy /> Duplicar
          </button>
          <button
            type="button"
            role="menuitem"
            className={cx(item, "text-rose-600 dark:text-rose-300")}
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
          >
            <Trash2 /> Apagar
          </button>
        </div>
      )}
    </div>
  );
}

function CarouselCard({ item, order, onDuplicate, onDelete }: { item: Summary; order: number; onDuplicate: () => void; onDelete: () => void }) {
  const hero = typeof sessionStorage !== "undefined" && sessionStorage.getItem("last-carousel") === item.id;
  return (
    <a
      href={`/c/${item.id}`}
      data-carousel={item.id}
      className="group animate-rise relative flex flex-col rounded-[28px] bg-card p-2 shadow-soft transition-[transform,box-shadow] duration-[240ms] ease-[var(--ease-out)] hover:-translate-y-1 hover:shadow-float focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:p-2.5"
      style={{ animationDelay: `${Math.min(order + 1, 8) * 40}ms` }}
    >
      <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-[22px] bg-chip p-4">
        <img
          src={`/api/carousels/${item.id}/render?kind=svg&slide=1&v=${encodeURIComponent(item.updatedAt ?? "")}`}
          alt=""
          loading="lazy"
          className="max-h-full max-w-full rounded-[8px] shadow-[0_12px_32px_-8px_rgb(0_0_0/0.25)] transition-transform duration-[420ms] ease-[var(--ease-out)] group-hover:scale-[1.03]"
          style={hero ? { viewTransitionName: "slide-hero" } : undefined}
        />
        <span className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="rounded-full bg-card/90 px-2.5 py-1 text-[11px] font-medium text-ink backdrop-blur">{item.style === "notes" ? "Nota" : "Post"}</span>
          <span className="rounded-full bg-card/90 px-2.5 py-1 text-[11px] text-soft tabular-nums backdrop-blur max-sm:hidden">{item.slides} slides</span>
        </span>
        <CardMenu onDuplicate={onDuplicate} onDelete={onDelete} />
        <span className="absolute right-3 bottom-3 flex size-9 translate-y-1 items-center justify-center rounded-full bg-ink text-frame opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:opacity-100 max-sm:hidden">
          <ArrowUpRight className="size-4" />
        </span>
      </div>
      <div className="flex flex-col gap-0.5 px-2 pt-3 pb-1.5">
        <span className="truncate text-[14px] font-medium tracking-tight text-ink sm:text-[15px]">{item.title}</span>
        <span className="truncate text-[12px] text-soft">
          {FORMAT_LABEL[item.format]} · {item.theme === "dark" ? "escuro" : "claro"}
          {item.updatedAt ? ` · ${formatRelative(item.updatedAt)}` : ""}
        </span>
      </div>
    </a>
  );
}

function NewCard({ onCreate, creating, empty, order }: { onCreate: (template: CarouselInput) => void; creating: boolean; empty: boolean; order: number }) {
  const [open, setOpen] = useState(false);
  const bar = "rounded-full bg-chip-hover";
  const option = "flex w-full items-center gap-2.5 rounded-full bg-card px-3 py-2 text-left text-[13px] font-medium text-ink shadow-soft transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] disabled:opacity-50";
  return (
    <div className="animate-rise flex flex-col rounded-[28px] border-2 border-dashed border-chip-hover p-1.5 sm:p-2" style={{ animationDelay: `${Math.min(order + 1, 8) * 40}ms` }}>
      <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-[22px] bg-chip/60 p-4">
        <div aria-hidden className={cx("flex aspect-[4/5] w-[62%] flex-col gap-2 rounded-[8px] bg-card/70 p-[8%] transition duration-300 ease-[var(--ease-out)]", open && "scale-95 opacity-40 blur-[2px]")}>
          <div className="flex items-center gap-1.5">
            <span className="size-4 rounded-full bg-chip-hover" />
            <span className={`h-1.5 w-1/3 ${bar}`} />
          </div>
          <span className={`mt-2 h-2 w-[85%] ${bar}`} />
          <span className={`h-2 w-[65%] ${bar}`} />
          <span className={`h-2 w-[45%] ${bar}`} />
        </div>
        {open ? (
          <div className="animate-pop absolute inset-x-4 top-1/2 flex -translate-y-1/2 flex-col gap-2" role="group" aria-label="Escolha o estilo">
            <button type="button" disabled={creating} onClick={() => onCreate(NEW_POST)} className={option}>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-frame"><Plus className="size-3.5" /></span>Post com perfil
            </button>
            <button type="button" disabled={creating} onClick={() => onCreate(NEW_NOTE)} className={option}>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-[#121212]"><NotebookPen className="size-3.5" /></span>Nota de celular
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-[14px] font-medium text-frame shadow-float transition-transform duration-150 hover:scale-105 active:scale-95"
          >
            <Plus className="size-4" /> Novo
          </button>
        )}
      </div>
      <div className="flex flex-col gap-0.5 px-2 pt-3 pb-1.5">
        <span className="truncate text-[14px] font-medium tracking-tight text-soft sm:text-[15px]">{empty ? "Nenhum carrossel ainda" : "Novo carrossel"}</span>
        {open ? (
          <button type="button" onClick={() => setOpen(false)} className="self-start text-[12px] text-soft underline-offset-2 hover:text-ink hover:underline">Cancelar</button>
        ) : (
          <span className="truncate text-[12px] text-soft">Post ou nota</span>
        )}
      </div>
    </div>
  );
}

export function CarouselList() {
  const [items, setItems] = useState<Summary[] | undefined>();
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const pendingDelete = useRef(new Map<string, number>());

  const load = () => {
    setFailed(false);
    api.list().then(setItems, () => setFailed(true));
  };
  useEffect(load, []);

  useEffect(
    () =>
      beforeNavigate(async (href) => {
        const id = /^\/c\/([a-z0-9-]+)$/.exec(href)?.[1];
        if (!id) return;
        sessionStorage.setItem("last-carousel", id);
        document.querySelectorAll<HTMLImageElement>("[data-carousel] img").forEach((img) => (img.style.viewTransitionName = ""));
        const img = document.querySelector<HTMLImageElement>(`[data-carousel="${id}"] img`);
        if (img) img.style.viewTransitionName = "slide-hero";
        const carousel = await preloadCarousel(id);
        await primePreview(carousel, 0);
      }),
    [],
  );

  useEffect(() => {
    const pending = pendingDelete.current;
    return () => pending.forEach((timer, id) => {
      window.clearTimeout(timer);
      void api.remove(id);
    });
  }, []);

  const create = async (template: CarouselInput) => {
    setCreating(true);
    try {
      const { carousel } = await api.create(template);
      await navigate(`/c/${carousel.id}`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não consegui criar o carrossel");
      setCreating(false);
    }
  };

  const duplicate = async (item: Summary) => {
    try {
      const source = await api.get(item.id);
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = source;
      const { carousel } = await api.create({ ...rest, title: `${source.title} (cópia)`.slice(0, 120) });
      notify("Cópia criada");
      setItems((list) => (list ? [{ ...item, id: carousel.id!, title: carousel.title, updatedAt: carousel.updatedAt }, ...list] : list));
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não consegui duplicar");
    }
  };

  const remove = (item: Summary) => {
    setItems((list) => list?.filter((i) => i.id !== item.id));
    const timer = window.setTimeout(() => {
      pendingDelete.current.delete(item.id);
      api.remove(item.id).catch(() => notify("Não consegui apagar"));
    }, 5000);
    pendingDelete.current.set(item.id, timer);
    notify(`“${item.title}” apagado`, {
      label: "Desfazer",
      run: () => {
        window.clearTimeout(timer);
        pendingDelete.current.delete(item.id);
        setItems((list) => (list ? [...list, item].sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")) : list));
      },
    });
  };

  return (
    <Shell>
      <div className="mx-auto max-w-[1440px] pt-6 sm:pt-10 lg:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="animate-rise text-[44px] leading-[1] font-medium tracking-[-0.04em] text-ink sm:text-[64px]">Carrosséis</h1>
            <p className="animate-rise mt-3 max-w-[46ch] text-[15px] text-soft sm:text-base" style={{ animationDelay: "60ms" }}>
              Posts e notas para Instagram, X e LinkedIn, prontos para exportar.
            </p>
          </div>
          <span className="animate-rise inline-flex items-center gap-2 rounded-full bg-chip px-3.5 py-2 text-[12px] text-soft" style={{ animationDelay: "120ms" }} title="Veja o README: CLI, API HTTP, MCP e skill">
            <Terminal className="size-3.5" /> Também por agentes: CLI, API e MCP
          </span>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 min-[560px]:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] sm:mt-10 sm:gap-4">
          <CreateCard onCreate={create} creating={creating} />
          {failed ? (
            <div className="col-span-full flex flex-col items-start justify-center gap-4 rounded-[28px] bg-card p-6 shadow-soft min-[560px]:col-span-1">
              <p className="text-[17px] font-medium tracking-tight text-ink">Não consegui carregar os carrosséis</p>
              <p className="text-sm text-soft">Confira se o servidor local está rodando.</p>
              <Button icon={<RotateCw />} onClick={load}>
                Tentar de novo
              </Button>
            </div>
          ) : !items ? (
            [0, 1, 2].map((n) => <div key={n} className="aspect-[4/5.4] animate-pulse rounded-[28px] bg-card/60" />)
          ) : (
            <>
              {items.map((item, order) => <CarouselCard key={item.id} item={item} order={order} onDuplicate={() => void duplicate(item)} onDelete={() => remove(item)} />)}
              <NewCard onCreate={create} creating={creating} empty={items.length === 0} order={items.length} />
            </>
          )}
        </div>
      </div>
    </Shell>
  );
}
