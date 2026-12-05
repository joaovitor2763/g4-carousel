import { AtSign, BadgeCheck, Hash, Image as ImageIcon, LayoutGrid, Moon, NotebookPen, PanelsTopLeft, Sun, Type } from "lucide-react";
import type { Carousel } from "../../src/core/schema.ts";
import { X_MAX_IMAGES, type DeviceTheme, type Platform } from "./FeedSimulator";
import { ImagePicker } from "./ImagePicker";
import { Card, Notice, Segmented, Swatches, TextArea, TextInput, Toggle } from "./ui";

const ACCENTS = ["#FFD60A", "#FF9F0A", "#30D158", "#0A84FF", "#BF5AF2", "#FF375F"];

export const FORMAT_OPTIONS = [
  { value: "portrait", label: "4:5", hint: "Instagram" },
  { value: "tall", label: "3:4", hint: "Retrato" },
  { value: "square", label: "1:1", hint: "Quadrado" },
] as const;

type PanelProps = { carousel: Carousel; set: (patch: Partial<Carousel>) => void };

export function StyleTab({ carousel, set }: PanelProps) {
  return (
    <Card title="Estilo e cores">
      <Segmented
        label="Estilo"
        value={carousel.style}
        onChange={(style) => set({ style })}
        options={[
          { value: "post", label: "Post com perfil", icon: <PanelsTopLeft /> },
          { value: "notes", label: "Nota", icon: <NotebookPen /> },
        ]}
      />
      <Segmented label="Formato" value={carousel.format} onChange={(format) => set({ format })} options={FORMAT_OPTIONS.map(({ value, label, hint }) => ({ value, label, title: hint }))} />
      <Segmented
        label="Tema do slide"
        value={carousel.theme}
        onChange={(theme) => set({ theme })}
        options={[
          { value: "light", label: "Claro", icon: <Sun /> },
          { value: "dark", label: "Escuro", icon: <Moon /> },
        ]}
      />
      <Swatches label="Cor de destaque" value={carousel.accent} onChange={(accent) => set({ accent })} colors={ACCENTS} />
    </Card>
  );
}

function AccountFields({ carousel, set }: PanelProps) {
  const profile = carousel.profile;
  return (
    <>
      <TextInput label="Nome" value={profile.name} onChange={(name) => set({ profile: { ...profile, name } })} maxLength={60} />
      <TextInput label="Usuário" prefix="@" value={profile.handle} onChange={(handle) => set({ profile: { ...profile, handle: handle.replace(/^@/, "") } })} />
      <ImagePicker label="Foto do perfil" round value={profile.avatar} onChange={(avatar) => set({ profile: { ...profile, avatar } })} />
      <Toggle icon={<BadgeCheck />} label="Conta verificada" checked={profile.verified} onChange={(verified) => set({ profile: { ...profile, verified } })} />
    </>
  );
}

export function ProfileTab({ carousel, set }: PanelProps) {
  const header = carousel.header;
  return (
    <>
      <Card title="Perfil">
        <AccountFields carousel={carousel} set={set} />
      </Card>
      <Card title="O que aparece no slide">
        <div className="flex flex-col gap-2">
          <Toggle icon={<ImageIcon />} label="Foto" checked={header.avatar} onChange={(avatar) => set({ header: { ...header, avatar } })} />
          <Toggle icon={<Type />} label="Nome" checked={header.name} onChange={(name) => set({ header: { ...header, name } })} />
          <Toggle icon={<AtSign />} label="Usuário" checked={header.handle} onChange={(handle) => set({ header: { ...header, handle } })} />
          <Toggle icon={<BadgeCheck />} label="Selo de verificado" checked={header.verified} onChange={(verified) => set({ header: { ...header, verified } })} />
          <Toggle icon={<Hash />} label="Número da página" checked={carousel.pageNumber} onChange={(pageNumber) => set({ pageNumber })} />
        </div>
      </Card>
    </>
  );
}

export function NoteTab({ carousel, set }: PanelProps) {
  const notes = carousel.notes;
  return (
    <Card title="Nota">
      <TextInput label="Data no topo" hint="opcional" value={notes.date} onChange={(date) => set({ notes: { ...notes, date } })} placeholder="4 de dezembro de 2026 às 7:12" maxLength={60} />
      {notes.date.trim() && (
        <Segmented
          label="Mostrar a data"
          value={notes.dateOn}
          onChange={(dateOn) => set({ notes: { ...notes, dateOn } })}
          options={[
            { value: "all", label: "Todos" },
            { value: "first", label: "Só no 1º" },
            { value: "none", label: "Esconder" },
          ]}
        />
      )}
      <div className="flex flex-col gap-2">
        <Toggle icon={<LayoutGrid />} label="Botões e barra de ferramentas" checked={notes.controls} onChange={(controls) => set({ notes: { ...notes, controls } })} />
        <Toggle icon={<Hash />} label="Número da página" checked={carousel.pageNumber} onChange={(pageNumber) => set({ pageNumber })} />
      </div>
    </Card>
  );
}

type FeedProps = PanelProps & { platform: Platform; setPlatform: (p: Platform) => void; theme: DeviceTheme; setTheme: (t: DeviceTheme) => void };

export function FeedPanel({ carousel, set, platform, setPlatform, theme, setTheme }: FeedProps) {
  const hidden = carousel.slides.length - X_MAX_IMAGES;
  return (
    <>
      <Card title="Como aparece no feed">
        <Segmented
          label="Rede"
          value={platform}
          onChange={setPlatform}
          options={[
            { value: "instagram", label: "Instagram" },
            { value: "x", label: "X (Twitter)" },
          ]}
        />
        <Segmented
          label="Tema do aplicativo"
          value={theme}
          onChange={setTheme}
          options={[
            { value: "light", label: "Claro", icon: <Sun /> },
            { value: "dark", label: "Escuro", icon: <Moon /> },
          ]}
        />
        {platform === "x" && hidden > 0 && (
          <Notice>
            O X mostra até {X_MAX_IMAGES} imagens por post. {hidden === 1 ? `O slide ${X_MAX_IMAGES + 1} fica de fora.` : `Os slides ${X_MAX_IMAGES + 1} a ${carousel.slides.length} ficam de fora.`} Para mostrar todos, publique o PDF ou divida em uma sequência.
          </Notice>
        )}
        <TextArea
          label="Legenda do post"
          value={carousel.caption}
          onChange={(caption) => set({ caption })}
          maxLength={2200}
          placeholder="O texto que acompanha o carrossel no feed. #hashtags e @menções ficam coloridas."
          hint={
            platform === "x" && carousel.caption.length > 280 ? (
              <Notice>O X limita posts comuns a 280 caracteres. Esta legenda tem {carousel.caption.length}.</Notice>
            ) : (
              <span className="text-xs text-soft">A legenda não entra nos slides. Ela fica salva com o carrossel.</span>
            )
          }
        />
      </Card>
      <Card title="Conta que publica">
        <AccountFields carousel={carousel} set={set} />
      </Card>
    </>
  );
}
