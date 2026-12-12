/**
 * plafond-de-l-export.ts — dire QUAND, parce que le serveur le dit (R30.1, D287)
 * ===============================================================================
 * **Zéro import** : frontière A224. Ce module ne connaît ni React, ni axios, ni
 * next-intl — c'est ce qui permet au harnais du site de l'éprouver.
 *
 * ── LE DÉFAUT QU'IL CORRIGE ──────────────────────────────────────────────────
 * L'export RGPD est plafonné à un par 24 heures, **par le serveur**, qui compare
 * `lastExportAt` et refuse avec `EXPORT_RATE_LIMITED` **plus `details.nextAt`** :
 * l'instant exact où la porte se rouvre. Le site n'en faisait rien et affichait
 * *« tu pourras en redemander un demain »*.
 *
 * **« Demain » est faux le matin, et c'est le cas le plus fréquent.** Le plafond
 * court depuis l'export, pas depuis minuit : un export à 23 h, une tentative à
 * 8 h le lendemain, et le serveur dit « à 23 h » — **aujourd'hui**. *Un délai
 * calculé depuis l'instant de l'ACTION et annoncé depuis l'instant de la LECTURE
 * se trompe de jour dès que les deux ne tombent pas le même jour.* Et il se
 * trompe du mauvais côté : il fait attendre un jour de trop quelqu'un qui
 * exerce un droit.
 *
 * ── CE QUE CE MODULE NE FAIT PAS ─────────────────────────────────────────────
 * **Il ne connaît pas le plafond.** Aucune constante de 24 heures n'apparaît
 * ici, ni ailleurs côté site : *une limite recopiée côté client devient une
 * seconde vérité, et la mauvaise, puisqu'elle dépend de l'horloge du lecteur*
 * (D279, et D100 qui l'avait payé sur un tri écrit des deux côtés d'un
 * contrat). Le site **met en forme** un instant qu'on lui donne.
 *
 * Il ne décide pas non plus si l'export est permis : le serveur vérifie le
 * plafond **avant même** d'exiger la fenêtre sudo. Le site explique le refus,
 * il ne le reproduit pas.
 *
 * ── LA PARITÉ AVEC LE TÉLÉPHONE ──────────────────────────────────────────────
 * `apps/mobile/src/lib/export-de-mes-donnees.ts` porte la même règle depuis
 * D279. Elle n'est pas importée — *un `import` à travers une frontière de projet
 * est une dépendance de build* (D93 : 53,6 s de build de user-ui ajoutées au
 * harnais mobile, et deux contrôles de CI couplés). Une fiche LIT le fichier du
 * téléphone et compare les seuils, l'arrondi et l'ordre des unités.
 */

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const JOUR = 24 * HEURE;

/** Ce qu'on annonce : une quantité et son unité. Jamais une date recalculée. */
export type DelaiAvant = { unite: "jour" | "heure" | "minute"; valeur: number };

/**
 * **Combien de temps avant que la porte se rouvre ?** `null` si on ne sait pas.
 *
 * `null` couvre trois cas qui se ressemblent et qu'il ne faut PAS distinguer à
 * l'écran : le serveur n'a rien servi, il a servi quelque chose d'illisible, ou
 * l'instant est déjà passé. Dans les trois cas la seule phrase honnête est celle
 * qui ne promet pas d'heure. *Inventer un délai est précisément le défaut qu'on
 * corrige : on ne le remplace pas par un autre.*
 *
 * L'entrée est `unknown` parce qu'elle vient d'un `details` d'erreur, dont la
 * forme n'est garantie par aucun type côté client.
 */
export function delaiAvant(nextAt: unknown, maintenantMs: number): DelaiAvant | null {
  if (typeof nextAt !== "string") return null;
  const instant = new Date(nextAt).getTime();
  if (Number.isNaN(instant)) return null;
  const ecart = instant - maintenantMs;
  if (ecart <= 0) return null;
  if (ecart >= JOUR) return { unite: "jour", valeur: Math.ceil(ecart / JOUR) };
  if (ecart >= HEURE) return { unite: "heure", valeur: Math.ceil(ecart / HEURE) };
  return { unite: "minute", valeur: Math.ceil(ecart / MINUTE) };
}

