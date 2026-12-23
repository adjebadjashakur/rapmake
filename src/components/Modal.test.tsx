import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog, Modal } from "./Modal";

describe("modales maison", () => {
  it("affiche une modale accessible et se ferme avec Échap", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open onClose={onClose} title="Configuration" description="Détails">
        <p>Contenu</p>
      </Modal>,
    );

    const dialog = screen.getByRole("dialog", { name: "Configuration" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("Détails")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <Modal
        open={false}
        onClose={onClose}
        title="Configuration"
        description="Détails"
      >
        <p>Contenu</p>
      </Modal>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("se ferme au clic sur le voile mais pas dans le panneau", () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Titre">
        <button type="button">Action</button>
      </Modal>,
    );
    fireEvent.mouseDown(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("confirme une action asynchrone en affichant l'état occupé", async () => {
    let resolveConfirm: (() => void) | undefined;
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveConfirm = resolve;
        }),
    );
    const onClose = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Supprimer ?"
        description="Action définitive"
        confirmLabel="Supprimer"
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    const busyButton = screen.getByRole("button", { name: "Traitement…" });
    expect(busyButton).toBeDisabled();
    fireEvent.click(busyButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(onClose).not.toHaveBeenCalled();

    resolveConfirm?.();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Supprimer" })).toBeEnabled(),
    );
  });

  it("gère l'ouverture et la fermeture depuis un composant contrôlé", () => {
    function Demo() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Ouvrir
          </button>
          <ConfirmDialog
            open={open}
            title="Confirmer"
            onClose={() => setOpen(false)}
            onConfirm={() => setOpen(false)}
          />
        </>
      );
    }
    render(<Demo />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));
    expect(
      screen.getByRole("dialog", { name: "Confirmer" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
