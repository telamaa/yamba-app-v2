/**
 * lignes-autonomes.spec.ts — une ligne autonome prend la capitale, un fragment non
 * ================================================================================
 * Signalé à l'écran : « Estimation » s'écrivait en minuscule sous le prix de
 * chaque carte de résultat, et se lisait comme une faute de frappe.
 *
 * ── POURQUOI CE N'EST PAS UN BALAYAGE ───────────────────────────────────────
 * **Mesuré avant d'écrire une ligne** : sur les dictionnaires français du
 * mobile, **36 chaînes commencent par une minuscule** — et la très grande
 * majorité le doit. Un balayage les rougirait toutes :
 *
 *   · des FRAGMENTS insérés dans une phrase (« de {name} », « sous {remaining} »,
 *     « quelqu'un », « le Voyageur ») ;
 *   · des ITEMS de liste qui suivent une amorce (les critères de mot de passe,
 *     les engagements de la charte) ;
 *   · des UNITÉS (« kg »), des SUBSTITUTS (« prenom@email.com »), des
 *     CONNECTEURS (« ou », « dès ») ;
 *   · et des noms accessibles qui se recollent à autre chose.
 *
 * *Un faux positif coûte autant qu'un trou, parce qu'on finit par l'éteindre*
 * (D110). **Le défaut n'est donc pas systémique : il tient en trois chaînes**,
 * et cette fiche épingle les trois — plus, ce qui compte davantage, **quelques
 * fragments qui doivent RESTER en minuscule**, pour que personne ne « corrige »
 * la règle dans le mauvais sens.
 *
 * La distinction se dit en une phrase : **une ligne qui ne continue aucune
 * phrase prend la capitale ; un morceau qui s'insère dans une autre, non.**
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dico = (langue: 'fr' | 'en', domaine: string) =>
  JSON.parse(
    readFileSync(resolve(__dirname, `../../messages/${langue}/${domaine}.json`), 'utf8')
  ) as Record<string, Record<string, string>>;

/** Les trois lignes AUTONOMES : elles se lisent seules, sous un titre ou un prix. */
const AUTONOMES = [
  ['search', 'filters', 'weightAssumed'],
  ['search', 'filters', 'weightChosen'],
  ['search', 'card', 'totalForWeight'],
] as const;

/**
 * Des FRAGMENTS, et leur raison. Ils s'insèrent dans une phrase ou suivent une
 * amorce : les capitaliser produirait « Thomas N. De Marie » ou « il reste Sous
 * 3 h ». La raison est obligatoire, et la fiche vérifie qu'elle dépasse vingt
 * caractères — *une exception sans raison est une omission déguisée* (A224 lot 5).
 */
const FRAGMENTS: ReadonlyArray<{
  domaine: string;
  bloc: string;
  cle: string;
  raison: string;
}> = [
  {
    domaine: 'myShipments',
    bloc: '',
    cle: 'carrier',
    raison: 's’insère après le nom du Voyageur : « Thomas N. » + « avec {name} »',
  },
  {
    domaine: 'myDeals',
    bloc: '',
    cle: 'shipper',
    raison: 'même forme, côté Expéditeur : un morceau de phrase, jamais une ligne',
  },
  {
    domaine: 'search',
    bloc: 'card',
    cle: 'fromPrice',
    raison: 'préfixe un prix sur la MÊME ligne (« dès 24,85 € ») — une capitale couperait la phrase en deux',
  },
  {
    domaine: 'tabs',
    bloc: 'activity',
    cle: 'waitingIn',
    raison: 'se colle à une échéance dans une phrase d’attente (« … sous 3 h »), pas une ligne à lui',
  },
];

