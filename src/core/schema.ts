import { z } from "zod";

export const FORMATS = {
  portrait: { width: 1080, height: 1350, label: "Instagram 4:5" },
  square: { width: 1080, height: 1080, label: "Quadrado 1:1" },
  tall: { width: 1080, height: 1440, label: "Retrato 3:4" },
} as const;

export const FORMAT_NAMES = ["portrait", "square", "tall"] as const;

export const TEXT_SIZES = ["auto", "sm", "md", "lg", "xl"] as const;

const imageSource = z
  .string()
  .min(1)
  .describe("URL https, data URI (data:image/...) ou caminho de arquivo local (só na CLI e no servidor local)");

export const ProfileSchema = z.object({
  name: z.string().max(60).default("").describe("Nome exibido, ex.: Thiago Nigro. Obrigatório no estilo post"),
  handle: z.string().max(40).default("").describe("Usuário sem @, ex.: ThiagoNigro"),
  avatar: imageSource.optional().describe("Foto do perfil"),
  verified: z.boolean().default(false).describe("Mostra o selo azul de verificado"),
});

export const HeaderSchema = z
  .object({
    avatar: z.boolean().default(true),
    name: z.boolean().default(true),
    handle: z.boolean().default(true),
    verified: z.boolean().default(true),
  })
  .describe("O que o cabeçalho de perfil mostra em todos os slides");

export const NOTES_DEFAULTS = { date: "", time: "9:41", statusBar: true, controls: true };

export const NotesSchema = z
  .object({
    date: z.string().max(60).default("").describe("Linha de data acima do texto, ex.: 4 de dezembro de 2026 às 7:12. Vazio esconde"),
    time: z.string().max(8).default("9:41").describe("Hora da barra de status"),
    statusBar: z.boolean().default(true).describe("Barra de status (hora, sinal, bateria)"),
    controls: z.boolean().default(true).describe("Botões do topo e barra de ferramentas embaixo"),
  })
  .describe("Só no estilo notes");

export const SlideImageSchema = z.object({
  src: imageSource,
  caption: z.string().max(120).optional().describe("Crédito abaixo da imagem, ex.: Imagem: Divulgação/Dolly"),
  fit: z.enum(["natural", "cover"]).default("natural").describe("natural mantém a proporção; cover recorta para preencher a largura"),
  rounded: z.boolean().default(true).describe("Cantos arredondados"),
  position: z.enum(["below", "above"]).default("below").describe("Imagem abaixo ou acima do texto"),
});

export const SlideSchema = z.object({
  id: z.string().min(1).max(40).optional().describe("Id estável do slide; o sistema cria se faltar"),
  text: z
    .string()
    .max(2000)
    .default("")
    .describe(
      "Texto do slide. **negrito**, ==destaque==, # título, ## 01 seção (o número sai na cor de destaque), ### subtítulo, - item. Linha em branco separa parágrafos; quebra simples mantém a linha",
    ),
  textSize: z.enum(TEXT_SIZES).default("auto").describe("auto escolhe o maior tamanho que cabe"),
  align: z.enum(["top", "center"]).default("center").describe("Posição vertical do conteúdo"),
  showHeader: z.boolean().default(true).describe("Mostra o cabeçalho de perfil neste slide"),
  image: SlideImageSchema.optional(),
});

export const CarouselSchema = z.object({
  id: z.string().optional().describe("Criado pelo sistema"),
  title: z.string().min(1).max(120).default("Carrossel sem título").describe("Nome interno, não aparece nos slides"),
  style: z.enum(["post", "notes"]).default("post").describe("post = cabeçalho de perfil (estilo tweet); notes = nota de celular com data, título e seções"),
  format: z.enum(FORMAT_NAMES).default("portrait").describe("portrait = 1080×1350 (4:5), square = 1080×1080 (1:1), tall = 1080×1440 (3:4)"),
  theme: z.enum(["light", "dark"]).default("light"),
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#FFD60A")
    .describe("Cor de destaque (#rrggbb): ==destaque== e número das seções"),
  notes: NotesSchema.default(NOTES_DEFAULTS),
  profile: ProfileSchema.default({ name: "", handle: "", verified: false }).describe("Perfil do cabeçalho; só no estilo post"),
  header: HeaderSchema.default({ avatar: true, name: true, handle: true, verified: true }),
  pageNumber: z.boolean().default(false).describe("Mostra 1/6 no canto inferior"),
  slides: z.array(SlideSchema).min(1).max(20),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export type CarouselInput = z.input<typeof CarouselSchema>;
export type Carousel = z.output<typeof CarouselSchema>;
export type Slide = z.output<typeof SlideSchema>;
export type Profile = z.output<typeof ProfileSchema>;
export type Format = keyof typeof FORMATS;
export type Style = Carousel["style"];

export class CarouselError extends Error {
  constructor(
    message: string,
    readonly issues: string[] = [],
  ) {
    super(message);
  }
}

function issuePath(path: readonly PropertyKey[]) {
  return path.map((part) => (typeof part === "number" ? `[${part}]` : `.${String(part)}`)).join("").replace(/^\./, "");
}

export function parseCarousel(input: unknown): Carousel {
  const result = CarouselSchema.safeParse(input);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => `${issuePath(issue.path) || "(raiz)"}: ${issue.message}`);
    throw new CarouselError("Carrossel inválido", issues);
  }
  const carousel = result.data;
  const used = new Set<string>();
  carousel.slides = carousel.slides.map((slide, index) => {
    let id = slide.id && !used.has(slide.id) ? slide.id : `s${index + 1}`;
    while (used.has(id)) id = `${id}x`;
    used.add(id);
    return { ...slide, id };
  });
  return carousel;
}

export function carouselJsonSchema() {
  return z.toJSONSchema(CarouselSchema, { io: "input" });
}

export const EXAMPLE: CarouselInput = {
  title: "Salário no Brasil x EUA",
  format: "portrait",
  theme: "light",
  profile: { name: "Thiago Nigro", handle: "ThiagoNigro", verified: true },
  slides: [
    { text: "E se você ganhasse o mesmo salário, só que nos **EUA?**", textSize: "xl", align: "top" },
    {
      text: "**R$ 1.621** por mês no Brasil:\n\n→ 1 iPhone 18 custaria 8 salários\n→ 67 Big Macs\n→ 135 Coca-Colas de 2L\n\n**US$ 1.621** por mês nos EUA:\n\n→ 1 iPhone 18 e ainda sobra\n→ 260 Big Macs\n→ 810 Coca-Colas de 2L",
      align: "top",
    },
  ],
};

export const NOTES_EXAMPLE: CarouselInput = {
  title: "Como dobramos a retenção",
  style: "notes",
  format: "tall",
  theme: "dark",
  pageNumber: true,
  notes: { date: "4 de dezembro de 2026 às 7:12", time: "7:12", statusBar: true, controls: true },
  slides: [
    {
      align: "top",
      text: "# Como dobramos a retenção com uma ==rotina de onboarding, passo a passo==\nDuas pessoas, zero orçamento extra. Este é o sistema.\n\n## 01 As contas\n### Comece com 101 contas piloto\n- Cada conta tem um responsável e uma meta de 30 dias.\n- 15 segmentos, de 17 contas de varejo a 2 de saúde.",
    },
    { align: "top", text: "## 02 O conteúdo\n### Nunca comece pelo produto\n- Temas: rotina, metas, indicadores.\n- O produto aparece uma vez, entre o passo 4 e o 7." },
  ],
};
