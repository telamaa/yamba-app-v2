"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import {
  Upload,
  FileText,
  Image as ImageIcon,
  X,
  Loader2,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useImageKitUpload } from "@/hooks/useImageKitUpload";
import apiClient from "@/lib/api-client";
import type { TripDocumentDraft } from "./create-trip.types";
import { MANGO } from "@/lib/charte-de-couleurs";

type Props = {
  documents: TripDocumentDraft[];
  onAddAction: (docs: TripDocumentDraft[]) => void;
  onRemoveAction: (id: string) => void;
  /**
   * R50.1 — **REQUIS**, et ce n'est pas un détail de style.
   *
   * Ces trois textes sont VISIBLES et portaient des valeurs par défaut en
   * anglais (`"Proof"`, `"Ticket, itinerary..."`, `"Maximum reached — remove a
   * document to add another."`). L'unique appelant les passe traduits, donc le
   * défaut était **latent** : un second appelant qui en oublie un livrerait de
   * l'anglais sur le site français, sans qu'aucun contrôle ne le dise — le
   * contrôle i18n compare FR et EN entre eux, et une chaîne absente des deux ne
   * lui manque pas.
   *
   * *Une valeur par défaut est une décision prise à la place de l'appelant* :
   * ici elle décidait de la langue. Les rendre requis transforme l'oubli en
   * erreur de compilation — même remède structurel que `libelle` dans R48.2.
   */
  label: string;
  hint: string;
  maxDocuments?: number;
  /** ANO-WEB-25 — message affiché quand `maxDocuments` est atteint. */
  limitHint: string;
};


function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImage(mimeType: string): boolean {
  return mimeType.startsWith("image/");
}

function LightboxModal({
                         url,
                         name,
                         onClose,
                       }: {
  url: string;
  name: string;
  onClose: () => void;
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

export default function DocumentUpload({
                                         documents,
                                         onAddAction,
                                         onRemoveAction,
                                         label,
                                         hint,
                                         maxDocuments = 5,
                                         limitHint,
                                       }: Props) {
  /** R50.1 — « Remove » n'était la langue de personne. */
  const t = useTranslations("common");
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [lightbox, setLightbox] = useState<{ url: string; name: string } | null>(null);
  const { upload, progress, isUploading, error } =
    useImageKitUpload("/trips");

  const canAddMore = documents.length < maxDocuments;

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      if (!canAddMore) return;

      const availableSlots = maxDocuments - documents.length;
      const filesToUpload = Array.from(files).slice(0, availableSlots);
      const newDocs: TripDocumentDraft[] = [];

      for (const file of filesToUpload) {
        const uploaded = await upload(file);
        if (uploaded) {
          newDocs.push({
            id: uploaded.fileId,
            fileId: uploaded.fileId,
            url: uploaded.url,
            name: uploaded.originalName,
            size: uploaded.sizeBytes,
            mimeType: uploaded.mimeType,
            thumbnailUrl: uploaded.thumbnailUrl,
            verificationStatus: "pending",
          });
        }
      }

      if (newDocs.length > 0) {
        onAddAction(newDocs);
      }
      // ANO-WEB-26 (recette 5.8) — ne PAS `reset()` ici : cela effaçait l'erreur de validation
      // (« Le fichier dépasse 5 Mo. », « Format non supporté ») avant même qu'elle soit lue. Le
      // prochain dépôt la remplace (le hook remet l'erreur à zéro au début de chaque envoi).
      if (inputRef.current) inputRef.current.value = "";
    },
    [documents.length, onAddAction, upload, canAddMore, maxDocuments]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleClick = useCallback(() => {
    if (isUploading || !canAddMore) return;
    inputRef.current?.click();
  }, [isUploading, canAddMore]);

  const handleRemove = useCallback(
    async (doc: TripDocumentDraft) => {
      if (doc.fileId) {
        try {
          await apiClient.delete(`/uploads/imagekit/${doc.fileId}`, {
            requireAuth: true,
          });
        } catch (err) {
          console.warn("[Upload] Failed to delete from ImageKit:", err);
        }
      }
      onRemoveAction(doc.id);
    },
    [onRemoveAction]
  );

  const handlePreview = (doc: TripDocumentDraft) => {
    if (isImage(doc.mimeType)) {
      setLightbox({ url: doc.url, name: doc.name });
    } else {
      window.open(doc.url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div>
      {label && (
        <label className="mb-1.5 block text-xs text-slate-500 dark:text-slate-400">
          {label}
        </label>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/jpg,image/png,image/heic,image/heif"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {canAddMore && (
        <div
          onClick={handleClick}
          onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); }}
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); }}
          onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); }}
          onDrop={handleDrop}
          className={[
            "flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-3 py-4 text-center transition-all",
            isDragging
              ? "border-mango bg-mango/5"
              : "border-slate-300 bg-white hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600",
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
                <div
                  className="h-full transition-all duration-200"
                  style={{ width: `${progress}%`, background: MANGO.repos }}
                />
              </div>
            </>
          ) : (
            <>
              <Upload size={16} className="text-slate-500 dark:text-slate-400" />
              <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                {hint}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                PDF, JPG, PNG, HEIC · 5 Mo max
              </p>
            </>
          )}
        </div>
      )}

      {/* ANO-WEB-25 (recette 5.8) — la limite atteinte se DIT */}
      {!canAddMore && (
        <p className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-badge text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          {limitHint}
        </p>
      )}
      {error && (
        <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-badge text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
          <span>{error.message}</span>
        </div>
      )}

      {documents.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {documents.map((doc) => {
            const Icon = isImage(doc.mimeType) ? ImageIcon : FileText;
            const imagePreview = isImage(doc.mimeType);
            return (
              <div
                key={doc.id}
                className="flex items-center gap-2 rounded-md border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900/50"
              >
                {/* Thumbnail — clickable */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePreview(doc);
                  }}
                  className="group relative h-11 w-11 flex-shrink-0 overflow-hidden rounded border border-slate-200 dark:border-slate-700"
                  title="Preview"
                >
                  {imagePreview && doc.url ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={doc.thumbnailUrl ?? doc.url}
                        alt={doc.name}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/20" />
                    </>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-slate-100 dark:bg-slate-800">
                      <Icon size={14} className="text-slate-500 dark:text-slate-400" />
                    </div>
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePreview(doc);
                  }}
                  className="flex-1 overflow-hidden text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-medium text-slate-900 hover:text-mango dark:text-white">
                      {doc.name}
                    </p>
                    {doc.verificationStatus === "verified" && (
                      <ShieldCheck size={11} className="flex-shrink-0 text-green-700" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatSize(doc.size)}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(doc);
                  }}
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
                  aria-label={t("actions.remove")}
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
        Un billet vérifié augmente votre fiabilité de 40%.
      </p>

      {lightbox && (
        <LightboxModal
          url={lightbox.url}
          name={lightbox.name}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
