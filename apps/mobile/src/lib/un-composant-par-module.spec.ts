/**
 * un-composant-par-module.spec.ts — un composant ne se déclare pas dans un autre (D148 1B)
 * =========================================================================================
 * **LE DÉFAUT, SIGNALÉ SUR APPAREIL RÉEL** : « dans Publier, je dois retoucher le
 * champ après chaque caractère tapé ».
 *
 * `PublishPlacesScreen` déclarait `Groupe` et `Carte` **dans son corps**. À
 * chaque rendu, ce sont de NOUVELLES identités de fonction ; React comparant
 * les types d'élément par identité, il conclut « autre composant » et
 * **démonte le sous-arbre** — le `TextInput` est détruit puis recréé, et le
 * focus part. Comme `usePublishDraft()` fait re-rendre l'écran à chaque frappe,
 * le remontage avait lieu à **chaque caractère**.
 *
 * > *Les deux faits sont nécessaires, aucun ne suffit seul.* C'est pourquoi le
 * > défaut ne touchait pas tous les écrans à store — et pourquoi il ne se
 * > trouve pas en lisant un seul des deux fichiers.
 *
 * ── CE QUE CETTE FICHE REFUSE, ET CE QU'ELLE TOLÈRE ─────────────────────────
 * Elle refuse un composant imbriqué **qui contient un champ de saisie**, parce
 * que c'est lui qui rend le défaut VISIBLE. Elle tolère les autres (squelettes,
 * grilles, cartes de liste) : ils se remontent aussi — coût d'animation et de
 * performance — mais sans perdre de focus, et **un balayage qui rougit sur un
 * squelette finit éteint** (D110 : *un faux positif coûte autant qu'un trou*).
 *
 * Mesure du jour de l'écriture : **21 composants imbriqués dans 15 fichiers**,
 * dont **4 portaient un champ**, tous dans Publier. Les quatre sont sortis ; les
 * autres sont RECENSÉS ci-dessous, avec leur raison — jamais corrigés en bloc.
 *
 * ── POURQUOI UNE FICHE PLUTÔT QU'UN LINTER ──────────────────────────────────
 * Ce dépôt n'a **aucun** linter (`linter: none` dans les générateurs Nx). La
 * règle `react/no-unstable-nested-components` existe, mais l'outiller pour une
 * règle serait un chantier. La fiche fait le travail là où il se joue.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const SRC = resolve(__dirname, '..');

/** Tous les `.tsx` de l'app et de ses composants, fiches exclues. */
function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return chemin.endsWith('.tsx') && !chemin.endsWith('.spec.tsx') ? [chemin] : [];
  });
}

const SOURCES = [...fichiers(join(SRC, 'app')), ...fichiers(join(SRC, 'components'))];

