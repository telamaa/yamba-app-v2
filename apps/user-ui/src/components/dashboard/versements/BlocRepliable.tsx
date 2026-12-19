"use client";

/**
 * BlocRepliable.tsx — L'ACCORDÉON DU SITE, ET IL EST NATIF (R77.4).
 * ==================================================================
 * **`<details>` / `<summary>`, pas un composant.** Le commentaire de
 * l'accordéon du téléphone le dit lui-même, en expliquant pourquoi il a dû être
 * redessiné là-bas : *« Le web a `<details>/<summary>`, natif et accessible
 * pour rien. iOS et Android n'ont aucun équivalent. »*
 *
 * Donc ici, rien à redessiner : l'état ouvert/fermé, le clavier, le rôle et
 * l'annonce aux lecteurs d'écran viennent du navigateur. *On n'imite pas un
 * contrôle que la plateforme fournit* (D143, transposé au web).
 *
 * ── LE RÉSUMÉ RESTE VISIBLE FERMÉ ──────────────────────────────────────────
 * La spécification l'exige : *les montants et statuts importants restent
 * visibles accordéon fermé.* `summary` porte donc le titre ET le résumé, et la
 * cible fait 44 px de haut.
 */
import { ChevronDown } from "lucide-react";

export default function BlocRepliable({
  titre,
  resume = null,
  signale = false,
  ouvertParDefaut = false,
  children,
}: {
  titre: string;
  resume?: string | null;
  /** Un point d'attention : quelque chose est attendu du membre. */
  signale?: boolean;
  ouvertParDefaut?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      open={ouvertParDefaut}
      className="group rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-3 px-4 py-3 marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="font-medium text-slate-900 dark:text-slate-100">{titre}</span>
        {/**
          * Le signalement est **décoratif, et c'est une décision** : il
          * n'ajoute aucune information: le résumé dit déjà combien de virements
          * attendent, et chaque ligne porte une pastille « Action requise »
          * écrite en toutes lettres.
          *
          * ⛔ Le premier jet lui donnait `role="img"` et `aria-label="•"` — une
          * garde du site l'a refusé À RAISON : *un nom accessible littéral est
          * un mot qui échappe aux dictionnaires*, et « • » n'est de toute façon
          * pas une information. `aria-hidden` dit ce qu'il est.
          */}
        {signale ? <span aria-hidden className="size-2 shrink-0 rounded-full bg-mango" /> : null}
        {resume !== null ? (
          <span className="ml-auto truncate text-sm text-slate-500 dark:text-slate-400">
            {resume}
          </span>
        ) : null}
        <ChevronDown
          size={16}
          aria-hidden
          // `slate-500`, pas `slate-400` : ce dernier échoue AA sur fond clair, et
          // une garde du site le refuse — *décoratif ne veut pas dire invisible*.
          className={`${resume === null ? "ml-auto" : ""} shrink-0 text-slate-500 transition-transform group-open:rotate-180 dark:text-slate-400`}
        />
      </summary>
      <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
        {children}
      </div>
    </details>
  );
}
