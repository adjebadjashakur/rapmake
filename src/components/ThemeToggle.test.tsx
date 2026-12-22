import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { ThemeToggle } from "./ThemeToggle";

describe("ThemeToggle", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "";
  });

  it("active le thème sombre et le mémorise", () => {
    render(<ThemeToggle />);
    const button = screen.getByRole("button", {
      name: "Activer le thème sombre",
    });
    fireEvent.click(button);

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("rapmake.theme")).toBe("dark");
    expect(
      screen.getByRole("button", { name: "Activer le thème clair" }),
    ).toBeInTheDocument();
  });

  it("repasse en thème clair au second clic", () => {
    render(<ThemeToggle />);
    fireEvent.click(
      screen.getByRole("button", { name: "Activer le thème sombre" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Activer le thème clair" }),
    );

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("rapmake.theme")).toBe("light");
  });
});
