import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Badge, Button, Card, Empty, ErrorState, ListSkeleton, Page, PageHeading, ThemeToggle, formatRelative, notify } from "@g4ai/ds";
import type { Summary } from "../../src/store/files.ts";
import { api } from "./api";
import { navigate } from "./router";

const NEW_CAROUSEL = {
  title: "Novo carrossel",
  profile: { name: "Seu nome", handle: "seuusuario", verified: true },
  slides: [{ text: "Uma frase curta que prende a atenção no **primeiro slide**.", textSize: "xl" as const, align: "top" as const }],
};

export function CarouselList() {
  const [items, setItems] = useState<Summary[] | undefined>();
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = () => {
    setFailed(false);
    api.list().then(setItems, () => setFailed(true));
  };
  useEffect(load, []);

  const create = async () => {
    setCreating(true);
    try {
      const { carousel } = await api.create(NEW_CAROUSEL);
      navigate(`/c/${carousel.id}`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não consegui criar o carrossel", undefined, "bad");
      setCreating(false);
    }
  };

  return (
    <Page width="medium">
      <PageHeading
        title="Carrosséis"
        description="Posts em carrossel no estilo de publicação, para Instagram, X e LinkedIn."
        actions={
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Button onClick={create} disabled={creating}>
              <Plus /> Criar carrossel
            </Button>
          </div>
        }
      />
      <div className="mt-6 flex flex-col gap-3">
        {failed ? (
          <ErrorState title="Não consegui carregar os carrosséis" description="Confira se o servidor local está rodando." action={<Button onClick={load}>Tentar de novo</Button>} />
        ) : !items ? (
          <ListSkeleton label="Carregando carrosséis" rows={3} />
        ) : items.length === 0 ? (
          <Empty title="Nenhum carrossel ainda" hint="Crie aqui ou peça a um agente pela API, CLI ou MCP." action={<Button onClick={create}>Criar carrossel</Button>} />
        ) : (
          items.map((item) => (
            <Card key={item.id} href={`/c/${item.id}`} padding="md">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="truncate text-value font-semibold text-ink">{item.title}</span>
                  <span className="text-caption text-muted">
                    {item.slides} {item.slides === 1 ? "slide" : "slides"} · {item.format === "portrait" ? "4:5" : "1:1"}
                    {item.updatedAt ? ` · editado ${formatRelative(item.updatedAt)}` : ""}
                  </span>
                </div>
                <Badge>{item.theme === "dark" ? "Escuro" : "Claro"}</Badge>
              </div>
            </Card>
          ))
        )}
      </div>
    </Page>
  );
}
