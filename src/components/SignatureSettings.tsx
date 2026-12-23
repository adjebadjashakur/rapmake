import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Save, Trash2, Upload } from "lucide-react";

import {
  apiDeleteSignature,
  apiDeleteSupervisorSignature,
  apiGetProfile,
  apiSaveProfile,
  apiSignatureUrl,
  apiSupervisorSignatureUrl,
  apiUploadSignature,
  apiUploadSupervisorSignature,
  type Profile,
} from "@/lib/api";
import { ConfirmDialog } from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type SignatureSignerKind = "intern" | "supervisor";

const MAX_SIGNATURE_SIZE = 2 * 1024 * 1024;

const COPY: Record<
  SignatureSignerKind,
  {
    title: string;
    description: string;
    sectionLabel: string;
    imageAlt: string;
    nameLabel: string;
    namePlaceholder: string;
    nameHint: string;
    roleLabel: string;
    rolePlaceholder: string;
    roleHint: string;
    imageSavedToast: string;
    imageRemovedToast: string;
    infoSavedToast: string;
    deleteTitle: string;
    deleteDescription: string;
    deleteConfirmLabel: string;
  }
> = {
  intern: {
    title: "Signature du stagiaire",
    description:
      "Image de votre signature (PNG ou JPEG, 2 Mo maximum), votre nom et votre fonction. Vous pourrez l’inclure dans chaque rapport depuis le formulaire.",
    sectionLabel: "du stagiaire",
    imageAlt: "Signature électronique du stagiaire",
    nameLabel: "Nom du signataire",
    namePlaceholder: "Ex. : Ada Lovelace",
    nameHint: "Par défaut : votre prénom et nom du profil.",
    roleLabel: "Fonction du signataire",
    rolePlaceholder: "Ex. : Développeuse stagiaire",
    roleHint: "Par défaut : votre poste renseigné dans les paramètres.",
    imageSavedToast: "Image de la signature du stagiaire enregistrée",
    imageRemovedToast: "Signature du stagiaire supprimée",
    infoSavedToast: "Informations de signature du stagiaire enregistrées",
    deleteTitle: "Supprimer la signature du stagiaire ?",
    deleteDescription:
      "L’image de signature du stagiaire sera retirée du profil. Les rapports déjà générés ne sont pas modifiés.",
    deleteConfirmLabel: "Supprimer la signature",
  },
  supervisor: {
    title: "Signature du maître de stage",
    description:
      "Image de la signature du maître de stage (PNG ou JPEG, 2 Mo maximum), son nom et sa fonction. Vous pourrez l’inclure dans chaque rapport pour le faire contresigner.",
    sectionLabel: "du maître de stage",
    imageAlt: "Signature électronique du maître de stage",
    nameLabel: "Nom du maître de stage",
    namePlaceholder: "Ex. : Charles Babbage",
    nameHint: "Par défaut : le maître de stage renseigné dans les paramètres.",
    roleLabel: "Fonction du maître de stage",
    rolePlaceholder: "Ex. : Directeur technique",
    roleHint: "Par défaut : « Maître de stage ».",
    imageSavedToast: "Image de la signature du maître de stage enregistrée",
    imageRemovedToast: "Signature du maître de stage supprimée",
    infoSavedToast: "Informations de signature du maître de stage enregistrées",
    deleteTitle: "Supprimer la signature du maître de stage ?",
    deleteDescription:
      "L’image de signature du maître de stage sera retirée du profil. Les rapports déjà générés ne sont pas modifiés.",
    deleteConfirmLabel: "Supprimer la signature",
  },
};

