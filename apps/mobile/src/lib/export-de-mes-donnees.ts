/**
 * export-de-mes-donnees.ts — emporter ses données, côté téléphone (R24.5, D279)
 * ================================================================================
 * **Zéro import** : frontière A223. Tout ce qui DÉCIDE quelque chose sur cet
 * écran vit ici, parce que le fichier qui parle au réseau (`api/privacy.api.ts`)
 * tire `client.ts` → `base-url.ts` → `expo-constants`, que le harnais de fiches
 * (`testEnvironment: node`) ne sait pas charger. *Quand une fiche ne peut pas
 * charger ton code, elle te dit où est la frontière : on déplace le code, pas la
 * frontière* (payé par D102, D105, et encore par D278 la veille).
 *
 * ── CE QUE CE MODULE NE FAIT PAS, ET C'EST LE PLUS IMPORTANT ────────────────
 * **Il ne décide JAMAIS si l'export est permis.** Le plafond d'un export par
 * 24 heures est tenu par le serveur, qui compare `lastExportAt` avant même
 * d'exiger la fenêtre sudo. Le téléphone *explique* le refus ; il ne le
 * reproduit pas.
 *
 * *Une limite recopiée côté client devient une seconde vérité* — et la mauvaise,
 * puisqu'elle dépend de l'horloge de l'appareil. C'est le défaut que D100 a payé
 * sur un défaut d'ordre de tri écrit des deux côtés d'un contrat, et que D278 a
 * payé la veille sur une borne de 60 caractères. Ici le plafond n'est écrit
 * nulle part dans l'app : **aucune constante de 24 heures n'existe côté
 * mobile**, et une fiche l'interdit.
 *
 * ── LE SEUL IMPORT, ET POURQUOI IL NE CASSE PAS LA FRONTIÈRE ────────────────
 * `lib/fenetre-sudo.ts` est lui-même **pur** (zéro import) : le harnais sait le
 * charger. L'importer est donc gratuit, et c'est tout l'inverse d'une entorse —
 * *une source de vérité que l'on n'importe pas est un commentaire* (D110).
 */
import { suiteDuGeste, type SuiteDuGeste } from '@/lib/fenetre-sudo';


/* ══ ① Ce que l'export contient ══════════════════════════════════════════ */

/**
 * **LES VINGT RUBRIQUES, ET ELLES VIENNENT DU CONTRAT.**
 *
 * `DataExportSchema` (`packages/libs/api-contracts/src/admin/admin-privacy.
 * schema.ts`) déclare exactement ces clés, plus les deux champs d'en-tête
 * (`exportedAt`, `format`) qui ne sont pas des rubriques mais la carte
 * d'identité du document.
 *
 * Les nommer à l'écran est ce que la transparence exige : *un écran qui annonce
 * « 20 rubriques » sans les nommer n'apprend rien.* Et une liste recopiée
 * dériverait au premier ajout serveur — les familles de colis ont existé en
 * TROIS copies divergentes (D102). Une fiche confronte donc cette liste aux clés
 * du schéma, lu au `readFileSync` et jamais importé (D93) : **une 21ᵉ rubrique
 * servie fait rougir.**
 *
 * L'ordre est celui du contrat, et ce n'est pas un détail : il va du plus
 * personnel (le profil) au plus technique (les demandes de données), ce qui est
 * l'ordre dans lequel on se relit.
 */
export const RUBRIQUES = [
  'profile',
  'preferences',
  'addresses',
  'consents',
  'carrierProfile',
  'trips',
  'bookings',
  'reviewsGiven',
  'reviewsReceived',
  'messages',
  'meetups',
  'phoneReveals',
  'savedRoutes',
  'favorites',
  'following',
  'notifications',
  'reportsMade',
  'dataRequests',
] as const;
export type Rubrique = (typeof RUBRIQUES)[number];

/** Les deux champs d'en-tête du document — pas des rubriques. */
export const CHAMPS_D_ENTETE = ['exportedAt', 'format'] as const;

/* ══ ② Le nom du fichier ═════════════════════════════════════════════════ */

/**
 * Le nom par défaut, si l'en-tête est absent ou illisible. Il porte la marque et
 * l'extension : *un fichier nommé « export » dans le dossier Téléchargements de
 * quelqu'un ne se retrouve pas.*
 */
