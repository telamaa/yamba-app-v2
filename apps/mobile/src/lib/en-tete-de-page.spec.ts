/**
 * en-tete-de-page.spec.ts — un en-tête, et un seul, pour les pages (D207)
 * ========================================================================
 * **D105 A UNIFIÉ LE BOUTON ET N'A JAMAIS REGARDÉ LA RANGÉE QUI LE PORTE.**
 *
 * Retour de recette : « les libellés des pages (Profil, Réglages…) devraient
 * être sur le même alignement que la flèche de retour comme sur toutes les
 * autres pages ». Compté — pas lu — les vingt-cinq écrans qui portent un
 * `BackButton` :
 *
 * ```
 * titre SUR la ligne du retour : 13      titre DESSOUS : 12
 * gouttières de barre : 2 (12 pt, 24 pt) écarts bouton-titre : 2
 * rangs typographiques : 3               espacements verticaux : 6
 * ```
 *
 * Chacun est défendable isolément ; le défaut est dans leur collection — c'est
 * D105 mot pour mot, un cran plus haut que le bouton qu'elle avait corrigé.
 *
 * ── CE QUE LA FICHE TIENT ───────────────────────────────────────────────────
 * ① le gabarit lit ses nombres au lieu de les écrire ;
 * ② aucune page n'affiche plus un grand titre SOUS son retour ;
 * ③ tout écran qui pose un `BackButton` à la main est NOMMÉ, avec sa raison ;
 * ④ le recensement se garde lui-même.
 *
 * **Pourquoi des exceptions plutôt qu'un alignement de force** : une barre
 * collante bordée n'est pas un en-tête de contenu (elle gère son propre inset
 * haut et porte un filet), un cadre d'étape porte une progression et non un
 * titre de page, et un chevron qui FLOTTE sur une image a besoin de son disque
 * (D105). *On recense ce qui diverge pour une raison, on ne le plie pas* —
 * la forme de D110, qui avait recensé vingt-neuf conteneurs au lieu de les
 * aligner.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import {
  ECART_RETOUR_TITRE,
  GOUTTIERE,
  HAUTEUR_DEN_TETE,
  SOUS_LEN_TETE,
} from './gabarit-de-page';
import { CIBLE_TACTILE_MINIMALE } from './icones';

const RACINE = resolve(__dirname, '..');
const DOSSIERS = [join(RACINE, 'app'), join(RACINE, 'components')];
const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

/**
 * Les écrans qui posent un `BackButton` à la main, et pourquoi.
 * La raison est obligatoire et doit dépasser vingt caractères.
 */
