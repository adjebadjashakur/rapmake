import { Loader2 } from "lucide-react";

/** Indicateur de chargement plein bloc, partagé par les pages. */
export function Loader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}
