import "@testing-library/jest-dom/vitest";

class MemoryStorage implements Storage {
  private items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.get(String(key)) ?? null;
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(String(key));
  }

  setItem(key: string, value: string): void {
    this.items.set(String(key), String(value));
  }
}

if (typeof window !== "undefined") {
  // Node >= 25 expose un getter global `localStorage` vide qui masque celui de jsdom.
  for (const key of ["localStorage", "sessionStorage"] as const) {
    try {
      const existing = window[key] as Storage | undefined;
      const storage =
        existing && typeof existing.getItem === "function"
          ? existing
          : new MemoryStorage();
      Object.defineProperty(globalThis, key, {
        value: storage,
        configurable: true,
        writable: true,
      });
    } catch {
      // environnement sans stockage : les tests concernés le simulent
    }
  }

  Object.defineProperty(window, "scrollTo", {
    writable: true,
    value: () => {},
  });

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
