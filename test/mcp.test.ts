import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EXAMPLE } from "../src/core/schema.ts";

let dir: string;
let client: Client;

const textOf = (result: unknown) => JSON.parse((result as { content: { text: string }[] }).content[0]!.text);

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "carousel-mcp-"));
  client = new Client({ name: "test", version: "1" });
  await client.connect(
    new StdioClientTransport({ command: process.execPath, args: [path.resolve("bin/carousel.mjs"), "mcp"], env: { ...process.env, CAROUSEL_DATA: dir } as Record<string, string>, cwd: dir }),
  );
}, 30_000);
afterAll(async () => {
  await client?.close();
  await rm(dir, { recursive: true, force: true });
});

describe("MCP server", () => {
  it("lets an agent create, edit, preview and export", async () => {
    const tools = (await client.listTools()).tools.map((t) => t.name);
    expect(tools).toEqual(expect.arrayContaining(["carousel_create", "carousel_edit", "carousel_preview", "carousel_render", "carousel_inspect"]));

    const { id } = textOf(await client.callTool({ name: "carousel_create", arguments: { carousel: EXAMPLE } }));
    const edited = textOf(await client.callTool({ name: "carousel_edit", arguments: { id, ops: [{ op: "updateSlide", slide: "s2", set: { textSize: "md" } }] } }));
    expect(edited.slides).toEqual(["s1", "s2"]);
    const saved = textOf(await client.callTool({ name: "carousel_get", arguments: { id } }));
    expect(saved.slides[1].text).toContain("R$ 1.621");

    const preview = (await client.callTool({ name: "carousel_preview", arguments: { id, slide: 1 } })) as { content: { type: string; mimeType: string }[] };
    expect(preview.content[0], JSON.stringify(preview).slice(0, 300)).toMatchObject({ type: "image", mimeType: "image/png" });

    const rendered = textOf(await client.callTool({ name: "carousel_render", arguments: { id, kind: "png", outDir: path.join(dir, "out") } }));
    expect(rendered.files.map((f: string) => path.basename(f))).toEqual(["01-1080x1350.png", "02-1080x1350.png"]);
  }, 30_000);

  it("returns errors the agent can act on", async () => {
    const result = (await client.callTool({ name: "carousel_edit", arguments: { id: "nao-existe", ops: [{ op: "removeSlide", slide: "s1" }] } })) as { isError?: boolean };
    expect(result.isError).toBe(true);
  });
});
