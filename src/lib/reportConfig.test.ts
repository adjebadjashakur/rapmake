import { describe, expect, it } from "vitest";

import {
  BUILTIN_REPORT_CHAPTERS,
  DEFAULT_REPORT_CONFIG,
  resolveReportConfig,
} from "./reportConfig";

describe("configuration des chapitres de rapport", () => {
  it("retourne les 10 chapitres intégrés par défaut", () => {
    const config = resolveReportConfig(null);
    expect(config.chapters).toHaveLength(10);
    expect(config.chapters.map((chapter) => chapter.id)).toEqual(
      BUILTIN_REPORT_CHAPTERS.map((chapter) => chapter.id),
    );
    expect(
      config.chapters.find((chapter) => chapter.id === "needsHelp"),
    ).toMatchObject({
      label: "Besoin d'aide ou de support ?",
      type: "boolean",
      enabled: true,
    });
    expect(resolveReportConfig(undefined)).toEqual(DEFAULT_REPORT_CONFIG);
    expect(resolveReportConfig({ chapters: [] }).chapters).toHaveLength(10);
  });

  it("conserve l'ordre, les libellés et les options, puis complète les manquants", () => {
    const config = resolveReportConfig({
      chapters: [
        {
          id: "summary",
          label: "  Synthèse de la journée  ",
          type: "textarea",
          enabled: false,
        },
        {
          id: "custom_stack",
          label: "Stack utilisée",
          type: "list",
          enabled: true,
        },
        {
          id: "custom_remarque",
          label: "",
          type: "text",
          enabled: true,
        },
      ],
    });

    expect(config.chapters).toHaveLength(12);
    expect(config.chapters[0]).toEqual({
      id: "summary",
      label: "Synthèse de la journée",
      type: "textarea",
      enabled: false,
    });
    expect(config.chapters[1]).toEqual({
      id: "custom_stack",
      label: "Stack utilisée",
      type: "list",
      enabled: true,
    });
    expect(config.chapters[2]).toMatchObject({
      id: "custom_remarque",
      label: "Chapitre",
      type: "text",
      enabled: true,
    });
    const ids = config.chapters.map((chapter) => chapter.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining(
        BUILTIN_REPORT_CHAPTERS.map((chapter) => chapter.id),
      ),
    );
  });

  it("ignore les entrées invalides et normalise les types interdits", () => {
    const config = resolveReportConfig({
      chapters: [
        null as never,
        { id: "", label: "Vide", type: "text", enabled: true },
        { id: "custom_bad!", label: "Invalide", type: "text", enabled: true },
        { id: "summary", label: "Premier", type: "boolean", enabled: true },
        { id: "summary", label: "Doublon", type: "text", enabled: true },
        { id: "needsHelp", label: "Aide", type: "text", enabled: true },
        { id: "custom_oui", label: "Oui", type: "boolean", enabled: true },
        {
          id: `custom_${"x".repeat(41)}`,
          label: "Trop long",
          type: "text",
          enabled: true,
        },
        {
          id: "custom_long_label",
          label: "L".repeat(120),
          type: "inconnu" as never,
          enabled: true,
        },
      ],
    });

    const ids = config.chapters.map((chapter) => chapter.id);
    expect(ids).not.toContain("");
    expect(ids).not.toContain("custom_bad!");
    expect(ids).not.toContain(`custom_${"x".repeat(41)}`);
    expect(ids.filter((id) => id === "summary")).toHaveLength(1);
    expect(
      config.chapters.find((chapter) => chapter.id === "summary"),
    ).toMatchObject({ label: "Premier", type: "textarea", enabled: true });
    expect(
      config.chapters.find((chapter) => chapter.id === "needsHelp"),
    ).toMatchObject({ label: "Aide", type: "boolean", enabled: true });
    expect(
      config.chapters.find((chapter) => chapter.id === "custom_oui"),
    ).toMatchObject({ type: "textarea" });
    expect(
      config.chapters.find((chapter) => chapter.id === "custom_long_label"),
    ).toMatchObject({
      label: "L".repeat(80),
      type: "text",
      enabled: true,
    });
  });
});
