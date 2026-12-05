export type Run = { text: string; bold: boolean };
export type Line = Run[];
export type Paragraph = Line[];

export function parseRuns(line: string): Line {
  const runs: Run[] = [];
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (!part) continue;
    const bold = part.startsWith("**") && part.endsWith("**") && part.length > 4;
    runs.push({ text: bold ? part.slice(2, -2) : part, bold });
  }
  return runs;
}

export function parseText(text: string): Paragraph[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim().length > 0)
    .map((block) => block.split("\n").map(parseRuns));
}

export function plainText(text: string) {
  return text.replace(/\*\*([^*]+)\*\*/g, "$1");
}

export type Token = { text: string; bold: boolean };

export function lineTokens(line: Line): Token[] {
  return line.flatMap((run) => (run.text.match(/\s*\S+\s*|\s+/g) ?? []).map((text) => ({ text, bold: run.bold })));
}
