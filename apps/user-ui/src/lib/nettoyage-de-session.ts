/**
 * nettoyage-de-session.ts — une seule sortie, côté site (P0)
 * ===========================================================
 * **LE DÉFAUT, MESURÉ.** La déconnexion du site faisait exactement ceci :
 *
 * ```ts
 * queryClient.setQueryData(["user"], null);   // et rien d'autre
 * ```
 *
 * Une clé sur dix-huit. **Et aucune des dix-huit n'est cloisonnée par
 * utilisateur** — `["my-trips"]`, `["saved-routes"]`, `["following"]`,
 * `["home","my-shipments"]`, `["me","quick-replies"]`, `["trips-search", params]`,
 * les favoris, les fils de discussion : des données d'un compte sous une clé qui
 * n'en nomme aucun. Avec un `gcTime` de dix minutes, le compte suivant lisait
 * donc le cache du précédent — ses trajets, ses envois, ses alertes, ses
 * Voyageurs suivis.
 *
 * La connexion ne valait pas mieux : `LoginForm` n'invalidait que `["user"]`
 * lui aussi. Ni l'entrée ni la sortie ne vidaient le reste.
 *
 * ── POURQUOI `clear()` ET PAS UNE LISTE DE CLÉS ─────────────────────────────
 * Lister les clés à retirer, c'est reproduire le défaut qu'on corrige : la
 * dix-neuvième requête n'y serait pas. `clear()` est **inénumérable**, donc
 * exhaustif par construction — *le meilleur garde contre une liste incomplète
 * est l'absence de liste*, et c'est le même raisonnement que le registre du
 * téléphone.
 *
 * Conséquence assumée : les données PUBLIQUES déjà chargées (une page de trajet
 * public, un profil public) sont vidées aussi et seront redemandées. C'est le
 * bon arbitrage — *une requête de trop est un coût, une donnée de trop est une
 * fuite.*
 *
 * ── CE QUI RESTE DANS LE NAVIGATEUR, ET C'EST UNE LISTE FERMÉE ──────────────
 * **Le thème et la langue** survivent : ce sont des propriétés du navigateur,
 * pas de la personne, et les reprendre au visiteur suivant serait un changement
 * qu'il n'a pas demandé (le même arbitrage que D147 sur le téléphone). **Le
 * consentement d'audience** survient également, et il le DOIT : un refus
 * oublié ferait reposer la question à chaque visite, ce qui est exactement ce
 * qu'un refus interdit (`analytics.ts` lui donne déjà six mois, refus compris).
 *
 * Tout le reste part, y compris ce qui semble anodin — *« anodin » est un
 * jugement qu'on porte sur une donnée dont on a oublié ce qu'elle contient.*
 *
 * Ce module ne dépend d'AUCUN composant : il prend le `QueryClient` en
 * paramètre, pour que le harnais d'A224 puisse l'éprouver sans rien monter.
 */

/**
 * Les clés de stockage navigateur qui portent quelque chose de la personne, et
 * que la sortie efface. Recensées à la main, parce qu'elles sont peu nombreuses
 * et qu'une fiche les confronte aux écritures réelles trouvées dans `src/`.
 *
 * `pwd_reset_*` et `register_verification_*` portent un jeton COURT (15 min) et
 * une adresse e-mail : un parcours de réinitialisation laissé en plan ne doit
 * pas attendre le visiteur suivant. `yamba.search.weightKg` est le poids du
 * colis — une préférence de recherche, donc de la personne et non de
 * l'appareil.
 */
import { clesAMigrer, clesAOublierAuDepart, clesDesAutresMembres } from "./cloisonnement-par-membre";

export const CLES_A_OUBLIER = [
  "pwd_reset_email",
  "pwd_reset_token",
  "register_verification_email",
  "register_verification_token",
  "yamba.search.weightKg",
] as const;

/**
 * Ce qui SURVIT, nommé explicitement. Cette liste n'est pas appliquée par le
 * code — `CLES_A_OUBLIER` l'est — elle est **lue par une fiche**, qui vérifie
 * qu'aucune de ces clés n'a glissé dans la liste des effacements. *Une liste de
 * ce qui reste, écrite à côté de ce qui part, est ce qui rend la décision
 * relisible dans six mois.*
 */
export const CLES_CONSERVEES = [
  // Apparence et langue : propriétés du NAVIGATEUR (arbitrage D147).
  "theme",
  "lang",
  // Consentement d'audience : un refus oublié ferait reposer la question, ce
  // qu'un refus interdit. `analytics.ts` lui donne six mois, refus compris.
  "yamba_consent",
] as const;

/** Le minimum que ce module exige d'un `QueryClient` — pas d'import de TanStack. */
type CacheDeRequetes = {
  clear: () => void;
};

export type ResultatDuNettoyage = {
  /** Le cache de requêtes a-t-il été vidé ? Faux seulement s'il a jeté. */
  readonly cacheVide: boolean;
  /** Les clés de stockage effacées. */
  readonly clesOubliees: string[];
};

/**
 * **LA SORTIE UNIQUE.** Appelée à la déconnexion **et avant toute connexion**,
 * parce qu'un compte peut en remplacer un autre sans déconnexion visible — une
 * session expirée côté serveur, un 401, et la connexion suivante est celle d'un
 * autre membre sans qu'aucune déconnexion n'ait eu lieu.
 *
 * **Rien ne peut interrompre la suite.** Un `localStorage` indisponible (mode
 * privé, stockage bloqué) fait jeter l'accès, et ce serait le pire moment pour
 * abandonner à moitié : chaque geste est isolé.
 */
