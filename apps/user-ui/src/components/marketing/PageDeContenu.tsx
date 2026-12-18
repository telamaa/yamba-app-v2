/**
 * PageDeContenu.tsx — le gabarit des trois pages de R55.1 ⑤ (D346)
 * =================================================================
 * **Un gabarit, pas trois mises en page.** « À propos », « Comment ça marche »
 * et le blog partagent la même structure : un titre, un chapô, des sections.
 * Les écrire trois fois donnerait trois gouttières et trois échelles de titres
 * — *le défaut que D110 a compté 51 fois dans ce dépôt.*
 *
 * La largeur et la gouttière viennent de `lib/layout/largeur-de-page.ts`, la
 * **seule** source du dépôt : le littéral `max-w-7xl` n'existe plus ailleurs, et
 * une fiche l'interdit.
 *
 * ⚠️ `prose` n'est pas utilisé ici : il sert aux documents **markdown**
 * (`LegalDocument`). Ces pages sont composées de blocs, pas d'un flux de texte.
 */
import type { ReactNode } from "react";

import { conteneurDePage } from "@/lib/layout/largeur-de-page";

type Props = {
  /** Le sur-titre, en petites capitales — la famille de la page. */
  famille: string;
  titre: string;
  /** Une à trois phrases. Au-delà, c'est une section. */
  chapo: string;
  children: ReactNode;
};

export default function PageDeContenu({ famille, titre, chapo, children }: Props) {
  return (
    <article className={conteneurDePage("py-10 lg:py-16")}>
      <header className="mx-auto max-w-3xl text-center">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
          {famille}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white lg:text-4xl">
          {titre}
        </h1>
        <p className="mt-4 text-corps leading-relaxed text-slate-600 dark:text-slate-300">
          {chapo}
        </p>
      </header>
      <div className="mx-auto mt-12 max-w-3xl space-y-12">{children}</div>
    </article>
  );
}

/** Une section de contenu : un titre, et ce qu'il annonce. */
export function SectionDeContenu({
  titre,
  children,
}: {
  titre: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
        {titre}
      </h2>
      <div className="mt-4 space-y-4 text-corps leading-relaxed text-slate-600 dark:text-slate-300">
        {children}
      </div>
    </section>
  );
}

/**
 * Un encart d'avertissement — pour ce que le produit **ne fait pas**.
 *
 * Il existe parce que ces pages doivent dire des choses désagréables (aucune
 * garantie sur la valeur du contenu, D321) et qu'une phrase négative noyée dans
 * un paragraphe ne se lit pas. *Ce qu'on ne promet pas se dit aussi fort que ce
 * qu'on promet, ou on l'a promis.*
 */
export function EncartDeLimite({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/40 dark:bg-amber-950/30">
      <p className="font-semibold text-amber-900 dark:text-amber-200">{titre}</p>
      <div className="mt-2 text-corps leading-relaxed text-amber-900/90 dark:text-amber-200/90">
        {children}
      </div>
    </div>
  );
}
