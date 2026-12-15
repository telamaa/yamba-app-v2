"use client";

import { messageDuRefus } from "@/lib/api/refus-de-l-api";
import { useCallback, useRef, useState, useEffect } from "react";
import {
  Upload,
  FileText,
  Image as ImageIcon,
  X,
  Loader2,
  AlertCircle,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useImageKitUpload, MAX_SIZE_MB } from "@/hooks/useImageKitUpload";
import apiClient from "@/lib/api-client";
import { MANGO } from "@/lib/charte-de-couleurs";

type TripDocument = {
  id: string;
  type: string;
  fileId: string;
  url: string;
  originalName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  // Prisma field is `status`, but we accept both for compatibility
  status?: "PENDING" | "VERIFIED" | "REJECTED";
  verificationStatus?: "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED";
};

type Props = {
  tripId: string;
  documents: TripDocument[];
  isFr: boolean;
  maxDocuments?: number;
  canEdit?: boolean;
};


function formatSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImage(mimeType: string | null): boolean {
  return !!mimeType && mimeType.startsWith("image/");
}

const STATUS_COLOR: Record<"PENDING" | "VERIFIED" | "REJECTED", string> = {
  PENDING: "text-amber-700",
  VERIFIED: "text-green-700",
  REJECTED: "text-red-500",
};

function getStatus(doc: TripDocument): "PENDING" | "VERIFIED" | "REJECTED" {
  return (doc.status || doc.verificationStatus || "PENDING") as any;
}

/* ── Lightbox for image preview ─────────────── */

function LightboxModal({
                         url,
                         name,
                         onClose,
                         isFr,
                       }: {
  url: string;
  name: string;
  onClose: () => void;
  isFr: boolean;
}) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20"
        aria-label={isFr ? "Fermer" : "Close"}
      >
        <X size={20} />
      </button>
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] max-w-[90vw]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={name}
          className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
        />
        <div className="absolute bottom-0 left-0 right-0 rounded-b-lg bg-gradient-to-t from-black/70 to-transparent px-4 py-3">
          <p className="truncate text-corps font-medium text-white">{name}</p>
        </div>
      </div>
    </div>
  );
}

/* ── Main component ─────────────────────────── */

