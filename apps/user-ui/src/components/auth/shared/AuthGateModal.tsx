"use client";

/**
 * AuthGateModal — la porte d'identité SANS quitter la page (A58, A60)
 * ===================================================================
 * Un visiteur non connecté qui tente une action réservée (réserver, partager
 * un trajet, mettre en favori…) voit la porte dans une MODALE (dialogue
 * centré sur desktop, feuille du bas sur mobile) au-dessus de la page, jamais
 * une page blanche. A63 : la modale embarque LE FORMULAIRE DE CONNEXION
 * (e-mail / mot de passe, Google, Facebook) — aucune redirection. Après
 * connexion : `onSignedInAction` si fourni (l'appelant reprend son geste),
 * sinon navigation vers `redirect` (l'intention de départ). L'inscription
 * reste une page (lien avec retour). Le serveur reste seul juge (CNF-05).
 */
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Lock, X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useIsMobile } from "@/hooks/useIsMobile";
import LoginForm from "@/components/auth/forms/LoginForm";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { CIBLE_TACTILE_CENTREE } from "@/lib/boutons/cible-tactile";

type Props = {
  open: boolean;
  onCloseAction: () => void;
  /** Texte de l'action (ex. « Connecte-toi pour réserver »). */
  title: string;
  subtitle: string;
  /** Chemin interne de retour après connexion / inscription. */
  redirect: string;
  /** A63 — après connexion DANS la modale : reprendre le geste (sinon navigation vers `redirect`). */
  onSignedInAction?: () => void;
};

export default function AuthGateModal({ open, onCloseAction, title, subtitle, redirect, onSignedInAction }: Props) {
  const t = useTranslations("common.authGate");
  const router = useRouter();
  const isMobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  // ANO-WEB-94 — le focus reste dans la porte tant qu'elle est ouverte, et revient sur le geste de départ.
  useDialogFocus(dialogRef, open);

  const handleSignedIn = () => {
    onCloseAction();
    if (onSignedInAction) onSignedInAction();
    else {
      router.push(redirect);
      router.refresh();
    }
  };

  // ESC ferme, focus sur l'action principale, scroll du fond verrouillé.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseAction();
    };
    document.addEventListener("keydown", onKey);
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => {
      const first = panelRef.current?.querySelector<HTMLElement>("input, button");
      first?.focus();
    });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = original;
      cancelAnimationFrame(raf);
    };
  }, [open, onCloseAction]);

  if (!open || typeof document === "undefined") return null;

  const panelBase =
    "w-full bg-white text-left shadow-2xl dark:bg-slate-950 " +
    (isMobile
      ? "max-h-[92vh] overflow-y-auto rounded-t-3xl px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3"
      : "max-h-[92vh] max-w-md overflow-y-auto rounded-3xl p-6");

  // Portail vers <body> : la porte peut être déclenchée DEPUIS une carte-lien
  // (cœur favori) — rendue dans l'ancre, chaque clic naviguerait.
  return createPortal(
    <div
      ref={dialogRef}
      className={`fixed inset-0 z-[210] flex ${isMobile ? "items-end" : "items-center justify-center p-4"}`}
      role="dialog"
      onClick={(e) => e.stopPropagation()}
      aria-modal="true"
      aria-labelledby="auth-gate-title"
      aria-describedby="auth-gate-subtitle"
    >
      {/* Le voile ferme à la souris, mais ce n'est pas une commande de plus pour le clavier ni pour un
          lecteur d'écran : la croix et « Plus tard » suffisent (chapitre 5.31 — il était le PREMIER arrêt
          de tabulation de la fenêtre, et portait le même nom que les deux autres). */}
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onCloseAction}
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
      />

      <div ref={panelRef} className={`relative ${panelBase}`}>
        {isMobile && <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden />}
        {/* La croix manquait sur mobile : la poignée seule n'indique pas comment fermer,
            et le lien « plus tard » est en bas d'un panneau qui défile. */}
        <button
          type="button"
          onClick={onCloseAction}
          // Chapitre 5.31 — la croix s'appelait « Plus tard », comme le lien du bas et le voile : trois
          // contrôles, un seul nom. Une croix FERME.
          aria-label={t("close")}
          className={`absolute inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 ${isMobile ? "right-3 top-2 h-8 w-8" : "right-4 top-4 h-9 w-9"}`}
        >
          <X size={isMobile ? 17 : 18} />
        </button>

        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-mango/15 text-amber-700 dark:bg-mango/20 dark:text-mango-focus-dark">
            <Lock size={18} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="auth-gate-title" className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h2>
            <p id="auth-gate-subtitle" className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {subtitle}
            </p>
          </div>
        </div>

        {/* A63 — le formulaire de connexion lui-même (e-mail, Google, Facebook, lien inscription) */}
        <div className="mt-4">
          <LoginForm variant="modal" redirectOverride={redirect} onSuccessAction={handleSignedIn} />
        </div>

        <button
          type="button"
          onClick={onCloseAction}
          className={`${CIBLE_TACTILE_CENTREE} mt-4 block w-full text-center text-xs font-medium text-slate-500 underline-offset-4 hover:underline dark:text-slate-400`}
        >
          {t("later")}
        </button>
      </div>
    </div>,
    document.body
  );
}
