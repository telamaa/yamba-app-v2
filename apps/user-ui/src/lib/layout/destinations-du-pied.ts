/**
 * destinations-du-pied.ts — un lien n'est montré que s'il mène quelque part (R55.1).
 * ===================================================================================
 * **Pur, un seul import** (l'adresse du support) : frontière A224.
 *
 * ── LE CONSTAT, MESURÉ DANS CHROME ──────────────────────────────────────────
 * Sur les **douze** liens internes de la page d'accueil, **cinq rendaient 404** et
 * un sixième affichait « Help (UI only) » :
 *
 *     /fr/about · /fr/blog · /fr/contact · /fr/how-it-works · /fr/legal/notice
 *
 * dont **les mentions légales**, obligatoires en France et pointées par le pied de
 * page. *Une porte qui porte un nom doit mener quelque part ; sinon, elle apprend
 * au visiteur à ne plus faire confiance aux noms.*
 *
 * ── LE PATRON EXISTAIT DÉJÀ DANS CE FICHIER-LÀ ──────────────────────────────
 * Le pied de page portait **déjà** `SOCIAL_LINKS_ENABLED` : des liens déclarés et
 * masqués tant qu'ils n'existent pas. Ce module **généralise ce patron** au lieu
 * d'en inventer un second — *deux façons de masquer un lien divergent* (D110).
 *
 * ── POURQUOI UN REGISTRE AVEC RAISONS, ET PAS UN BOOLÉEN ────────────────────
 * Un booléen dit « masqué ». Il ne dit pas **pourquoi**, ni **ce qu'il faudrait
 * pour le rallumer** — et c'est précisément ce qui manquait : les cinq liens
 * étaient là depuis des mois sans que rien ne dise qu'ils étaient morts.
 *
 * ⚠️ **Et la fiche confronte ce registre au DISQUE** : une entrée qui nomme une
 * destination désormais servie **rougit**. *Une exception qui survit à son objet
 * devient un mensonge* — ici elle cacherait une page qui existe.
 */
import { mentionsCompletes } from "@packages/legal/mentions"; // R57.1

import { ADRESSE_DU_SUPPORT } from "@/lib/aide";

/**
 * Les destinations annoncées par le pied de page **qui n'existent pas**, et ce
 * qu'il faudrait pour les rallumer.
 *
 * Retirer une entrée d'ici **rallume le lien** : c'est un geste d'une ligne, et
 * c'est voulu. *Masquer est réversible ; mentir au visiteur ne l'est pas.*
 */
export type CauseDeNonService =
  /** Aucun `page.tsx` : la route rend 404. */
  | "absente"
  /** Une page existe, mais elle est un bouchon de migration (R51.1). */
  | "ebauche"
  /**
   * La page existe et elle est juste — il lui manque une **donnée** que le code
   * ne peut pas produire (R57.1). *Cette cause-là se solde sans toucher au code,
   * et le lien se rallume de lui-même.*
   */
  | "incomplete";

/**
 * ✅ **R55.1 ⑤ (D346) — TROIS ENTRÉES ONT ÉTÉ RETIRÉES D'ICI, et c'est le geste
 * de rallumage.** `/about`, `/blog` et `/how-it-works` sont servies : leurs
 * pages existent, avec un contenu proposé. *Masquer est réversible ; mentir au
 * visiteur ne l'est pas* — et la réciproque vaut aussi : **laisser masqué un
 * lien qui mène quelque part prive le visiteur d'une page qui existe.**
 *
 * La fiche qui confronte ce registre au disque **rougirait** si l'une d'elles y
 * figurait encore : *une exception qui survit à son objet devient un mensonge.*
 */
export const DESTINATIONS_NON_SERVIES: Record<
  string,
  { cause: CauseDeNonService; raison: string }
> = {
  /**
   * ⚠️ **R57.1 — la page EXISTE désormais, et la cause a changé de nature.**
   * Elle n'est plus « absente » : elle est **incomplète**, et c'est la DONNÉE qui
   * manque, pas le code. Le lien se rallume donc **tout seul** le jour où les
   * champs sont remplis — `mentionsCompletes()` le décide, et *aucun développeur
   * n'a à se souvenir de rallumer quoi que ce soit.*
   */
  ...(mentionsCompletes()
    ? {}
    : {
        "/legal/notice": {
          cause: "incomplete" as const,
          raison:
            "La page existe (R57.1) mais les DONNÉES de la société manquent — raison sociale, forme juridique, capital, siège, immatriculation, directeur de publication, hébergeur, médiateur. ⚠️ Les inventer serait PIRE qu'un lien mort : une mention légale fausse est une exposition juridique. Le lien se rallume SEUL dès que `MENTIONS_LEGALES` est rempli.",
        },
      }),
  "/help": {
    cause: "ebauche",
    raison:
      "Nommée en R51.1 et toujours en attente d'arbitrage : la page affiche « Help (UI only) » et aucun contenu d'aide n'existe. Masquée plutôt que servie en anglais — la question du contenu reste au propriétaire.",
  },
};

/**
 * `/contact` **n'est pas masquée** : sa destination existe déjà, et c'est le
 * produit qui l'a choisie. `ADRESSE_DU_SUPPORT` est documentée « publique par
 * nature » dans son module, donc rien n'est exposé qui ne l'était pas.
 *
 * *Un lot de passage corrige ce que le produit a déjà décidé* (R51.1) — ici la
 * façon d'être contacté est décidée, seule la porte manquait.
 */
export const LIEN_DE_CONTACT = `mailto:${ADRESSE_DU_SUPPORT}`;

/** Un lien du pied de page doit-il être montré ? */
export function destinationServie(href: string): boolean {
  return !(href in DESTINATIONS_NON_SERVIES);
}

/**
 * Les destinations non servies par CAUSE.
 *
 * ⚠️ **La distinction n'est pas cosmétique, et c'est une fiche qui l'a imposée** :
 * le premier jet appelait toute la liste `DESTINATIONS_SANS_PAGE`, et la fiche a
 * rougi — **`/help` A une page**, c'est son contenu qui est un bouchon. *Un
 * registre dont le nom ment sur la moitié de ses entrées ne peut pas être
 * confronté au disque.* Les deux causes se vérifient donc différemment : une
 * `absente` ne doit avoir **aucun** `page.tsx`, une `ebauche` doit en avoir un.
 */
export function destinationsParCause(cause: CauseDeNonService): string[] {
  return Object.entries(DESTINATIONS_NON_SERVIES)
    .filter(([, v]) => v.cause === cause)
    .map(([href]) => href);
}