export default function TripDocumentsManager({
                                               tripId,
                                               documents,
                                               isFr,
                                               maxDocuments = 5,
                                               canEdit = true,
                                             }: Props) {
  // D129 3A — un seul domicile pour les mots du statut d'un billet. Le
  // namespace est `myTrips` parce que ce composant n'a qu'UN appelant : la
  // fiche d'un trajet (mesuré — il vit dans `create/` par héritage).
  const t = useTranslations("myTrips");
  /** R50.1 — « Retirer » est un verbe partagé : il vit dans `common.actions`. */
  const tCommon = useTranslations("common");
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [lightbox, setLightbox] = useState<{ url: string; name: string } | null>(null);
  const toastOpts = { duration: 6000, closeButton: true };

  const { upload, progress, isUploading, error } =
    useImageKitUpload("/trips");

  const canAddMore = documents.length < maxDocuments && canEdit;

  const addDocs = useMutation({
    mutationFn: async (newDocs: any[]) => {
      await apiClient.post(
        `/trips/${tripId}/documents`,
        { documents: newDocs },
        { requireAuth: true }
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["trip", tripId] });
      void qc.invalidateQueries({ queryKey: ["my-trips"] });
      toast.success(
        isFr ? "Document(s) ajouté(s)" : "Document(s) added",
        toastOpts
      );
    },
    onError: (err: any) => {
      // Jamais `message` : les refus de document (manquant, incomplet, trop
      // lourd, plafond atteint) ont désormais leur phrase.
      const msg = messageDuRefus(
        isFr,
        err,
        isFr ? "Erreur lors de l'ajout" : "Failed to add document"
      );
      toast.error(msg, toastOpts);
    },
  });

  const removeDoc = useMutation({
    mutationFn: async (docId: string) => {
      await apiClient.delete(`/trips/${tripId}/documents/${docId}`, {
        requireAuth: true,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["trip", tripId] });
      void qc.invalidateQueries({ queryKey: ["my-trips"] });
      toast.success(
        isFr ? "Document supprimé" : "Document removed",
        toastOpts
      );
    },
    onError: () => {
      toast.error(
        isFr ? "Erreur lors de la suppression" : "Failed to remove",
        toastOpts
      );
    },
  });

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0 || !canAddMore) return;

      const availableSlots = maxDocuments - documents.length;
      const filesToUpload = Array.from(files).slice(0, availableSlots);
      const uploadedDocs: any[] = [];

      for (const file of filesToUpload) {
        const uploaded = await upload(file);
        if (uploaded) {
          uploadedDocs.push({
            type: "TICKET_PROOF",
            fileId: uploaded.fileId,
            url: uploaded.url,
            originalName: uploaded.originalName,
            mimeType: uploaded.mimeType,
            sizeBytes: uploaded.sizeBytes,
          });
        }
      }

      if (uploadedDocs.length > 0) {
        addDocs.mutate(uploadedDocs);
      }
      // ANO-WEB-26 (recette 5.8) — ne PAS `reset()` ici : cela effaçait l'erreur de validation
      // (« Le fichier dépasse 5 Mo. », « Format non supporté ») avant même qu'elle soit lue. Le
      // prochain dépôt la remplace (le hook remet l'erreur à zéro au début de chaque envoi).
      if (inputRef.current) inputRef.current.value = "";
    },
    [documents.length, upload, canAddMore, maxDocuments, addDocs]
  );

  const handleClick = () => {
    if (isUploading || !canAddMore) return;
    inputRef.current?.click();
  };

  const handleRemove = (doc: TripDocument) => {
    removeDoc.mutate(doc.id);
  };

  const handlePreview = (doc: TripDocument) => {
    if (isImage(doc.mimeType)) {
      setLightbox({ url: doc.url, name: doc.originalName ?? "Document" });
    } else {
      // PDFs and other files: open in new tab
      window.open(doc.url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div>
      {/* Hidden input */}
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/jpg,image/png,image/heic,image/heif"
        multiple
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />

      {/* Upload zone */}
      {canAddMore && (
        <div
          onClick={handleClick}
          onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          className={[
            "mb-3 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-3 py-4 text-center transition-all",
            isDragging
              ? "border-mango bg-mango/5"
              : "border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600",
            isUploading ? "pointer-events-none opacity-60" : "",
          ].join(" ")}
        >
          {isUploading ? (
            <>
              <Loader2 size={16} className="animate-spin text-mango-deep" />
              <p className="mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                {progress}%
              </p>
              <div className="mt-1.5 h-1 w-24 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full transition-all" style={{ width: `${progress}%`, background: MANGO.repos }} />
              </div>
            </>
          ) : (
            <>
              <Upload size={16} className="text-slate-500 dark:text-slate-400" />
              <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                {isFr ? "Ajouter un billet ou justificatif" : "Add a ticket or proof"}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {t("detail.documentsHint", { max: MAX_SIZE_MB })}
              </p>
            </>
          )}
        </div>
      )}

      {/* ANO-WEB-25 (recette 5.8) — la limite atteinte se DIT, la zone de dépôt ne disparaît pas en silence */}
      {canEdit && !canAddMore && (
        <p className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-badge text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          {isFr
            ? `${maxDocuments} documents maximum par trajet — supprime un document pour en ajouter un autre.`
            : `${maxDocuments} documents maximum per trip — remove one to add another.`}
        </p>
      )}
      {/* Error */}
      {error && (
        <div className="mb-3 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-badge text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
          <span>{error.message}</span>
        </div>
      )}

      {/* Documents list */}
      {documents.length > 0 ? (
        <div className="space-y-1.5">
          {documents.map((doc) => {
            const Icon = isImage(doc.mimeType) ? ImageIcon : FileText;
            const status = getStatus(doc);
            const taille = formatSize(doc.sizeBytes);
            const imagePreview = isImage(doc.mimeType);
            return (
              <div
                key={doc.id}
                className="flex items-center gap-2 rounded-md border border-slate-200 p-2 dark:border-slate-800"
              >
                {/* Thumbnail / Icon — clickable for preview */}
                <button
                  type="button"
                  onClick={() => handlePreview(doc)}
                  className="group relative h-11 w-11 flex-shrink-0 overflow-hidden rounded border border-slate-200 dark:border-slate-700"
                  title={isFr ? "Prévisualiser" : "Preview"}
                >
                  {imagePreview ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={doc.url}
                        alt={doc.originalName ?? ""}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/20" />
                    </>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-slate-100 dark:bg-slate-800">
                      <Icon size={18} className="text-slate-500 dark:text-slate-400" />
                    </div>
                  )}
                </button>

                <div className="flex-1 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handlePreview(doc)}
                    className="block max-w-full text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-medium text-slate-900 hover:text-mango dark:text-white">
                        {doc.originalName ?? "Document"}
                      </p>
                      {status === "VERIFIED" && (
                        <ShieldCheck size={11} className="flex-shrink-0 text-green-700" />
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      {/* D130 1C — le point médian ne s'affiche QU'AVEC sa valeur.
                          `formatSize` rend "" quand la taille est absente, et la
                          ligne se lisait « · Rejeté ». RG-D127-3, troisième fois
                          dans ce dépôt (après « Thomas N. · », D100 3B). */}
                      {taille.length > 0 && (
                        <>
                          <span>{taille}</span>
                          <span>·</span>
                        </>
                      )}
                      {/* D129 3A — les mots du statut d'un billet avaient DEUX
                          domiciles sur le site : le dictionnaire
                          (`detail.ticketStatus.*`, lu par la colonne de droite de
                          la fiche) et ces trois ternaires. Deux copies divergent
                          (D110), et la règle du dépôt interdit mot pour mot
                          d'écrire un nouveau `fr ? … : …`. Il n'en reste qu'un. */}
                      <span className={STATUS_COLOR[status]}>
                        {t(`detail.ticketStatus.${status}`)}
                      </span>
                    </div>
                  </button>
                </div>

                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  title={isFr ? "Ouvrir dans un nouvel onglet" : "Open in new tab"}
                >
                  <ExternalLink size={12} />
                </a>

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleRemove(doc)}
                    disabled={removeDoc.isPending}
                    className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-40 dark:hover:bg-red-500/10"
                    aria-label={tCommon("actions.remove")}
                  >
                    {removeDoc.isPending ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <X size={12} />
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        !canAddMore && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isFr ? "Aucun document" : "No documents"}
          </p>
        )
      )}

      {canEdit && (
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {isFr
            ? "Un billet vérifié augmente ta fiabilité de 40%."
            : "A verified ticket increases your trust score by 40%."}
        </p>
      )}

      {/* Lightbox */}
      {lightbox && (
        <LightboxModal
          url={lightbox.url}
          name={lightbox.name}
          onClose={() => setLightbox(null)}
          isFr={isFr}
        />
      )}
    </div>
  );
}
