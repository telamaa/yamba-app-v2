/**
 * presentation-de-notification.spec.ts — la table en miroir (D151)
 * ================================================================
 * Deux fronts partagent des **intentions**, pas des hexadécimaux. Cette fiche
 * compare donc les SENS, et elle lit le site avec `readFileSync` — **jamais un
 * import** : une importation à travers une frontière de projet est une
 * dépendance de build, et elle ferait construire `user-ui` avant de lancer les
 * fiches du mobile (D93, mesuré à 53,6 s).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  PRESENTATIONS,
  PRESENTATION_PAR_DEFAUT,
  presentationDe,
  typesCouverts,
} from './presentation-de-notification';
import { CATALOGUE_DICONES } from './icones';
import { TONS, type TonDeStatut } from './ton-du-statut';

const SITE = resolve(
  __dirname,
  '../../../user-ui/src/components/dashboard/notifications/notifications.types.ts'
);

/** La table du site, relevée dans sa source : `"type": { icon: X, tone: "y" }`. */
function tonsDuSite(): Record<string, string> {
  const source = readFileSync(SITE, 'utf8');
  const bloc = source.slice(
    source.indexOf('const PRESENTATION'),
    source.indexOf('/** Fallback')
  );
  const releve: Record<string, string> = {};
  for (const m of bloc.matchAll(/"([^"]+)":\s*\{\s*icon:\s*\w+,\s*tone:\s*"(\w+)"\s*\}/g)) {
    releve[m[1]] = m[2];
  }
  return releve;
}

/** Le site nomme des TEINTES, nous des SENS — la même correspondance que D133. */
const EQUIVALENCES: Record<string, TonDeStatut> = {
  slate: 'neutre',
  teal: 'encours',
  amber: 'attention',
  emerald: 'fait',
  red: 'alerte',
};

describe('la sonde du site trouve bien sa table', () => {
  it('elle relève une table de taille plausible — sinon elle a visé à côté', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(Object.keys(tonsDuSite()).length).toBeGreaterThanOrEqual(20);
  });
});

describe('les deux fronts couvrent les MÊMES types', () => {
  it('aucun type du site ne manque au téléphone', () => {
    // *La table de présentation est la porte du texte* : le site l'a appris
    // trois fois (D119 bis, ANO-WEB-06, ANO-WEB-75 — un type sans entrée
    // s'affichait « Notification », sans titre).
    const manquants = Object.keys(tonsDuSite()).filter((type) => !(type in PRESENTATIONS));
    expect(manquants).toEqual([]);
  });

  it('et le téléphone n’en invente aucun que le site ignore', () => {
    // Un type connu d'un seul front est un type dont personne n'a décidé.
    const site = tonsDuSite();
    expect(typesCouverts().filter((type) => !(type in site))).toEqual([]);
  });

  it('la couverture se COMPTE, elle ne se suppose pas', () => {
    expect(typesCouverts().length).toBeGreaterThanOrEqual(25);
  });
});

describe('chaque type porte le même SENS des deux côtés', () => {
  it('aucun écart de ton', () => {
    const ecarts: string[] = [];
    for (const [type, tonDuSite] of Object.entries(tonsDuSite())) {
      const attendu = EQUIVALENCES[tonDuSite];
      const notre = PRESENTATIONS[type]?.ton;
      if (attendu !== undefined && notre !== undefined && notre !== attendu) {
        ecarts.push(`${type} : site « ${tonDuSite} » (${attendu}) ≠ mobile « ${notre} »`);
      }
    }
    expect(ecarts).toEqual([]);
  });

  it('et la correspondance des vocabulaires couvre les cinq tons', () => {
    // Si le site ajoutait une sixième teinte, l'écart ci-dessus resterait vert
    // faute d'équivalence — c'est ICI qu'on doit le voir.
    expect(Object.keys(EQUIVALENCES)).toHaveLength(5);
    expect(new Set(Object.values(EQUIVALENCES)).size).toBe(Object.keys(TONS).length);
  });
});

describe('chaque icône nommée existe au catalogue', () => {
  it.each(typesCouverts().map((type) => [type, PRESENTATIONS[type].icone]))(
    '%s → « %s »',
    (_type, icone) => {
      // D143 1B — un nom inventé ne doit pas arriver à l'écran : `tsc` le tient
      // déjà par l'union, la fiche le dit en français le jour où quelqu'un
      // élargit le type.
      expect(Object.keys(CATALOGUE_DICONES)).toContain(icone as string);
    }
  );
});

describe('le repli est une ligne NEUTRE, jamais une absence', () => {
  it('un type inconnu rend le repli, pas `undefined`', () => {
    // *Un écran qui ne sait pas quoi dire doit dire quelque chose de neutre,
    // jamais se taire* — et surtout pas montrer le CHEMIN de la clé (D83).
    expect(presentationDe('booking.quelque_chose_de_futur')).toEqual(PRESENTATION_PAR_DEFAUT);
  });

  it('le repli ne crie pas', () => {
    // Un événement inconnu n'est pas une alerte : en faire une ferait crier le
    // produit sur ce qu'il ne comprend pas.
    expect(PRESENTATION_PAR_DEFAUT.ton).toBe('neutre');
  });

  it('un espace parasite ne fait pas tomber un type connu dans le repli', () => {
    // Même garde que `cleDuLibelle` : la charge utile vient du serveur.
    expect(presentationDe(' booking.requested ')).toEqual(PRESENTATIONS['booking.requested']);
  });
});

describe('l’écran applique la table, sinon elle ne sert à rien', () => {
  const ecran = readFileSync(resolve(__dirname, '../app/notifications.tsx'), 'utf8');

  it('la rangée lit la présentation et peint son carré', () => {
    expect(ecran).toContain('presentationDe(notification.type)');
    expect(ecran).toContain('habillageDuTon(presentation.ton');
    expect(ecran).toContain('nom={presentation.icone}');
  });

  it('et le FOND de la ligne reste intact — D119 tient toujours', () => {
    // *Pas de fond coloré, qui ferait d'une boîte pleine un sapin de Noël.* La
    // pastille répond à « l'ai-je vu ? », le carré à « de quoi s'agit-il ? ».
    expect(ecran).toContain("backgroundColor: lue ? 'transparent' : Brand.mango");
    // **ON CADRE AVANT DE CHERCHER.** Un premier jet écrivait
    // `/styles\.ligne,[^]*habillage\.fond/` : en JavaScript `[^]` accepte le saut
    // de ligne, donc le motif balayait TOUT le fichier et attrapait le
    // `habillage.fond` du carré, cinquante lignes plus bas. *On vise le sens, pas
    // la forme* — et la bonne formulation est un COMPTE : la teinte du ton n'est
    // posée qu'à UN endroit, le carré.
    expect(ecran.split('habillage.fond')).toHaveLength(2);
    // Et le retour visuel de la ligne reste celui du thème, pas celui du ton.
    expect(ecran).toContain('pressed && mene && { backgroundColor: theme.backgroundElement }');
  });
});