export const NOM_PAR_DEFAUT = 'yamba-mes-donnees.json';

/**
 * **Le nom proposé par le serveur, rendu SÛR.**
 *
 * Le serveur envoie `Content-Disposition: attachment; filename="yamba-mes-
 * donnees-2026-12-11.json"`. On s'en sert — il porte la date, donc deux exports
 * ne s'écrasent pas — mais **on ne l'écrit pas tel quel sur le disque** :
 *
 * > *Un nom qui vient d'un en-tête ne doit jamais devenir un chemin.*
 *
 * Un `filename="../../ailleurs.json"` écrirait hors du dossier prévu. Le
 * serveur est le nôtre et ce nom est fabriqué à partir d'une date, donc le
 * risque est théorique **aujourd'hui** — et c'est exactement pour cela qu'on le
 * ferme maintenant : une garde posée quand le danger est théorique coûte trois
 * lignes ; posée après, elle coûte un incident. On garde donc le **dernier
 * segment**, puis on n'accepte que des caractères de nom de fichier.
 */
export function nomDeFichierPropose(disposition: string | null): string {
  if (disposition === null) return NOM_PAR_DEFAUT;
  const entre = /filename="([^"]*)"/.exec(disposition);
  const brut = entre === null ? '' : entre[1];
  // Dernier segment : ni `/`, ni `\`, donc ni `..` utilisable comme chemin.
  const segment = brut.split(/[/\\]/).pop() ?? '';
  // Liste BLANCHE de caractères — une liste noire oublie toujours un cas.
  const propre = segment.replace(/[^A-Za-z0-9._-]/g, '');
  // Un nom qui ne commence pas par un caractère utile (« .json », « ..json »)
  // n'est pas un nom : on retombe sur le défaut plutôt que d'écrire un fichier
  // caché que personne ne retrouvera.
  if (!/^[A-Za-z0-9]/.test(propre)) return NOM_PAR_DEFAUT;
  return propre;
}

/* ══ ③ Le refus de plafond, expliqué et jamais reproduit ═════════════════ */

/** Le délai avant la prochaine fenêtre, en UNITÉ + NOMBRE — jamais en phrase. */
export type DelaiAvant = { unite: 'minute' | 'heure' | 'jour'; valeur: number };

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const JOUR = 24 * HEURE;

/**
 * **Combien de temps reste-t-il ?**
 *
 * `EXPORT_RATE_LIMITED` porte `nextAt` en ISO. Le site, lui, écrit « tu pourras
 * en redemander un demain » — **faux dès que le dernier export date de 23 h 10**,
 * où la prochaine fenêtre s'ouvre *aujourd'hui*. *Le serveur sert une date, et
 * le site affiche un adverbe.* Défaut du site nommé dans D279 1E, non corrigé
 * ici : c'est un lot de site.
 *
 * On rend une unité et un nombre, et c'est le dictionnaire qui écrit la phrase —
 * *un nombre s'écrit dans la langue de celui qui le lit* (D108).
 *
 * ── LA LIMITE DE CETTE FONCTION, ÉCRITE PLUTÔT QUE TUE ──────────────────────
 * L'écart est calculé avec l'horloge de l'APPAREIL. Une horloge faussée donne
 * un délai faux. C'est acceptable **parce que le refus ne vient pas d'ici** : le
 * serveur refuse, l'app explique. Si l'horloge ment, la phrase est approximative
 * et le geste reste exactement aussi permis — ou aussi refusé — qu'avant.
 * *Mentir sur un délai est un désagrément ; décider d'un refus sur une horloge
 * locale serait un défaut.*
 *
 * `null` quand la date est illisible ou déjà passée : il n'y a alors rien à
 * annoncer, et **affirmer « dans 0 minute » serait pire que se taire** — c'est
 * la leçon des quatre états de D156 (« rien » et « on ne sait pas »).
 */
export function delaiAvant(nextAt: unknown, maintenantMs: number): DelaiAvant | null {
  if (typeof nextAt !== 'string') return null;
  const instant = new Date(nextAt).getTime();
  if (Number.isNaN(instant)) return null;
  const ecart = instant - maintenantMs;
  if (ecart <= 0) return null;
  if (ecart >= JOUR) return { unite: 'jour', valeur: Math.ceil(ecart / JOUR) };
  if (ecart >= HEURE) return { unite: 'heure', valeur: Math.ceil(ecart / HEURE) };
  return { unite: 'minute', valeur: Math.ceil(ecart / MINUTE) };
}

