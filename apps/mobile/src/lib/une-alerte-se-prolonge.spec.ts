/**
 * une-alerte-se-prolonge.spec.ts — les deux fronts disent la même échéance (D198)
 * ================================================================================
 * **LA DETTE ÉTAIT MAL NOMMÉE, ET LA RELIRE A TROUVÉ MIEUX.**
 *
 * D197 (3A) écrivait : « la prolongation (`POST /saved-routes/:id/extend`),
 * absente des **deux** fronts ». Mesuré avant d'écrire une ligne : le site
 * l'avait déjà (`useExtendSavedRoute`, bouton rendu dès qu'une alerte est
 * expirée ou expire sous sept jours) ; seul le téléphone ne l'avait pas.
 * *Une dette se RELIT avant d'être payée* — elle décrit le dépôt du jour où
 * elle a été écrite, pas celui du jour où on la prend.
 *
 * Et la relecture a trouvé le vrai défaut : **« expirée » ne voulait rien
 * dire.** Le moteur est gardé côté serveur
 * (`apps/trip-service/src/utils/une-alerte-qui-expire.spec.ts`) ; cette
 * fiche-ci garde ce que les deux ÉCRANS en font.
 *
 * ① **LE TÉLÉPHONE A SA PROLONGATION**, et elle appelle la bonne route.
 * ② **LES DEUX FRONTS LISENT LA MÊME RÈGLE**, et aucun n'en garde une copie.
 * ③ **LE MÊME SEUIL DES DEUX CÔTÉS** — expirée ou sous sept jours.
 * ④ **UNE ALERTE ÉTEINTE N'OFFRE PLUS SA BASCULE**, sur les deux fronts.
 * ⑤ **LES MOTS SONT CEUX DU SITE**, et les clés existent dans les deux langues.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  doitEtreEteinte,
  doitEtrePrevenue,
  estExpiree,
  expireBientot,
  PREAVIS_EN_JOURS,
  PROLONGATION_EN_MOIS,
  sonneEncore,
} from '@packages/alertes/cycle-de-vie';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = resolve(__dirname, '../../../..');
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), 'utf8');


const ECRAN = 'apps/mobile/src/app/(tabs)/favorites.tsx';
const API = 'apps/mobile/src/lib/api/favorite.api.ts';
const CARTE_SITE = 'apps/user-ui/src/components/saved-routes/SavedRouteCard.tsx';
const HELPERS_SITE = 'apps/user-ui/src/lib/saved-route.helpers.ts';

const JOUR = 24 * 60 * 60 * 1000;
const MIDI = new Date('2026-12-05T12:00:00.000Z');
const dans = (jours: number): string => new Date(MIDI.getTime() + jours * JOUR).toISOString();

/* ──────────────────── ① le téléphone a sa prolongation ──────────────────── */