const EXCEPTIONS: ReadonlyArray<{ fichier: string; raison: string }> = [
  {
    fichier: 'components/ui/en-tete-de-page.tsx',
    raison: "C'est le gabarit lui-même : il est le seul à avoir le droit de poser le bouton.",
  },
  {
    fichier: 'app/notifications.tsx',
    raison:
      "Barre collante bordée : elle gère son propre inset haut et porte un filet. Ce n'est pas un en-tête qui défile avec la page.",
  },
  {
    fichier: 'app/conversation/[id].tsx',
    raison:
      'Même barre collante, et son texte est un interlocuteur plus un corridor — pas un titre de page.',
  },
  {
    fichier: 'app/direct/[id].tsx',
    raison:
      "Même barre collante que le fil d'un deal, et son texte est un interlocuteur plus la nature du fil — pas un titre de page (R56.4).",
  },
  {
    fichier: 'app/deal/[id]/index.tsx',
    raison: 'Barre collante bordée, construite une fois et réutilisée par chaque phase de l’écran.',
  },
  {
    fichier: 'app/deal/[id]/pickup.tsx',
    raison: 'Barre collante bordée, partagée entre les trois issues de la prise en charge.',
  },
  {
    fichier: 'app/deal/[id]/deliver.tsx',
    raison: 'Barre collante bordée, partagée entre les issues de la remise.',
  },
  {
    fichier: 'app/trips/mine.tsx',
    raison: 'Barre collante bordée au-dessus d’une liste ; D207 lui a rendu la gouttière de sa liste.',
  },
  {
    fichier: 'app/deals/mine.tsx',
    raison: 'Barre collante bordée au-dessus d’une liste ; D207 lui a rendu la gouttière de sa liste.',
  },
  {
    fichier: 'app/shipments/mine.tsx',
    raison: 'Barre collante bordée au-dessus d’une liste ; D207 lui a rendu la gouttière de sa liste.',
  },
  {
    fichier: 'app/trip/[id].tsx',
    raison:
      'Le chevron FLOTTE sur la photo du trajet : variante `boxed`, la raison écrite par D105.',
  },
  {
    fichier: 'app/user/[slug].tsx',
    raison: 'Le chevron flotte sur la bannière du profil public : même raison que la fiche trajet.',
  },
  {
    fichier: 'app/search/date.tsx',
    raison: 'Écran du tunnel de recherche : son en-tête porte la plage choisie, pas un titre de page.',
  },
  {
    fichier: 'app/publish-trip/date.tsx',
    raison: 'Écran du tunnel de publication : son en-tête porte l’étape, pas un titre de page.',
  },
  {
    fichier: 'components/city-picker.tsx',
    raison: 'Incrustation de choix de ville : le chevron FERME, il ne revient pas en arrière.',
  },
  {
    fichier: 'components/booking/booking-step-frame.tsx',
    raison: 'Cadre d’étape : son en-tête porte une progression (« étape 3 sur 7 »), pas un titre.',
  },
  {
    fichier: 'components/publish/publish-step-frame.tsx',
    raison: 'Cadre d’étape de publication : même objet, même raison que celui de la réservation.',
  },
  {
    fichier: 'components/shipment/shipment-kit.tsx',
    raison: 'Barre d’envoi : le chevron flotte sur l’en-tête illustré, variante `boxed` (D105).',
  },
  {
    fichier: 'components/identity-gate.tsx',
    raison: 'La porte REMPLACE l’écran : elle n’a pas de titre de page à poser (D104).',
  },
];

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const complet = join(dossier, entree);
    if (statSync(complet).isDirectory()) return fichiers(complet);
    return complet.endsWith('.tsx') ? [complet] : [];
  });
}

const TOUS = DOSSIERS.flatMap(fichiers).map((complet) => ({
  fichier: relative(RACINE, complet),
  source: lire(complet),
}));

describe('① le gabarit lit ses nombres, il ne les écrit pas', () => {
  const composant = lire(join(RACINE, 'components', 'ui', 'en-tete-de-page.tsx'));

  it('tient sa hauteur de la cible tactile des deux systèmes', () => {
    expect(HAUTEUR_DEN_TETE).toBe(CIBLE_TACTILE_MINIMALE);
  });

  it("n'écrit AUCUN nombre de géométrie — la leçon du `BackButton` sans `size` (D105)", () => {
    const styles = sansCommentaires(composant).slice(
      sansCommentaires(composant).indexOf('StyleSheet.create(')
    );
    expect(styles).not.toMatch(/(minHeight|gap|margin\w*|padding\w*):\s*\d/);
  });

  it("n'expose ni géométrie ni couleur dans sa signature", () => {
    const nu = sansCommentaires(composant);
    const signature = nu.slice(
      nu.indexOf('ProprietesDEnTeteDePage = {'),
      nu.indexOf('export function EnTeteDePage')
    );
    expect(signature.length).toBeGreaterThan(20);
    for (const interdit of ['taille', 'couleur', 'gouttiere', 'style', 'variant']) {
      expect(signature).not.toContain(`${interdit}?`);
    }
  });

  it('le nom du retour reste REQUIS — un chevron nu n’a pas de nom implicite', () => {
    const nu = sansCommentaires(composant);
    const signature = nu.slice(
      nu.indexOf('ProprietesDEnTeteDePage = {'),
      nu.indexOf('export function EnTeteDePage')
    );
    expect(signature).toMatch(/\n\s*retour: string;/);
  });

  it('les nombres du gabarit sont cohérents entre eux', () => {
    expect(ECART_RETOUR_TITRE).toBeGreaterThan(0);
    expect(SOUS_LEN_TETE).toBeGreaterThan(0);
    // La gouttière reste la plus grande : l'en-tête ne s'écarte pas du bord
    // plus que le contenu qu'il surmonte.
    expect(ECART_RETOUR_TITRE).toBeLessThanOrEqual(GOUTTIERE);
  });
});

