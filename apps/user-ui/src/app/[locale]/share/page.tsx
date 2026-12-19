import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

/**
 * R51.1 — `/share` était un bouchon de la migration i18n, exactement comme
 * `/become/carrier` avant ANO-WEB-11 : il rendait **« Share your trip (UI
 * only) »**, en anglais, entouré de l'en-tête et du pied de page français.
 *
 * ── POURQUOI UNE REDIRECTION, ET POURQUOI VERS CELLE-CI ─────────────────────
 * **La destination n'est pas inventée ici : le produit l'a déjà choisie.**
 * `hooks/useShareTrip.ts` envoie le bouton « Partager un trajet » de l'en-tête
 * vers `/trips/create` — un visiteur connecté y va directement, un visiteur
 * anonyme passe par la porte d'identité puis y revient. La page `/share` était
 * donc la **seule** porte du site à ne pas mener là où le bouton mène.
 *
 * *Un lot de passage corrige ce que le produit a déjà décidé, et nomme ce qu'il
 * n'a pas décidé* — d'où la différence de traitement avec `/help`, qui est liée
 * deux fois et dont le contenu reste un arbitrage du propriétaire (R51.1).
 *
 * ── CE QUE ANO-WEB-11 AVAIT LAISSÉ ──────────────────────────────────────────
 * Son commentaire raconte sa propre correction, et il en restait **trois** dans
 * le dépôt : il en a corrigé **une**. *« Grep ton jumeau » contient un singulier
 * tacite : ne cherche pas LE jumeau, COMPTE les copies* (A224 lot 4).
 */
export default async function SharePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  redirect({ href: "/trips/create", locale });
}
