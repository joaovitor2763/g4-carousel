import { crc32, deflateSync } from "node:zlib";

export type Raster = { data: Uint8Array; width: number; height: number };

export function zipStore(entries: { name: string; bytes: Uint8Array }[]) {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const { name, bytes } of entries) {
    const file = Buffer.from(name, "utf8");
    const crc = crc32(bytes);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(bytes.byteLength, 18);
    local.writeUInt32LE(bytes.byteLength, 22);
    local.writeUInt16LE(file.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(bytes.byteLength, 20);
    entry.writeUInt32LE(bytes.byteLength, 24);
    entry.writeUInt16LE(file.length, 28);
    entry.writeUInt32LE(offset, 42);
    chunks.push(local, file, bytes);
    central.push(entry, file);
    offset += local.length + file.length + bytes.byteLength;
  }
  const size = central.reduce((total, part) => total + part.byteLength, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...chunks, ...central, end]));
}

function pdfText(text: string) {
  const utf16 = Buffer.from(`﻿${text}`, "utf16le").swap16();
  return `<${utf16.toString("hex")}>`;
}

function rgb({ data, width, height }: Raster) {
  const out = Buffer.alloc(width * height * 3);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    const alpha = data[i + 3]! / 255;
    out[j] = Math.round(data[i]! * alpha + 255 * (1 - alpha));
    out[j + 1] = Math.round(data[i + 1]! * alpha + 255 * (1 - alpha));
    out[j + 2] = Math.round(data[i + 2]! * alpha + 255 * (1 - alpha));
  }
  return deflateSync(out, { level: 6 });
}

export function pdfFromRasters(pages: Raster[], size: { width: number; height: number }, title: string) {
  const parts: Buffer[] = [Buffer.from("%PDF-1.7\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  const offsets: number[] = [];
  let length = parts[0]!.length;
  const object = (id: number, head: string, stream?: Buffer) => {
    offsets[id] = length;
    const chunk = stream
      ? Buffer.concat([Buffer.from(`${id} 0 obj\n${head.replace(/>>$/, `/Length ${stream.length}>>`)}\nstream\n`, "latin1"), stream, Buffer.from("\nendstream\nendobj\n", "latin1")])
      : Buffer.from(`${id} 0 obj\n${head}\nendobj\n`, "latin1");
    parts.push(chunk);
    length += chunk.length;
  };
  const pageIds = pages.map((_, i) => 4 + i * 3);
  object(1, "<</Type/Catalog/Pages 2 0 R>>");
  object(2, `<</Type/Pages/Count ${pages.length}/Kids[${pageIds.map((id) => `${id} 0 R`).join(" ")}]>>`);
  object(3, `<</Title${pdfText(title)}/Creator(g4-carousel)>>`);
  pages.forEach((page, i) => {
    const id = pageIds[i]!;
    object(id, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${size.width} ${size.height}]/Resources<</XObject<</Im0 ${id + 2} 0 R>>>>/Contents ${id + 1} 0 R>>`);
    object(id + 1, "<<>>", Buffer.from(`q ${size.width} 0 0 ${size.height} 0 0 cm /Im0 Do Q`, "latin1"));
    object(id + 2, `<</Type/XObject/Subtype/Image/Width ${page.width}/Height ${page.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/FlateDecode>>`, rgb(page));
  });
  const count = 4 + pages.length * 3;
  const xref = [`xref\n0 ${count}\n0000000000 65535 f \n`, ...Array.from({ length: count - 1 }, (_, i) => `${String(offsets[i + 1]).padStart(10, "0")} 00000 n \n`)].join("");
  parts.push(Buffer.from(`${xref}trailer\n<</Size ${count}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${length}\n%%EOF\n`, "latin1"));
  return new Uint8Array(Buffer.concat(parts));
}