/**
 * **`Math.ceil` et non `Math.floor`, et c'est la même décision que sur le
 * téléphone.**
 *
 * `instant-relatif.ts` arrondit vers le BAS, parce qu'il parle du passé : « il y
 * a 3 h » pour 3 h 50 est vrai. Ici on parle d'une ATTENTE, et arrondir vers le
 * bas annoncerait « dans 3 h » pour 3 h 50 — soit un membre qui revient trop tôt
 * et se fait refuser une seconde fois. *Un délai annoncé trop court transforme
 * une information en promesse non tenue.*
 */
export const ARRONDI_VERS_LE_HAUT = true;

/**
 * **Le délai en mots, dans la langue du lecteur.**
 *
 * Les mots vivent ici et non dans `dashboard.copy.ts` parce qu'ils sont
 * indissociables de la règle qui choisit l'unité : *une table de pluriels
 * séparée de ce qui choisit son entrée se désynchronise au premier ajout
 * d'unité.* C'est la forme de `refus-de-l-api.ts`, trois dossiers plus loin, qui
 * porte ses phrases avec son dictionnaire de codes.
 */
const MOTS: Record<DelaiAvant["unite"], { fr: [string, string]; en: [string, string] }> = {
  jour: { fr: ["jour", "jours"], en: ["day", "days"] },
  heure: { fr: ["heure", "heures"], en: ["hour", "hours"] },
  minute: { fr: ["minute", "minutes"], en: ["minute", "minutes"] },
};

export function texteDuDelai(delai: DelaiAvant, fr: boolean): string {
  const [singulier, pluriel] = fr ? MOTS[delai.unite].fr : MOTS[delai.unite].en;
  return `${delai.valeur} ${delai.valeur === 1 ? singulier : pluriel}`;
}

/* ══ L'ÉTAT DE L'ÉCRAN (R30.5, D300) ═════════════════════════════════════ */

/**
 * **CINQ ÉTATS, MIROIR DE CEUX DU TÉLÉPHONE** (`export-de-mes-donnees.ts`,
 * D279), parce que le site n'en avait aucun : il affichait le refus et
 * reproposait le geste dans la même seconde.
 *
 *   · `pret`      — on peut demander ;
 *   · `en-cours`  — la demande est partie ;
 *   · `code`      — le serveur veut la fenêtre sudo : la porte est ouverte ;
 *   · `plafonne`  — refusé jusqu'à `nextAt` ;
 *   · `remis`     — le fichier est arrivé.
 *
 * `plafonne` est un **état** et non un message, parce qu'il change ce que
 * l'écran PROPOSE : redemander n'a aucun sens avant `nextAt`. *Un bouton qui
 * mène à un refus connu d'avance n'est pas un bouton, c'est un piège* (D156).
 *
 * ── CE QU'IL N'EST PAS : UNE PRÉDICTION ─────────────────────────────────────
 * Le serveur ne sert `lastExportAt` sur aucune lecture : personne ne sait avant
 * d'essayer. `plafonne` est donc une **mémoire** — l'écran se souvient du refus
 * qu'il vient de recevoir, et cesse de proposer le geste jusqu'à la date SERVIE.
 */
export type EtatDeLExport = "pret" | "en-cours" | "code" | "plafonne" | "remis";

/**
 * **Le geste du bouton, selon l'état.** Il n'y a **pas** de branche
 * « réessayer » depuis `plafonne` : c'est tout l'intérêt de l'état.
 *
 * Même signature et mêmes valeurs que `gesteDuBouton` du téléphone — une fiche
 * compare les deux fichiers.
 */
export function gesteDuBouton(etat: EtatDeLExport): "demander" | "attendre" | "rien" {
  if (etat === "plafonne") return "attendre";
  if (etat === "en-cours" || etat === "code") return "rien";
  return "demander";
}

/** Le code que le serveur sert quand le plafond tombe. */
export const CODE_DU_PLAFOND = "EXPORT_RATE_LIMITED";

/**
 * **L'ÉTAT PLAFONNÉ EXPIRE, et c'est la moitié de la règle.**
 *
 * Passé `nextAt`, le bouton redevient actif **sans rechargement** : *un écran
 * qui garde un refus périmé est le même défaut dans l'autre sens.* On le
 * calcule à chaque rendu depuis la date servie plutôt que de poser une
 * minuterie — *un état qui se dérive d'une donnée n'a pas besoin d'être
 * entretenu.*
 *
 * Rend `null` quand il n'y a rien à attendre : l'appelant retombe alors sur
 * `pret`.
 */
export function attenteEnCours(nextAt: unknown, maintenantMs: number): DelaiAvant | null {
  return delaiAvant(nextAt, maintenantMs);
}
