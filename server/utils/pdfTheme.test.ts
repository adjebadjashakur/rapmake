// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  DEFAULT_PDF_SETTINGS,
  PDF_STYLE_DEFAULT_COLORS,
  PDF_STYLE_DEFAULT_FONTS,
  PDF_STYLE_DEFAULT_SECONDARY_COLORS,
  buildPalette,
  ensureDark,
  hexToRgb,
  mixRgb,
  resolvePdfSettings,
} from "./pdfTheme";

describe("thème PDF", () => {
  it("complète les réglages manquants avec les valeurs par défaut", () => {
    expect(resolvePdfSettings(null)).toEqual(DEFAULT_PDF_SETTINGS);
    expect(resolvePdfSettings({})).toEqual(DEFAULT_PDF_SETTINGS);

    const resolved = resolvePdfSettings({ style: "academique" });
    expect(resolved.style).toBe("academique");
    expect(resolved.accentColor).toBe(PDF_STYLE_DEFAULT_COLORS.academique);
    expect(resolved.secondaryColor).toBe(
      PDF_STYLE_DEFAULT_SECONDARY_COLORS.academique,
    );
    expect(resolved.fontFamily).toBe(PDF_STYLE_DEFAULT_FONTS.academique);
    expect(resolved.showCover).toBe(true);
    expect(resolved.showVisa).toBe(true);
    expect(resolved.showPageNumbers).toBe(true);
    expect(resolved.watermarkText).toBe("");
    expect(resolved.footerText).toBe("");
  });

  it("propose le modèle IFNTI avec la palette de l'établissement", () => {
    const resolved = resolvePdfSettings({ style: "ifnti" });
    expect(resolved.accentColor).toBe("#1870d8");
    expect(resolved.secondaryColor).toBe("#e04018");
    expect(resolved.fontFamily).toBe("helvetica");
    expect(resolved.coverTone).toBe("auto");
    expect(resolved.logoSize).toBe("medium");
  });

  it("préserve les options valides et normalise les couleurs", () => {
    const resolved = resolvePdfSettings({
      style: "moderne",
      accentColor: "#AABBCC",
      secondaryColor: "#FF8800",
      alignment: "justify",
      layout: "compact",
      fontFamily: "courier",
      coverTone: "dark",
      logoSize: "large",
      watermarkText: "  Brouillon  ",
      footerText: "  Journal de stage  ",
      showCover: false,
      showToc: false,
      showLogos: false,
      showStageInfo: false,
      showConfidentiality: false,
      showVisa: false,
      showFooter: false,
      showPageNumbers: false,
      showContact: false,
    });
    expect(resolved).toEqual({
      style: "moderne",
      accentColor: "#aabbcc",
      secondaryColor: "#ff8800",
      alignment: "justify",
      layout: "compact",
      fontFamily: "courier",
      coverTone: "dark",
      logoSize: "large",
      watermarkText: "Brouillon",
      footerText: "Journal de stage",
      showCover: false,
      showToc: false,
      showLogos: false,
      showStageInfo: false,
      showConfidentiality: false,
      showVisa: false,
      showFooter: false,
      showPageNumbers: false,
      showContact: false,
    });
  });

  it("remplace les valeurs invalides par les valeurs par défaut", () => {
    const resolved = resolvePdfSettings({
      style: "inconnu" as never,
      accentColor: "rouge",
      secondaryColor: "orange",
      alignment: "right" as never,
      layout: "large" as never,
      fontFamily: "comic" as never,
      coverTone: "neon" as never,
      logoSize: "geant" as never,
    });
    expect(resolved).toEqual(DEFAULT_PDF_SETTINGS);
  });

  it("tronque les textes libres trop longs", () => {
    const resolved = resolvePdfSettings({
      watermarkText: "x".repeat(80),
      footerText: "y".repeat(200),
    });
    expect(resolved.watermarkText).toHaveLength(40);
    expect(resolved.footerText).toHaveLength(90);
  });

  it("reste compatible avec les anciens réglages partiels", () => {
    const legacy = resolvePdfSettings({
      style: "classique",
      accentColor: "#047857",
      showFooter: false,
    });
    expect(legacy.accentColor).toBe("#047857");
    expect(legacy.secondaryColor).toBe(
      PDF_STYLE_DEFAULT_SECONDARY_COLORS.classique,
    );
    expect(legacy.fontFamily).toBe("helvetica");
    expect(legacy.showPageNumbers).toBe(false);
    expect(legacy.watermarkText).toBe("");
  });

  it("convertit les couleurs hexadécimales en RGB", () => {
    expect(hexToRgb("#1f3a5f")).toEqual([31, 58, 95]);
    expect(hexToRgb("#FFFFFF")).toEqual([255, 255, 255]);
    expect(hexToRgb("#000000")).toEqual([0, 0, 0]);
    expect(hexToRgb("invalide")).toEqual(
      hexToRgb(DEFAULT_PDF_SETTINGS.accentColor),
    );
    expect(mixRgb([0, 0, 0], [255, 255, 255], 0.5)).toEqual([128, 128, 128]);
    expect(mixRgb([0, 0, 0], [255, 255, 255], 2)).toEqual([255, 255, 255]);
  });

  it("assombrit les couleurs claires et construit une palette lisible", () => {
    const dark = ensureDark([250, 240, 200]);
    expect(dark[0]).toBeLessThan(250);
    expect(dark[1]).toBeLessThan(240);
    expect(dark[2]).toBeLessThan(200);

    const palette = buildPalette({
      ...DEFAULT_PDF_SETTINGS,
      accentColor: "#facc15",
    });
    expect(palette.accent).toEqual([250, 204, 21]);
    expect(palette.primary[0]).toBeLessThan(180);
    expect(palette.cardBg[0]).toBeGreaterThan(palette.accent[0]);
    expect(palette.grey).toEqual([107, 117, 133]);
  });
});
