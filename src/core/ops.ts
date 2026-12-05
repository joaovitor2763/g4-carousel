import { z } from "zod";
import { CarouselError, FORMAT_NAMES, parseCarousel, ProfileSchema, SlideImageSchema, SlideSchema, TEXT_SIZES, type Carousel } from "./schema.ts";

export const SettingsPatchSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  format: z.enum(FORMAT_NAMES).optional(),
  theme: z.enum(["light", "dark"]).optional(),
  style: z.enum(["post", "notes"]).optional(),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  notes: z.object({ date: z.string().max(60), dateOn: z.enum(["all", "first", "none"]), controls: z.boolean() }).partial().optional(),
  profile: z
    .object({
      name: z.string().min(1).max(60),
      handle: z.string().max(40),
      avatar: ProfileSchema.shape.avatar.unwrap().nullable().describe("null tira a foto"),
      verified: z.boolean(),
    })
    .partial()
    .optional(),
  header: z.object({ avatar: z.boolean(), name: z.boolean(), handle: z.boolean(), verified: z.boolean() }).partial().optional(),
  pageNumber: z.boolean().optional(),
  caption: z.string().max(2200).optional(),
});

const ImagePatchSchema = z
  .object({
    src: SlideImageSchema.shape.src,
    caption: z.string().max(120),
    fit: z.enum(["natural", "cover"]),
    rounded: z.boolean(),
    position: z.enum(["below", "above"]),
  })
  .partial();

export const SlidePatchSchema = z
  .object({
    text: z.string().max(2000),
    textSize: z.enum(TEXT_SIZES),
    align: z.enum(["top", "center"]),
    showHeader: z.boolean(),
    image: ImagePatchSchema.nullable().describe("Só os campos que mudam; mantém os outros. null tira a imagem"),
  })
  .partial();

export const OperationSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("settings"), set: SettingsPatchSchema }),
  z.object({ op: z.literal("updateSlide"), slide: z.string().describe("id do slide"), set: SlidePatchSchema }),
  z.object({ op: z.literal("addSlide"), at: z.number().int().min(0).optional().describe("posição, de 0; sem at entra no fim"), slide: SlideSchema }),
  z.object({ op: z.literal("removeSlide"), slide: z.string() }),
  z.object({ op: z.literal("moveSlide"), slide: z.string(), to: z.number().int().min(0) }),
  z.object({ op: z.literal("duplicateSlide"), slide: z.string() }),
]);

export type Operation = z.infer<typeof OperationSchema>;

function defined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

function slideIndex(carousel: Carousel, id: string) {
  const index = carousel.slides.findIndex((slide) => slide.id === id);
  if (index < 0) throw new CarouselError(`O slide ${id} não existe. Ids: ${carousel.slides.map((s) => s.id).join(", ")}`);
  return index;
}

function freshId(carousel: Carousel) {
  const used = new Set(carousel.slides.map((slide) => slide.id));
  let n = carousel.slides.length + 1;
  while (used.has(`s${n}`)) n += 1;
  return `s${n}`;
}

export function applyOperation(carousel: Carousel, input: unknown): Carousel {
  const parsed = OperationSchema.safeParse(input);
  if (!parsed.success) throw new CarouselError("Operação inválida", parsed.error.issues.map((i) => `${i.path.join(".") || "(raiz)"}: ${i.message}`));
  const op = parsed.data;
  const next = structuredClone(carousel);
  switch (op.op) {
    case "settings": {
      const { profile, header, notes, ...rest } = op.set;
      if (notes) next.notes = { ...next.notes, ...defined(notes) };
      Object.assign(next, defined(rest));
      if (profile) {
        const { avatar, ...fields } = profile;
        next.profile = { ...next.profile, ...defined(fields) };
        if (avatar === null) delete next.profile.avatar;
        else if (avatar !== undefined) next.profile.avatar = avatar;
      }
      if (header) next.header = { ...next.header, ...defined(header) };
      break;
    }
    case "updateSlide": {
      const index = slideIndex(next, op.slide);
      const current = next.slides[index]!;
      const { image, ...rest } = op.set;
      const merged = { ...current, ...defined(rest) };
      if (image === null) delete merged.image;
      else if (image !== undefined) {
        if (!image.src && !merged.image?.src) throw new CarouselError(`Slide ${op.slide}: a imagem nova precisa de src.`);
        merged.image = SlideImageSchema.parse({ ...merged.image, ...defined(image) });
      }
      next.slides[index] = merged;
      break;
    }
    case "addSlide": {
      const slide = { ...op.slide, id: op.slide.id && !next.slides.some((s) => s.id === op.slide.id) ? op.slide.id : freshId(next) };
      next.slides.splice(op.at ?? next.slides.length, 0, slide);
      break;
    }
    case "removeSlide": {
      if (next.slides.length === 1) throw new CarouselError("Um carrossel precisa de pelo menos um slide.");
      next.slides.splice(slideIndex(next, op.slide), 1);
      break;
    }
    case "moveSlide": {
      const [slide] = next.slides.splice(slideIndex(next, op.slide), 1);
      next.slides.splice(Math.min(op.to, next.slides.length), 0, slide!);
      break;
    }
    case "duplicateSlide": {
      const index = slideIndex(next, op.slide);
      next.slides.splice(index + 1, 0, { ...structuredClone(next.slides[index]!), id: freshId(next) });
      break;
    }
  }
  return parseCarousel(next);
}

export function applyOperations(carousel: Carousel, ops: unknown[]) {
  return ops.reduce<Carousel>((current, op) => applyOperation(current, op), carousel);
}
