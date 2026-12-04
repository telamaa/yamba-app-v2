/**
 * accordeon-du-rendez-vous.ts — replié, sauf quand on t'attend (D173)
 * ===================================================================
 * Retour de recette : *« Regroupe tout le bloc Rendez-vous dans un accordéon,
 * pour que les messages commencent en haut de l'écran. »* Le bloc occupait le
 * haut du fil en permanence, y compris quand il n'y avait aucun rendez-vous et
 * rien à décider.
 *
 * **LA DÉCISION N'EST PAS « REPLIÉ » : c'est « replié SAUF quand on attend
 * quelque chose du membre ».** Un accordéon toujours replié cacherait une
 * proposition à accepter, et le membre ne saurait pas qu'on l'attend ; un
 * accordéon toujours déplié ne réglerait rien.
 *
 * ── POURQUOI CE MODULE EST SÉPARÉ DE `rendez-vous.ts` ───────────────────────
 * Le premier jet avait ajouté cette règle à `rendez-vous.ts`, qui porte déjà
 * `peutAccepter`. C'était le bon réflexe (D110 : ne pas inventer un second
 * domicile) et c'était impraticable : **ce module-là est propre au TÉLÉPHONE**,
 * il manipule le type `RendezVous` du client mobile, et le site a le sien
 * (`Meetup`). Le dupliquer entier pour une fonction aurait emporté tout le
 * reste.
 *
 * Ce module prend donc ses **entrées**, pas un type de front : trois champs et
 * deux booléens. Il est dupliqué octet pour octet entre les deux fronts —
 * huitième fichier pur dans ce cas — et chaque front lui passe ce qu'il a.
 *
 * *Une règle partagée ne doit dépendre d'aucun des types qu'elle sert.*
 *
 * Pur, sans aucun import (A223).
 */

export const STATUTS_DE_RENDEZ_VOUS = ['PROPOSED', 'ACCEPTED', 'CANCELLED'] as const;
export type StatutDuRendezVous = (typeof STATUTS_DE_RENDEZ_VOUS)[number];

/**
 * Ce que l'accordéon a besoin de savoir, et rien de plus. `null` = aucun
 * rendez-vous.
 */
export type SignauxDuRendezVous = {
  readonly statut: StatutDuRendezVous;
  /** Le rôle qui a proposé, comparé à celui du lecteur. */
  readonly proposePar: string;
  /** Le début, en ISO. Illisible ou absent : pas de résumé. */
  readonly debutA: string | null;
} | null;

export type ResumeDuRendezVous = {
  readonly statut: StatutDuRendezVous;
  readonly debutMs: number;
};

export type EtatDeLAccordeon = {
  readonly deplieParDefaut: boolean;
  /**
   * Le titre porte-t-il un signal ? **Vrai dans le même cas que
   * `deplieParDefaut`**, et c'est voulu : le membre peut replier d'un geste, et
   * le signal doit survivre à ce geste — sinon replier ferait disparaître
   * l'information qu'on l'attend.
   */
  readonly signale: boolean;
  readonly resume: ResumeDuRendezVous | null;
};

/**
 * Attend-on une réponse du LECTEUR ? C'est la seule question qui décide de
 * l'ouverture.
 *
 * **Trois conditions, et chacune a sa raison** : le rendez-vous est proposé (pas
 * encore accepté, pas annulé) ; il n'a pas été proposé par le lecteur (sinon
 * c'est lui qui attend l'autre) ; et le fil est ouvert à l'écriture (un fil
 * clos n'attend rien de personne).
 */
export function attendMaReponse(
  signaux: SignauxDuRendezVous,
  monRole: string,
  peutEcrire: boolean
): boolean {
  if (signaux === null || !peutEcrire) return false;
  return signaux.statut === 'PROPOSED' && signaux.proposePar !== monRole;
}

export function etatDeLAccordeon(
  signaux: SignauxDuRendezVous,
  monRole: string,
  peutEcrire: boolean
): EtatDeLAccordeon {
  const attend = attendMaReponse(signaux, monRole, peutEcrire);
  const debut = signaux?.debutA == null ? Number.NaN : new Date(signaux.debutA).getTime();
  return {
    deplieParDefaut: attend,
    signale: attend,
    /**
     * **Un rendez-vous ANNULÉ ne se résume pas.** Son titre dirait « annulé » à
     * côté d'une date qui n'aura pas lieu : c'est du bruit, pas un résumé. Et
     * une date illisible ne produit pas « NaN » dans un titre — le défaut
     * trouvé trois fois par A224 (lots 3 et 4).
     */
    resume:
      signaux === null || signaux.statut === 'CANCELLED' || Number.isNaN(debut)
        ? null
        : { statut: signaux.statut, debutMs: debut },
  };
}

/**
 * La clé i18n du statut dans le résumé. **Calculée**, donc épinglée par une
 * fiche dans les quatre dictionnaires — l'angle mort de D83.
 */
export function cleDuResume(statut: StatutDuRendezVous): string {
  return `meetup.resume.${statut}`;
}