function message(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function SignatureSettings({
  kind,
  profile,
  onProfileChange,
}: {
  kind: SignatureSignerKind;
  profile: Profile | null;
  onProfileChange: (profile: Profile) => void;
}) {
  const copy = COPY[kind];
  const isSupervisor = kind === "supervisor";
  const profileName = isSupervisor
    ? profile?.supervisorSignatureName
    : profile?.signatureName;
  const profileRole = isSupervisor
    ? profile?.supervisorSignatureRole
    : profile?.signatureRole;
  const [name, setName] = useState(profileName ?? "");
  const [role, setRole] = useState(profileRole ?? "");
  const [savingInfo, setSavingInfo] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const hasImage = Boolean(
    isSupervisor ? profile?.supervisorSignatureImage : profile?.signatureImage,
  );
  const imageUrl = isSupervisor
    ? apiSupervisorSignatureUrl(profile?.updatedAt)
    : apiSignatureUrl(profile?.updatedAt);
  const dirty = name !== (profileName ?? "") || role !== (profileRole ?? "");

  async function saveInfo(event: FormEvent) {
    event.preventDefault();
    setSavingInfo(true);
    try {
      const saved = await apiSaveProfile(
        isSupervisor
          ? {
              supervisorSignatureName: name.trim() || null,
              supervisorSignatureRole: role.trim() || null,
            }
          : {
              signatureName: name.trim() || null,
              signatureRole: role.trim() || null,
            },
      );
      setName(
        (isSupervisor ? saved.supervisorSignatureName : saved.signatureName) ??
          "",
      );
      setRole(
        (isSupervisor ? saved.supervisorSignatureRole : saved.signatureRole) ??
          "",
      );
      onProfileChange(saved);
      toast.success(copy.infoSavedToast);
    } catch (error) {
      toast.error(message(error, "Échec de l’enregistrement de la signature"));
    } finally {
      setSavingInfo(false);
    }
  }

  async function uploadSignature(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      toast.error("Format de signature non autorisé (PNG ou JPEG uniquement)");
      return;
    }
    if (file.size > MAX_SIGNATURE_SIZE) {
      toast.error("Signature trop volumineuse (2 Mo maximum)");
      return;
    }
    setUploading(true);
    try {
      const saved = isSupervisor
        ? await apiUploadSupervisorSignature(file)
        : await apiUploadSignature(file);
      onProfileChange(saved);
      toast.success(copy.imageSavedToast);
    } catch (error) {
      toast.error(message(error, "Échec de l’envoi de la signature"));
    } finally {
      setUploading(false);
    }
  }

  async function deleteSignature(): Promise<boolean> {
    try {
      await (isSupervisor
        ? apiDeleteSupervisorSignature()
        : apiDeleteSignature());
      const updated = await apiGetProfile();
      if (updated) onProfileChange(updated);
      toast.success(copy.imageRemovedToast);
      return true;
    } catch (error) {
      toast.error(message(error, "Échec de la suppression de la signature"));
      return false;
    }
  }

  const idPrefix = `${kind}-signature`;

  return (
    <div className="rounded-2xl border bg-background/60 p-4">
      <div>
        <h3 className="text-lg font-bold">{copy.title}</h3>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {copy.description}
        </p>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[260px_1fr]">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm font-semibold">Image de la signature</p>
          {hasImage ? (
            <div className="mt-3 rounded-xl border bg-white p-3">
              <img
                src={imageUrl}
                alt={copy.imageAlt}
                className="mx-auto h-24 max-w-full object-contain"
              />
            </div>
          ) : (
            <div className="mt-3 grid h-32 place-items-center rounded-xl border border-dashed text-sm text-muted-foreground">
              Aucune image enregistrée
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              asChild
            >
              <label className="cursor-pointer">
                <Upload className="h-4 w-4" />
                {uploading
                  ? "Envoi…"
                  : hasImage
                    ? "Remplacer"
                    : "Ajouter une image"}
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    void uploadSignature(file);
                  }}
                />
              </label>
            </Button>
            {hasImage && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploading}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-4 w-4" /> Supprimer
              </Button>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Fond transparent ou blanc de préférence.
          </p>
        </div>

        <form
          onSubmit={(event) => void saveInfo(event)}
          className="rounded-xl border bg-card p-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-name`}>{copy.nameLabel}</Label>
              <Input
                id={`${idPrefix}-name`}
                value={name}
                maxLength={120}
                placeholder={copy.namePlaceholder}
                onChange={(event) => setName(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">{copy.nameHint}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-role`}>{copy.roleLabel}</Label>
              <Input
                id={`${idPrefix}-role`}
                value={role}
                maxLength={120}
                placeholder={copy.rolePlaceholder}
                onChange={(event) => setRole(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">{copy.roleHint}</p>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button type="submit" disabled={savingInfo || !dirty}>
              <Save className="h-4 w-4" />
              {savingInfo ? "Enregistrement…" : "Enregistrer les informations"}
            </Button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={copy.deleteTitle}
        description={copy.deleteDescription}
        confirmLabel={copy.deleteConfirmLabel}
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          const deleted = await deleteSignature();
          if (deleted) setConfirmDelete(false);
        }}
      />
    </div>
  );
}
