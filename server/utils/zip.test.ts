// @vitest-environment node
import { randomBytes } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import { createZip } from "./zip";

type DecodedEntry = { path: string; data: Buffer };

/** Décode les entrées locales d'une archive ZIP produite par `createZip`. */
function readZip(buffer: Buffer): DecodedEntry[] {
  const entries: DecodedEntry[] = [];
  let offset = 0;
  while (buffer.readUInt32LE(offset) === 0x04034b50) {
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const path = buffer
      .subarray(offset + 30, offset + 30 + nameLength)
      .toString("utf8");
    const dataStart = offset + 30 + nameLength + extraLength;
    const payload = buffer.subarray(dataStart, dataStart + compressedSize);
    entries.push({
      path,
      data: method === 8 ? inflateRawSync(payload) : Buffer.from(payload),
    });
    offset = dataStart + compressedSize;
  }
  return entries;
}

describe("création d'archive ZIP", () => {
  it("produit une archive valide avec les entrées fournies", () => {
    const buffer = createZip([
      {
        path: "journal-de-stage.md",
        data: "# Journal\n",
        date: new Date(2026, 2, 2, 9, 30),
      },
      {
        path: "rapports/2026-03-02/rapport.pdf",
        data: Buffer.from("%PDF-1.4"),
      },
      { path: "dossier/été.json", data: '{"été":true}' },
    ]);

    expect(buffer.subarray(0, 4).toString("hex")).toBe("504b0304");
    const entries = readZip(buffer);
    expect(entries.map((entry) => entry.path)).toEqual([
      "journal-de-stage.md",
      "rapports/2026-03-02/rapport.pdf",
      "dossier/été.json",
    ]);
    expect(entries[0]?.data.toString("utf8")).toBe("# Journal\n");
    expect(entries[1]?.data.toString("utf8")).toBe("%PDF-1.4");
    expect(entries[2]?.data.toString("utf8")).toBe('{"été":true}');

    // Enregistrement de fin de répertoire central présent et cohérent.
    const endOffset = buffer.length - 22;
    expect(buffer.readUInt32LE(endOffset)).toBe(0x06054b50);
    expect(buffer.readUInt16LE(endOffset + 10)).toBe(3);
    expect(buffer.readUInt16LE(endOffset + 8)).toBe(3);
  });

  it("normalise les chemins, ignore les doublons et accepte une archive vide", () => {
    const buffer = createZip([
      { path: "\\rapport\\note.txt", data: "premier" },
      { path: "/rapport/note.txt", data: "doublon" },
      { path: "", data: "ignoré" },
      { path: "sous-dossier/lisible.txt", data: "ok" },
    ]);
    const entries = readZip(buffer);
    expect(entries.map((entry) => entry.path)).toEqual([
      "rapport/note.txt",
      "sous-dossier/lisible.txt",
    ]);
    expect(entries[0]?.data.toString("utf8")).toBe("premier");

    const empty = createZip([]);
    expect(empty.length).toBe(22);
    expect(empty.readUInt32LE(0)).toBe(0x06054b50);
    expect(empty.readUInt16LE(10)).toBe(0);
  });

  it("utilise le stockage brut pour les données incompressibles", () => {
    const random = randomBytes(256);
    const buffer = createZip([{ path: "binaire.dat", data: random }]);
    expect(buffer.readUInt16LE(8)).toBe(0);
    const [entry] = readZip(buffer);
    expect(entry?.data.equals(random)).toBe(true);
  });
});
