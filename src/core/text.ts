export type Run = { text: string; bold: boolean; highlight: boolean; accent?: boolean };
export type Line = Run[];
export type BlockKind = "title" | "section" | "subtitle" | "item" | "paragraph";
export type Block = { kind: BlockKind; lines: Line[]; afterBlank: boolean };

export function parseRuns(line: string, base: { bold?: boolean } = {}): Line {
  const runs: Run[] = [];
  for (const part of line.split(/(\*\*[^*]+\*\*|==[^=]+==)/g)) {
    if (!part) continue;
    const bold = part.length > 4 && part.startsWith("**") && part.endsWith("**");
    const highlight = part.length > 4 && part.startsWith("==") && part.endsWith("==");
    runs.push({ text: bold || highlight ? part.slice(2, -2) : part, bold: bold || !!base.bold, highlight });
  }
  return runs;
}

const HEADINGS: [RegExp, BlockKind][] = [
  [/^###\s+/, "subtitle"],
  [/^##\s+/, "section"],
  [/^#\s+/, "title"],
  [/^(?:[-•]|\*(?!\*))\s+/, "item"],
];

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: Line[] | undefined;
  let blank = false;
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      paragraph = undefined;
      blank = blocks.length > 0;
      continue;
    }
    const heading = HEADINGS.find(([pattern]) => pattern.test(line));
    if (heading) {
      const [pattern, kind] = heading;
      const content = line.replace(pattern, "");
      let runs = parseRuns(content, { bold: kind !== "item" });
      if (kind === "section") {
        const number = /^(\d+[.)]?)\s+/.exec(content);
        if (number) runs = [{ text: `${number[1]} `, bold: true, highlight: false, accent: true }, ...parseRuns(content.slice(number[0].length), { bold: true })];
      }
      blocks.push({ kind, lines: [runs], afterBlank: blank });
      paragraph = undefined;
    } else if (paragraph) {
      paragraph.push(parseRuns(line));
    } else {
      paragraph = [parseRuns(line)];
      blocks.push({ kind: "paragraph", lines: paragraph, afterBlank: blank });
    }
    blank = false;
  }
  return blocks;
}

export function plainText(text: string) {
  return text.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/==([^=]+)==/g, "$1");
}

export type Token = { text: string; bold: boolean; highlight: boolean; accent?: boolean };

export function lineTokens(line: Line): Token[] {
  return line.flatMap((run) => (run.text.match(/\s*\S+\s*|\s+/g) ?? []).map((text) => ({ text, bold: run.bold, highlight: run.highlight, accent: run.accent })));
}

export type Typography = { size: number; lineHeight: number; gap: number; indent: number };

export function typography(block: Block, previous: Block | undefined, base: number, style: "post" | "notes"): Typography {
  const body = style === "notes" ? 1.45 : 1.28;
  const paragraphGap = style === "notes" ? 0.7 : 0.9;
  const first = !previous;
  switch (block.kind) {
    case "title":
      return { size: base * 1.75, lineHeight: 1.16, gap: first ? 0 : base * 0.9, indent: 0 };
    case "section":
      return { size: base * 1.35, lineHeight: 1.2, gap: first ? 0 : base * 1.15, indent: 0 };
    case "subtitle":
      return { size: base * 1.08, lineHeight: 1.3, gap: first ? 0 : base * (previous?.kind === "section" ? 0.6 : 0.85), indent: 0 };
    case "item":
      return { size: base, lineHeight: body, gap: first ? 0 : base * (previous?.kind === "item" && !block.afterBlank ? 0.12 : block.afterBlank ? paragraphGap : 0.3), indent: base * 1.1 };
    case "paragraph":
      return { size: base, lineHeight: body, gap: first ? 0 : base * (block.afterBlank ? paragraphGap : previous?.kind === "title" ? 0.45 : 0.3), indent: 0 };
  }
}