/**
 * **`Math.ceil` et non `Math.floor`, et c'est une décision.**
 *
 * `ancienneteDe` (`lib/boite.ts`) arrondit vers le BAS, parce qu'elle parle du
 * passé : « il y a 3 h » pour 3 h 50 est vrai. Ici on parle d'une attente, et
 * arrondir vers le bas annoncerait « dans 3 h » pour 3 h 50 — soit un membre qui
 * revient trop tôt et se fait refuser une seconde fois. *Un délai annoncé trop
 * court transforme une information en promesse non tenue.*
 */
export const ARRONDI_VERS_LE_HAUT = true;

/* ══ ④ Ce que l'écran montre ═════════════════════════════════════════════ */

/**
 * **CINQ ÉTATS, et le cinquième est celui que le site n'a pas.**
 *
 *   · `pret`      — on peut demander ;
 *   · `en-cours`  — la demande est partie ;
 *   · `code`      — le serveur veut la fenêtre sudo : la porte est ouverte ;
 *   · `plafonne`  — refusé jusqu'à `nextAt`, **sans qu'aucun code n'ait été
 *                   demandé** : le serveur vérifie le plafond AVANT sudo ;
 *   · `remis`     — le fichier est écrit et la feuille de partage s'est ouverte.
 *
 * `plafonne` est un état et non un message, parce qu'il **change ce que l'écran
 * propose** : redemander n'a aucun sens avant `nextAt`. *Un bouton qui mène à un
 * refus connu d'avance n'est pas un bouton, c'est un piège* — et le même
 * raisonnement a produit les quatre états de D156.
 */
export type EtatDeLExport = 'pret' | 'en-cours' | 'code' | 'plafonne' | 'remis';

/**
 * Le geste du bouton principal, selon l'état. **Il n'y a pas de branche
 * « réessayer » depuis `plafonne`** : c'est tout l'intérêt de l'état.
 */
export function gesteDuBouton(etat: EtatDeLExport): 'demander' | 'attendre' | 'rien' {
  if (etat === 'plafonne') return 'attendre';
  if (etat === 'en-cours' || etat === 'code') return 'rien';
  return 'demander';
}

/**
 * **Que faire d'un refus ?** — ET J'AI FAILLI ÉCRIRE LA TROISIÈME COPIE DE
 * CETTE RÈGLE, LE LENDEMAIN DU LOT QUI EN FUSIONNAIT DEUX.
 *
 * Premier jet : un `suiteDuRefus` local, avec sa propre table de codes et sa
 * propre `cleDuRefus`. Or `lib/fenetre-sudo.ts` répond déjà à exactement cette
 * question (`suiteDuGeste`), et D276 avait **supprimé** un `porte-sudo.ts`
 * voisin en écrivant que *deux modules « fenêtre » et « porte » sur le même
 * mécanisme est un piège de nom*. J'allais en faire un troisième, sous un
 * troisième nom. **Et c'est le balayage des écrans sudo qui l'a dit, pas moi** —
 * il a rougi sur le cinquième écran, ce qui est précisément ce qu'une dette
 * NOMMÉE doit faire quand on l'aggrave.
 *
 * Donc : **composition, pas duplication.** La règle partagée classe `null` et
 * `SUDO_REQUIRED` ; ce module n'ajoute que la branche qui lui appartient.
 *
 * ── L'ORDRE EST LA MOITIÉ DE LA RÈGLE ───────────────────────────────────────
 * Le plafond est testé AVANT d'appeler la règle partagée : sans cela
 * `suiteDuGeste` classerait `EXPORT_RATE_LIMITED` en `refus` ordinaire, l'écran
 * afficherait une phrase et perdrait la date. *Un cas particulier placé après le
 * cas général n'est jamais atteint.*
 */
export const CODE_DU_PLAFOND = 'EXPORT_RATE_LIMITED';

export type SuiteDeLExport = SuiteDuGeste | { readonly suite: 'plafonne' };

export function suiteDeLExport(code: string | null | undefined): SuiteDeLExport {
  if (code === CODE_DU_PLAFOND) return { suite: 'plafonne' };
  return suiteDuGeste(code);
}
