import { useEffect, useState } from "react";
import { ArrowUpRight, NotebookPen, Plus, RotateCw } from "lucide-react";
import type { CarouselInput } from "../../src/core/schema.ts";
import type { Summary } from "../../src/store/files.ts";
import { api } from "./api";
import { navigate } from "./router";
import { Shell } from "./Shell";
import { Button, formatRelative, notify } from "./ui";

const NEW_NOTE: CarouselInput = {
  title: "Nova nota",
  style: "notes",
  format: "tall",
  theme: "dark",
  pageNumber: true,
  notes: { date: new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }), controls: true },
  slides: [{ align: "top", text: "# Um título que promete um ==passo a passo==\nUma linha que explica o contexto.\n\n## 01 Primeira parte\n### Uma ideia por bloco\n- Um fato com número.\n- Outro fato com número." }],
};

const NEW_POST: CarouselInput = {
  title: "Novo post",
  profile: { name: "Seu nome", handle: "seuusuario", verified: true },
  slides: [{ text: "Uma frase curta que prende a atenção no **primeiro slide**.", textSize: "xl", align: "top" }],
};

const FORMAT_LABEL = { portrait: "4:5", tall: "3:4", square: "1:1" } as const;

function CreateCard({ onCreate, creating }: { onCreate: (template: CarouselInput) => void; creating: boolean }) {
  const option = "flex items-center gap-3 rounded-[20px] p-3 text-left backdrop-blur transition focus-visible:outline-2 focus-visible:outline-[#121212] disabled:opacity-50";
  return (
    <div className="animate-rise relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-[28px] p-6 text-[#121212]">
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(160deg,#dcebfb_0%,#eef1f4_42%,#fbe7a6_100%)]" />
      <div aria-hidden className="absolute -right-10 -bottom-14 size-56 rounded-full bg-[#f7d64a]/60 blur-3xl" />
      <div className="relative">
        <p className="text-[22px] leading-tight font-medium tracking-tight">Comece um carrossel</p>
        <p className="mt-2 max-w-[26ch] text-sm text-black/60">Escolha o estilo. Dá para trocar depois sem perder o texto.</p>
      </div>
      <div className="relative flex flex-col gap-2">
        <button type="button" disabled={creating} onClick={() => onCreate(NEW_POST)} className={`${option} bg-white/75 hover:bg-white`}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#121212] text-white">
            <Plus className="size-[18px]" />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">Post com perfil</span>
            <span className="text-xs text-black/55">Foto, nome, selo e texto, como um tweet</span>
          </span>
        </button>
        <button type="button" disabled={creating} onClick={() => onCreate(NEW_NOTE)} className={`${option} bg-white/45 hover:bg-white/85`}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#f7d64a]">
            <NotebookPen className="size-[18px]" />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">Nota de celular</span>
            <span className="text-xs text-black/55">Título com destaque, seções e itens</span>
          </span>
        </button>
      </div>
    </div>
  );
}

function CarouselCard({ item, order }: { item: Summary; order: number }) {
  return (
    <a
      href={`/c/${item.id}`}
      className="group animate-rise flex flex-col rounded-[28px] bg-card p-2.5 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-float focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      style={{ animationDelay: `${Math.min(order + 1, 8) * 40}ms` }}
    >
      <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-[22px] bg-chip p-6">
        <img
          src={`/api/carousels/${item.id}/render?kind=svg&slide=1&v=${encodeURIComponent(item.updatedAt ?? "")}`}
          alt=""
          loading="lazy"
          className="max-h-full max-w-full rounded-[10px] shadow-[0_12px_32px_rgb(0_0_0/0.18)] transition duration-500 group-hover:scale-[1.03]"
        />
        <span className="absolute top-3 left-3 rounded-full bg-card/90 px-3 py-1 text-xs font-medium text-ink backdrop-blur">{item.style === "notes" ? "Nota" : "Post"}</span>
        <span className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full bg-card/90 text-ink opacity-0 backdrop-blur transition group-hover:opacity-100">
          <ArrowUpRight className="size-4" />
        </span>
      </div>
      <div className="flex flex-col gap-1 px-2.5 pt-3.5 pb-2">
        <span className="truncate text-[15px] font-medium tracking-tight text-ink">{item.title}</span>
        <span className="text-xs text-soft">
          {item.slides} {item.slides === 1 ? "slide" : "slides"} · {FORMAT_LABEL[item.format]} · {item.theme === "dark" ? "escuro" : "claro"}
          {item.updatedAt ? ` · ${formatRelative(item.updatedAt)}` : ""}
        </span>
      </div>
    </a>
  );
}

export function CarouselList() {
  const [items, setItems] = useState<Summary[] | undefined>();
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = () => {
    setFailed(false);
    api.list().then(setItems, () => setFailed(true));
  };
  useEffect(load, []);

  const create = async (template: CarouselInput) => {
    setCreating(true);
    try {
      const { carousel } = await api.create(template);
      navigate(`/c/${carousel.id}`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não consegui criar o carrossel");
      setCreating(false);
    }
  };

  return (
    <Shell
      actions={
        <>
          <Button icon={<NotebookPen />} onClick={() => create(NEW_NOTE)} disabled={creating} className="hidden sm:inline-flex">
            Nova nota
          </Button>
          <Button variant="primary" icon={<Plus />} onClick={() => create(NEW_POST)} disabled={creating}>
            <span className="hidden sm:inline">Novo post</span>
            <span className="sm:hidden">Novo</span>
          </Button>
        </>
      }
    >
      <div className="mx-auto max-w-[1400px] pt-8 sm:pt-12 lg:px-10">
        <h1 className="animate-rise text-[40px] leading-[1.05] font-medium tracking-[-0.035em] text-ink sm:text-[56px]">Carrosséis</h1>
        <p className="animate-rise mt-3 max-w-[52ch] text-[15px] text-soft sm:text-base" style={{ animationDelay: "60ms" }}>
          Posts e notas para Instagram, X e LinkedIn. Crie aqui ou peça a um agente pela CLI, pela API ou pelo MCP.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 sm:mt-10 lg:grid-cols-3 xl:grid-cols-4">
          <CreateCard onCreate={create} creating={creating} />
          {failed ? (
            <div className="flex flex-col items-start justify-center gap-4 rounded-[28px] bg-card p-6 shadow-soft">
              <p className="text-[17px] font-medium tracking-tight text-ink">Não consegui carregar os carrosséis</p>
              <p className="text-sm text-soft">Confira se o servidor local está rodando.</p>
              <Button icon={<RotateCw />} onClick={load}>
                Tentar de novo
              </Button>
            </div>
          ) : !items ? (
            [0, 1, 2].map((n) => <div key={n} className="min-h-[340px] animate-pulse rounded-[28px] bg-card/60" />)
          ) : (
            items.map((item, order) => <CarouselCard key={item.id} item={item} order={order} />)
          )}
        </div>
      </div>
    </Shell>
  );
}