export function nettoyerLaSession(cache: CacheDeRequetes): ResultatDuNettoyage {
  let cacheVide = false;
  try {
    cache.clear();
    cacheVide = true;
  } catch {
    /* Un cache qui refuse de se vider ne doit pas empêcher le reste de partir. */
  }

  const clesOubliees: string[] = [];
  for (const cle of CLES_A_OUBLIER) {
    for (const magasin of magasins()) {
      try {
        magasin.removeItem(cle);
        if (!clesOubliees.includes(cle)) clesOubliees.push(cle);
      } catch {
        /* Mode privé ou stockage bloqué : sans conséquence ici. */
      }
    }
  }

  /**
   * **R00.5 — LE BALAYAGE DE PRÉFIXE, et c'est ce qui manquait.** La liste
   * ci-dessus ne peut nommer que des clés FIXES. Or trois familles du site
   * construisent la leur (`…pendingPayment:<tripId>`, le brouillon de
   * réservation, `yamba:form:<clé>`) : elles survivaient à la déconnexion, et
   * sur le même onglet B pouvait lire celles de A.
   *
   * Ce module l'avait prédit sur lui-même — *« une liste de dix-huit clés est
   * une liste où la dix-neuvième ne serait pas »*. Depuis R00.5, toute donnée de
   * membre vit sous un espace préfixé, et **le préfixe s'efface en bloc** : la
   * clé écrite demain est couverte sans que personne l'inscrive ici.
   *
   * Les clés d'appareil (thème, langue, consentement) ne portent aucun espace,
   * donc ce balayage ne peut pas les atteindre — garanti par `CLES_DAPPAREIL`
   * et ses fiches.
   */
  for (const magasin of magasins()) {
    try {
      const toutes: string[] = [];
      for (let i = 0; i < magasin.length; i += 1) {
        const cle = magasin.key(i);
        if (cle !== null) toutes.push(cle);
      }
      for (const cle of clesAOublierAuDepart(toutes)) {
        try {
          magasin.removeItem(cle);
          if (!clesOubliees.includes(cle)) clesOubliees.push(cle);
        } catch {
          /* Une clé qui refuse de partir n'empêche pas les suivantes. */
        }
      }
    } catch {
      /* Énumérer le magasin peut jeter quand le stockage est bloqué. */
    }
  }

  return { cacheVide, clesOubliees };
}

/**
 * Les deux magasins, et **les deux comptent** : `sessionStorage` a porté ces
 * parcours avant `localStorage` (`usePersistedFormState` le fait encore, même
 * s'il n'a aujourd'hui aucun consommateur). *Effacer une clé dans un seul
 * magasin la laisse dans l'autre.*
 *
 * Hors navigateur (rendu serveur, harnais `testEnvironment: node`), la liste est
 * vide et la fonction ne fait rien de ce côté — sans jeter.
 */
function magasins(): Storage[] {
  const trouves: Storage[] = [];
  try {
    if (typeof window !== "undefined") {
      if (window.localStorage) trouves.push(window.localStorage);
      if (window.sessionStorage) trouves.push(window.sessionStorage);
    }
  } catch {
    /* L'accès lui-même peut jeter quand le stockage est bloqué. */
  }
  return trouves;
}

/**
 * **L'ARRIVÉE D'UN MEMBRE (R00.5).** Pendant du départ, et il fait deux choses
 * que `nettoyerLaSession` ne peut pas faire : lui ne sait pas QUI arrive.
 *
 * ① **Le déménagement du visiteur.** On peut commencer une réservation sans
 *    compte et se connecter au milieu du tunnel : l'espace anonyme devient celui
 *    du membre, sinon le cloisonnement **jetterait** le brouillon au moment
 *    précis où la personne s'engage. *Un rangement qui perd ce qu'il range n'en
 *    est pas un.*
 *
 * ② **La purge des autres espaces**, et c'est un FILET, pas une redondance : si
 *    un départ a été interrompu — onglet fermé, stockage momentanément refusé —
 *    les clés du compte précédent sont encore là quand le suivant arrive.
 *
 * Appelé quand `/auth/me` rend un membre, jamais pendant un rendu : *une
 * fonction qui répond à une question n'écrit jamais* (CQS, le défaut de D83).
 */
export function accueillirLeMembre(idMembre: string): { migrees: string[]; purgees: string[] } {
  const migrees: string[] = [];
  const purgees: string[] = [];
  if (idMembre.trim().length === 0) return { migrees, purgees };

  for (const magasin of magasins()) {
    try {
      const toutes: string[] = [];
      for (let i = 0; i < magasin.length; i += 1) {
        const cle = magasin.key(i);
        if (cle !== null) toutes.push(cle);
      }

      for (const { depuis, vers } of clesAMigrer(toutes, idMembre)) {
        try {
          const valeur = magasin.getItem(depuis);
          if (valeur === null) continue;
          magasin.setItem(vers, valeur);
          magasin.removeItem(depuis);
          if (!migrees.includes(vers)) migrees.push(vers);
        } catch {
          /* Une clé qui refuse de déménager reste où elle est : le pire cas est
             un brouillon oublié, jamais une donnée montrée au mauvais compte. */
        }
      }

      for (const cle of clesDesAutresMembres(toutes, idMembre)) {
        try {
          magasin.removeItem(cle);
          if (!purgees.includes(cle)) purgees.push(cle);
        } catch {
          /* Ici l'échec compte : on le laisse passer parce que la LECTURE est
             déjà impossible (B ne cherche pas dans l'espace de A), mais le
             balayage du prochain départ repassera. */
        }
      }
    } catch {
      /* Énumérer le magasin peut jeter quand le stockage est bloqué. */
    }
  }
  return { migrees, purgees };
}
