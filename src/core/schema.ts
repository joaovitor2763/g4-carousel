import { z } from "zod";

export const FORMATS = {
  portrait: { width: 1080, height: 1350, label: "Instagram 4:5" },
  square: { width: 1080, height: 1080, label: "Quadrado 1:1" },
} as const;

export const TEXT_SIZES = ["auto", "sm", "md", "lg", "xl"] as const;

const imageSource = z
  .string()
  .min(1)
  .describe("URL https, data URI (data:image/...) ou caminho de arquivo local (só na CLI e no servidor local)");

export const ProfileSchema = z.object({
  name: z.string().min(1).max(60).describe("Nome exibido, ex.: Thiago Nigro"),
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
    .max(1200)
    .default("")
    .describe("Texto do slide. **negrito**, linha em branco separa parágrafos, quebra simples mantém a linha"),
  textSize: z.enum(TEXT_SIZES).default("auto").describe("auto escolhe o maior tamanho que cabe"),
  align: z.enum(["top", "center"]).default("center").describe("Posição vertical do conteúdo"),
  showHeader: z.boolean().default(true).describe("Mostra o cabeçalho de perfil neste slide"),
  image: SlideImageSchema.optional(),
});

export const CarouselSchema = z.object({
  id: z.string().optional().describe("Criado pelo sistema"),
  title: z.string().min(1).max(120).default("Carrossel sem título").describe("Nome interno, não aparece nos slides"),
  format: z.enum(["portrait", "square"]).default("portrait").describe("portrait = 1080×1350 (4:5), square = 1080×1080"),
  theme: z.enum(["light", "dark"]).default("light"),
  profile: ProfileSchema,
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