describe('① le geste existe, et il part au bon endroit', () => {
  it('l’appel vise `POST /saved-routes/:id/extend`', () => {
    const api = sansCommentaires(lire(API));
    expect(api).toContain('export function prolongerUneAlerte');
    expect(api).toMatch(/\/saved-routes\/\$\{id\}\/extend`,\s*\{\s*method:\s*'POST'\s*\}/);
  });

  it('la route existe côté serveur, et elle est montée', () => {
    /**
     * Elle existait depuis la première version des alertes : le téléphone ne
     * l'appelait pas, et c'est tout ce qui manquait ici. La fiche le LIT
     * plutôt que de le supposer.
     */
    const routeur = sansCommentaires(lire('apps/auth-service/src/routes/saved-route.router.ts'));
    expect(routeur).toContain('"/saved-routes/:id/extend"');
    expect(routeur).toContain('extendSavedRoute');
  });

  it('l’écran appelle le geste, et seulement lui pour prolonger', () => {
    const ecran = sansCommentaires(lire(ECRAN));
    expect(ecran).toContain('prolongerUneAlerte(alerte.id)');
    // Le téléphone n'invente pas sa propre durée : il la LIT de la règle.
    expect(ecran).toContain('PROLONGATION_EN_MOIS');
    expect(ecran).not.toMatch(/\b6\s*mois\b/);
  });

  it('un refus ne passe pas pour une réussite', () => {
    /**
     * `ROUTE_ALERT_NOT_FOUND` et `NOT_OWNER` sont les deux refus du serveur.
     * Les avaler laisserait le membre croire son alerte prolongée — le défaut
     * que ce lot corrige, replacé dans le geste qui le corrige.
     */
    const ecran = sansCommentaires(lire(ECRAN));
    const bloc = ecran.slice(ecran.indexOf('const prolonger ='));
    expect(bloc).toContain('catch');
    expect(bloc).toContain("t('wishes.extendError')");
    const reussite = bloc.indexOf("t('wishes.extended'");
    const appel = bloc.indexOf('await prolongerUneAlerte(');
    expect(appel).toBeGreaterThan(-1);
    expect(reussite).toBeGreaterThan(appel);
  });
});

/* ─────────────── ② une seule règle, lue par les deux fronts ─────────────── */

describe('② aucun front ne garde sa copie de la règle', () => {
  it('le téléphone importe la règle partagée', () => {
    const ecran = sansCommentaires(lire(ECRAN));
    expect(ecran).toContain("from '@packages/alertes/cycle-de-vie'");
    expect(ecran).toContain('estExpiree(');
    expect(ecran).toContain('expireBientot(');
  });

  it('le site délègue ses deux helpers au lieu de comparer des dates', () => {
    const helpers = sansCommentaires(lire(HELPERS_SITE));
    expect(helpers).toContain('from "@packages/alertes/cycle-de-vie"');
    expect(helpers).toContain('estExpiree(');
    expect(helpers).toContain('expireBientot(');
    /**
     * Les deux copies locales comparaient des `Date` à la main — et sur une
     * échéance illisible, toute comparaison est fausse, donc une alerte au
     * `expiresAt` corrompu passait pour vivante sans que rien ne l'ait décidé.
     * La règle partagée l'assume maintenant, et pour une raison écrite.
     */
    expect(helpers).not.toContain('new Date(savedRoute.expiresAt) <');
    expect(helpers).not.toContain('threshold.setDate(');
  });

  it('aucun écran ne recalcule une échéance à la main', () => {
    // Un balayage des deux fronts : si une troisième comparaison apparaît, on
    // le voit ici — *il ne faut pas chercher LA copie, il faut les COMPTER*.
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const fichiers: string[] = [];
    const pile = [join(RACINE, 'apps/mobile/src'), join(RACINE, 'apps/user-ui/src')];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        if (entree === 'node_modules') continue;
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (/\.tsx?$/.test(complet) && !complet.includes('.spec.')) fichiers.push(complet);
      }
    }
    expect(fichiers.length).toBeGreaterThan(200);

    const fautifs = fichiers
      .filter((f) => /expiresAt\s*\)?\s*[<>]|expiresAt\s*\)\s*\.getTime\(\)\s*[<>]/.test(sansCommentaires(readFileSync(f, 'utf8'))))
      .map((f) => f.slice(RACINE.length + 1));
    expect(fautifs).toEqual([]);
  });
});

/* ───────────────────── ③ le même seuil des deux côtés ───────────────────── */

describe('③ les deux fronts offrent la prolongation au même moment', () => {
  it('le site : expirée OU sous le préavis', () => {
    const carte = sansCommentaires(lire(CARTE_SITE));
    expect(carte).toContain('expiresWithinDays(savedRoute, 7)');
    expect(carte).toMatch(/\{\(expired \|\| expiringSoon\) &&/);
  });

  it('le téléphone : la même disjonction, lue de la règle', () => {
    const ecran = sansCommentaires(lire(ECRAN));
    expect(ecran).toMatch(
      /estExpiree\(wish, maintenant\) \|\| expireBientot\(wish, maintenant\)/
    );
    // Et aucun seuil écrit en dur dans l'écran : il vit dans la règle.
    expect(ecran).not.toMatch(/\b7\s*\*\s*24\b/);
  });

  it('le seuil est le même nombre, et il n’a qu’un domicile', () => {
    expect(PREAVIS_EN_JOURS).toBe(7);
    const vivante = { isActive: true, expiryWarningSentAt: null };
    expect(expireBientot({ ...vivante, expiresAt: dans(6) }, MIDI)).toBe(true);
    expect(expireBientot({ ...vivante, expiresAt: dans(8) }, MIDI)).toBe(false);
    // Déjà morte : ce n'est plus « bientôt », c'est « expirée ».
    expect(expireBientot({ ...vivante, expiresAt: dans(-1) }, MIDI)).toBe(false);
    expect(estExpiree({ expiresAt: dans(-1) }, MIDI)).toBe(true);
  });

  it('les trois états sont exclusifs deux à deux', () => {
    /**
     * *Un état qui en recouvre un autre n'est pas un état, c'est une vue.* Si
     * « expirée » et « expire bientôt » pouvaient être vrais ensemble, les
     * deux écrans afficheraient deux mots pour une seule alerte.
     */
    for (const jours of [-30, -1, -0.001, 0.001, 3, 7, 7.5, 30, 365]) {
      const alerte = { expiresAt: dans(jours), isActive: true };
      expect(estExpiree(alerte, MIDI) && expireBientot(alerte, MIDI)).toBe(false);
    }
  });
});

/* ───────────── ④ une alerte éteinte n'offre plus sa bascule ─────────────── */

describe('④ la bascule e-mail disparaît sur une alerte éteinte', () => {
  it('le téléphone la retire', () => {
    const ecran = sansCommentaires(lire(ECRAN));
    expect(ecran).toMatch(/\{!estExpiree\(wish, maintenant\) \? \(/);
  });

  it('le site la retire aussi, et ne la grise plus', () => {
    /**
     * La griser se défendait quand « expirée » ne voulait rien dire : le
     * serveur envoyait encore, et le bouton éteint était le seul endroit du
     * produit qui prétendait le contraire. *Un contrôle désactivé n'explique
     * rien* (A209) — il laisse le membre chercher ce qu'il a mal fait.
     */
    const carte = sansCommentaires(lire(CARTE_SITE));
    expect(carte).toContain('{!expired && (');
    expect(carte).not.toContain('disabled={isUpdating || expired}');
  });

  it('la règle dit la même chose au serveur : une éteinte ne sonne pas', () => {
    const eteinte = { expiresAt: dans(-1), isActive: false, emailEnabled: true };
    expect(sonneEncore(eteinte, MIDI)).toBe(false);
    // …et une passe de cron ne la retouche pas.
    expect(doitEtreEteinte(eteinte, MIDI)).toBe(false);
    expect(doitEtrePrevenue(eteinte, MIDI)).toBe(false);
  });
});

/* ──────────────── ⑤ les mots du site, dans les deux langues ─────────────── */

describe('⑤ un seul nom par concept, et aucune clé manquante', () => {
  const dico = (app: 'mobile' | 'user-ui', langue: 'fr' | 'en'): Record<string, any> =>
    JSON.parse(
      lire(
        app === 'mobile'
          ? `apps/mobile/messages/${langue}/favorites.json`
          : `apps/user-ui/messages/${langue}/savedRoutes.json`
      )
    );

  it.each(['fr', 'en'] as const)('les cinq mots de l’échéance existent en %s', (langue) => {
    /**
     * **L'angle mort de D83** : une clé n'est vue ni par `tsc`, ni par le
     * miroir FR/EN de la CI (il compare les deux langues ENTRE ELLES, donc il
     * est vert si la clé manque des deux), ni par ce harnais sans rendu. Une
     * clé absente fait lire au membre le CHEMIN de la clé.
     */
    const wishes = dico('mobile', langue).wishes as Record<string, string>;
    for (const cle of ['expired', 'expiringSoon', 'extend', 'extended', 'extendError']) {
      expect(typeof wishes[cle]).toBe('string');
      expect(wishes[cle].length).toBeGreaterThan(0);
    }
  });

  it.each(['fr', 'en'] as const)('et ce sont les mots du site, en %s', (langue) => {
    /**
     * D190 : *on vise un USAGE, jamais une orthographe* — mais ici l'usage EST
     * le mot, et D102 a déjà attrapé deux libellés anglais inventés. Le
     * dictionnaire du site est lu avec `readFileSync`, jamais importé : un
     * `import` à travers une frontière de projet ferait BUILD user-ui avant
     * les fiches du mobile (D93).
     */
    const ici = dico('mobile', langue).wishes as Record<string, string>;
    const labas = dico('user-ui', langue).card as Record<string, string>;
    const normalise = (s: string): string => s.replace(/[’']/g, "'");
    for (const cle of ['expired', 'expiringSoon', 'extend'] as const) {
      expect(normalise(ici[cle])).toBe(normalise(labas[cle]));
    }
  });

  it('la durée annoncée au membre est un PARAMÈTRE, pas un chiffre écrit', () => {
    /**
     * « Alerte prolongée de 6 mois » écrit en dur dérive le jour où la durée
     * change : le serveur appliquerait huit mois et l'écran en annoncerait
     * six. Le nombre vient de la règle, qui le tient du serveur.
     */
    for (const langue of ['fr', 'en'] as const) {
      const wishes = dico('mobile', langue).wishes as Record<string, string>;
      expect(wishes.extended).toContain('{mois}');
      expect(wishes.extended).not.toMatch(/\b6\b/);
    }
    expect(PROLONGATION_EN_MOIS).toBe(6);
  });

  it('aucune clé ne porte de point', () => {
    // next-intl refuse le NAMESPACE entier au rendu si une clé contient un `.`.
    const parcourir = (objet: unknown): void => {
      if (typeof objet !== 'object' || objet === null) return;
      for (const [cle, valeur] of Object.entries(objet)) {
        expect(cle).not.toContain('.');
        parcourir(valeur);
      }
    };
    for (const langue of ['fr', 'en'] as const) parcourir(dico('mobile', langue));
  });
});