/**
 * **UNE EXCEPTION EST PARTIE AVEC SON OBJET (R31, D288).**
 *
 * `tabs.parametres.carteAction` figurait ici — « nom accessible recollé par la
 * carte de compte : *<nom> — voir mon profil public* ». La clé **n'existe plus** :
 * la carte lit désormais le titre de l'écran qu'elle ouvre, parce que le libellé
 * recopié avait survécu à sa destination.
 *
 * *Une exception qui survit à son objet devient un mensonge* (A224 lot 5) — et
 * c'est pourquoi la fiche ci-dessous exige que chaque clé citée EXISTE encore :
 * la retirer de la liste était obligatoire, pas optionnel.
 */

describe('les trois lignes autonomes prennent la capitale', () => {
  it.each(['fr', 'en'] as const)('%s : chacune commence par une majuscule', (langue) => {
    for (const [domaine, bloc, cle] of AUTONOMES) {
      const phrase = dico(langue, domaine)[bloc][cle];
      expect(typeof phrase).toBe('string');
      // `toUpperCase` plutôt qu'une plage de caractères : « É » et « À » sont des
      // majuscules que `[A-Z]` ne connaît pas, et ce dépôt écrit en français.
      expect(phrase[0]).toBe(phrase[0].toUpperCase());
    }
  });

  it('et la paire du panneau de poids est capitalisée des DEUX côtés', () => {
    // Elles s'affichent dans le MÊME emplacement, en alternance : en capitaliser
    // une seule remplacerait une incohérence par une autre.
    for (const langue of ['fr', 'en'] as const) {
      const f = dico(langue, 'search').filters;
      expect(f.weightAssumed[0]).toBe(f.weightAssumed[0].toUpperCase());
      expect(f.weightChosen[0]).toBe(f.weightChosen[0].toUpperCase());
    }
  });
});

describe('les fragments RESTENT en minuscule, chacun avec sa raison', () => {
  it('la liste n’est pas vide, et chaque raison est écrite', () => {
    /**
     * **CE PLANCHER EST PASSÉ DE 5 À 4 LE 11/12, ET SA RAISON EST ÉCRITE.**
     *
     * Il garde une seule chose : *un balayage qui ne balaie rien est vert pour
     * la pire raison* (A224 lot 5). Il ne garde PAS un nombre d'exceptions —
     * R31 (D288) a **supprimé** la clé `tabs.parametres.carteAction`, donc son
     * entrée devait partir, et la fiche qui exige que chaque clé citée existe
     * encore l'imposait.
     *
     * *Une dette remboursée fait rougir son compteur, et la fiche change alors
     * de CHIFFRE en disant pourquoi — jamais en silence* (D129). Baisser une
     * borne sans sa raison serait l'inverse : une fiche qu'on désarme.
     */
    expect(FRAGMENTS.length).toBeGreaterThanOrEqual(4);
    for (const { raison } of FRAGMENTS) {
      expect(raison.length).toBeGreaterThan(20);
    }
  });

  it.each(
    FRAGMENTS.map((f) => [`${f.domaine}.${f.bloc || '·'}.${f.cle}`, f] as const)
  )('%s ne se capitalise pas', (_nom, fragment) => {
    const { domaine, bloc, cle } = fragment;
    for (const langue of ['fr', 'en'] as const) {
      const racine = dico(langue, domaine);
      const phrase = (bloc === '' ? racine : (racine[bloc] as unknown as Record<string, string>))[
        cle
      ] as unknown as string;
      expect(typeof phrase).toBe('string');
      // Une chaîne qui commencerait par une variable (`{name} …`) n'est pas
      // concernée : on ne vérifie que celles qui commencent par une lettre.
      if (/^\p{L}/u.test(phrase)) {
        expect(phrase[0]).toBe(phrase[0].toLowerCase());
      }
    }
  });

  it('une entrée qui ne désigne plus rien fait ROUGIR cette fiche', () => {
    // Sinon elle survit à son objet et rassure sans rien garder (A224 lot 5).
    for (const { domaine, bloc, cle } of FRAGMENTS) {
      const racine = dico('fr', domaine);
      const noeud = bloc === '' ? racine : (racine[bloc] as unknown as Record<string, string>);
      expect(Object.keys(noeud)).toContain(cle);
    }
  });
});