describe('② plus aucune page ne pose son grand titre SOUS son retour', () => {
  const porteurs = TOUS.filter(({ source }) => source.includes('<EnTeteDePage'));

  it('le gabarit est employé — un balayage qui ne balaie rien est vert pour la pire raison', () => {
    expect(porteurs.length).toBeGreaterThanOrEqual(10);
  });

  it.each(porteurs.map(({ fichier }) => fichier))(
    '%s : n’a plus de `type="title"` orphelin en tête de page',
    (fichier) => {
      const { source } = porteurs.find((p) => p.fichier === fichier)!;
      const nu = sansCommentaires(source);
      const apres = nu.slice(nu.indexOf('<EnTeteDePage'));
      // Les 400 premiers caractères après l'en-tête : un grand titre y serait
      // le titre de page qu'on vient justement de remonter.
      expect(apres.slice(0, 400)).not.toContain('type="title"');
    }
  );
});

describe('③ tout `BackButton` posé à la main est NOMMÉ', () => {
  const manuels = TOUS.filter(({ source }) => source.includes('<BackButton'));

  it('le recensement a bien trouvé des poseurs', () => {
    expect(manuels.length).toBeGreaterThanOrEqual(10);
  });

  it.each(manuels.map(({ fichier }) => fichier))(
    '%s : figure dans les exceptions, avec sa raison',
    (fichier) => {
      const exception = EXCEPTIONS.find((e) => e.fichier === fichier);
      expect(exception).toBeDefined();
      expect(exception!.raison.length).toBeGreaterThan(20);
    }
  );

  it('aucune exception ne désigne un fichier disparu', () => {
    const connus = new Set(TOUS.map(({ fichier }) => fichier));
    for (const { fichier } of EXCEPTIONS) expect(connus.has(fichier)).toBe(true);
  });

  it('et aucune exception ne survit à son objet : chacune pose encore un bouton', () => {
    for (const { fichier } of EXCEPTIONS) {
      const cible = TOUS.find((t) => t.fichier === fichier)!;
      expect(cible.source).toContain('<BackButton');
    }
  });
});

describe('④ les barres collantes s’alignent sur le contenu qu’elles surmontent', () => {
  // Mesuré le 05/12 : les trois listes avaient leur barre à `Spacing.three`
  // (12 pt) et leur liste à `Spacing.four` (24) — le chevron partait 12 pt
  // plus à gauche que chaque carte. C'est le défaut de D110 au téléphone.
  const LISTES = ['app/trips/mine.tsx', 'app/deals/mine.tsx', 'app/shipments/mine.tsx'];

  it.each(LISTES)('%s : la barre et la liste partagent une gouttière', (fichier) => {
    const source = TOUS.find((t) => t.fichier === fichier)!.source;
    const entete = /\n {2}header: \{(?:[^{}]|\{[^{}]*\})*\},/.exec(source);
    expect(entete).not.toBeNull();
    expect(entete![0]).toContain('paddingHorizontal: GOUTTIERE');
    expect(entete![0]).toContain('gap: ECART_RETOUR_TITRE');
  });

  it.each(LISTES)('%s : ne redéclare plus `subtitle` à la main', (fichier) => {
    const source = TOUS.find((t) => t.fichier === fichier)!.source;
    // `subtitle` VAUT 20 dans l'échelle : l'écrire une seconde fois, c'est
    // deux domiciles pour un seul nombre.
    expect(sansCommentaires(source)).not.toContain('fontSize: 20');
  });
});