/** Le source sans ses commentaires — sinon on lit une explication pour du code. */
function sansCommentaires(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

type Imbrique = { fichier: string; nom: string; ligne: number; champ: boolean };

/**
 * Un composant imbriqué : une déclaration INDENTÉE dont le nom commence par une
 * majuscule et dont le corps rend du JSX.
 *
 * L'indentation est le signal : au niveau du module, une déclaration commence
 * en colonne zéro. *Un détecteur qui vise la forme plutôt que le sens est
 * fragile, mais ici la forme EST le sens* — c'est l'imbrication lexicale qui
 * crée l'identité instable.
 */
function imbriques(chemin: string): Imbrique[] {
  const lignes = sansCommentaires(readFileSync(chemin, 'utf8')).split('\n');
  const trouves: Imbrique[] = [];
  let dansUnComposant = false;

  lignes.forEach((ligne, i) => {
    if (/^(export\s+)?(default\s+)?function\s+[A-Z]/.test(ligne)) dansUnComposant = true;
    else if (/^(const|function|type|interface|export)\s/.test(ligne)) {
      dansUnComposant = /^(export\s+)?(default\s+)?function\s+[A-Z]/.test(ligne);
    }
    const m = /^[ \t]+(?:function\s+([A-Z]\w*)\s*\(|const\s+([A-Z]\w*)\s*=\s*(?:\(|function))/.exec(ligne);
    if (!dansUnComposant || !m) return;
    const nom = m[1] ?? m[2];
    const corps = lignes.slice(i, i + 160).join('\n');
    if (!/return\s*\(?\s*</.test(corps) && !/=>\s*\(?\s*</.test(ligne)) return;
    trouves.push({
      fichier: relative(SRC, chemin),
      nom,
      ligne: i + 1,
      champ: /TextInput|CodeInput/.test(corps),
    });
  });
  return trouves;
}

const TOUS = SOURCES.flatMap(imbriques);

/**
 * Les imbriqués TOLÉRÉS, avec leur raison. Une exception sans raison est une
 * omission déguisée (A224 lot 5) — la fiche vérifie donc que chaque raison
 * dépasse vingt caractères.
 */
const TOLERES: Record<string, string> = {
  'app/trips/mine.tsx:Carte':
    'carte de liste sans champ : aucun focus en jeu. Elle FERME sur l’état du cycle de vie de l’écran (`agir`, `occupe`), contrairement à sa jumelle des envois qui ne fermait sur rien et qui est sortie avec D150 — *c’est la fermeture qui la retient prisonnière* (D148 1B)',
  'app/trips/mine.tsx:Bouton':
    'bouton de liste sans champ — même raison que la carte au-dessus, et même lot à venir',
  'app/booking/places.tsx:PlaceGroup':
    'structure identique à celle de Publier, mais SANS champ de saisie : aucun focus en jeu',
  'app/booking/places.tsx:PlaceRow':
    'même fichier, même raison — la réservation choisit un lieu, elle n’en décrit aucun',
  'app/booking/recipient.tsx:FieldError':
    'affiche un message d’erreur, ne porte aucun champ : son remontage ne coûte rien',
  'app/booking/content.tsx:FieldError':
    'jumeau du précédent, et il doit le rester : deux messages d’erreur ne divergent pas',
  'app/publish-trip/review.tsx:Bloc':
    'bloc de récapitulatif en lecture seule — un écran de relecture n’a pas de saisie',
  'app/publish-trip/review.tsx:Option':
    'ligne d’option du récapitulatif, lecture seule elle aussi',
  'app/(tabs)/activity.tsx:Attente':
    'ligne de « ce qui t’attend » : un libellé et un chevron, aucune saisie nulle part',
  'app/(tabs)/publish.tsx:Point':
    'puce d’argumentaire sur l’écran d’invitation à publier — du texte, rien d’autre',
  'app/booking/protection.tsx:TierRow':
    'ligne de palier de protection, choisie au toucher : un choix n’est pas une saisie',
  'app/deals/mine.tsx:Carte':
    'troisième jumelle des cartes de liste (trips, shipments, deals) : elles sortiront ensemble',
  'app/publish-trip/index.tsx:Ligne':
    'ligne de choix du mode de transport — des pastilles, pas un champ',
  'components/publish/number-stepper.tsx:Bouton':
    'les deux boutons − et + du pas : ils ENTOURENT une valeur, ils ne la saisissent pas',
};

describe('le balayage trouve bien de quoi balayer', () => {
  it('il y a des fichiers à lire — un balayage qui ne balaie rien est vert pour la pire raison', () => {
    expect(SOURCES.length).toBeGreaterThanOrEqual(50);
  });

  it('… et il sait reconnaître un composant imbriqué (sinon il ne prouve rien)', () => {
    // S'il n'en trouve AUCUN, c'est le détecteur qui est cassé, pas le code qui
    // est parfait : la liste des tolérés ci-dessus existe précisément parce
    // qu'il y en a.
    expect(TOUS.length).toBeGreaterThanOrEqual(5);
  });
});

describe('AUCUN composant imbriqué ne porte un champ de saisie (D148 1B)', () => {
  it('la non-régression nominale des quatre sites du 01/12/2026', () => {
    const fautifs = TOUS.filter((c) => c.champ).map((c) => `${c.fichier}:${c.nom}`);
    // Le message nomme les coupables : un rouge qui dit QUOI vaut dix minutes.
    expect(fautifs).toEqual([]);
  });

  it('`Groupe`, `Carte`, `LigneDate` et `LigneHeure` ne sont plus imbriqués', () => {
    const noms = TOUS.map((c) => `${c.fichier}:${c.nom}`);
    for (const parti of [
      'app/publish-trip/places.tsx:Groupe',
      'app/publish-trip/places.tsx:Carte',
      'app/publish-trip/when.tsx:LigneDate',
      'app/publish-trip/when.tsx:LigneHeure',
    ]) {
      expect(noms).not.toContain(parti);
    }
  });
});

describe('les imbriqués tolérés sont NOMMÉS, et leur liste ne pourrit pas', () => {
  it('tout imbriqué restant figure dans la liste des tolérés', () => {
    const inconnus = TOUS.map((c) => `${c.fichier}:${c.nom}`).filter((cle) => !(cle in TOLERES));
    expect(inconnus).toEqual([]);
  });

  it('une exception qui ne désigne plus rien est RETIRÉE — sinon elle survit à son objet', () => {
    // Le défaut qu'A224 lot 5 a trouvé dans son propre détecteur : une exception
    // nommant un fichier disparu rassure sans rien garder.
    const presents = new Set(TOUS.map((c) => `${c.fichier}:${c.nom}`));
    const perimees = Object.keys(TOLERES).filter((cle) => !presents.has(cle));
    expect(perimees).toEqual([]);
  });

  it.each(Object.entries(TOLERES))('« %s » porte une raison écrite', (_cle, raison) => {
    expect((raison as string).trim().length).toBeGreaterThan(20);
  });
});
