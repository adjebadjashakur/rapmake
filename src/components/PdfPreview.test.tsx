import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Profile } from "@/lib/api";
import { DEFAULT_PDF_SETTINGS } from "@/lib/pdfSettings";
import { PdfAppearanceSettings } from "./PdfAppearanceSettings";
import { PdfPreview } from "./PdfPreview";

const profile = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.test",
  school: "IFNTI",
  company: "Analytical Engines",
  schoolLogo: "logos/school.png",
  companyLogo: null,
  updatedAt: "2026-03-02T09:00:00.000Z",
} as Profile;

describe("aperçu PDF en direct", () => {
  it("affiche le vrai logo de l'établissement et la mention rapMake", () => {
    render(
      <PdfPreview
        settings={{ ...DEFAULT_PDF_SETTINGS, style: "ifnti" }}
        profile={profile}
      />,
    );

    const logo = screen.getByAltText("IFNTI");
    expect(logo).toBeInTheDocument();
    expect(logo.getAttribute("src")).toContain("/api/profile/logo/school?v=");
    expect(logo.getAttribute("src")).toContain(
      encodeURIComponent(profile.updatedAt),
    );
    expect(
      screen.getByText("Document généré avec rapMake."),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Garde" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("reflète le filigrane, le pied de page et masque la garde", () => {
    render(
      <PdfPreview
        settings={{
          ...DEFAULT_PDF_SETTINGS,
          showCover: false,
          watermarkText: "Brouillon interne",
          footerText: "Journal de stage 2026",
        }}
        profile={null}
      />,
    );

    expect(screen.queryByRole("tab", { name: "Garde" })).toBeNull();
    expect(screen.getByText("BROUILLON INTERNE")).toBeInTheDocument();
    expect(screen.getByText("Journal de stage 2026")).toBeInTheDocument();
  });

  it("applique le style IFNTI et ses couleurs par défaut", () => {
    const onChange = vi.fn();
    render(
      <PdfAppearanceSettings
        settings={DEFAULT_PDF_SETTINGS}
        profile={null}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Modèle école/ }));

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        style: "ifnti",
        accentColor: "#1870d8",
        secondaryColor: "#e04018",
        fontFamily: "helvetica",
      }),
    );
  });

  it("signale une couleur personnalisée invalide", () => {
    const onChange = vi.fn();
    render(
      <PdfAppearanceSettings
        settings={{ ...DEFAULT_PDF_SETTINGS, accentColor: "#12" }}
        profile={null}
        onChange={onChange}
      />,
    );

    expect(
      screen.getAllByText(/Couleur principale invalide/).length,
    ).toBeGreaterThan(0);
    const input = screen.getByLabelText(
      "Code hexadécimal — couleur principale",
    );
    fireEvent.change(input, { target: { value: "#123456" } });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ accentColor: "#123456" }),
    );
  });
});
