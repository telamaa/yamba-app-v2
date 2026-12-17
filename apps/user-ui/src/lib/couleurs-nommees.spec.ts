/**
 * couleurs-nommees.spec.ts — une couleur de la palette porte son NOM (D184)
 * ==========================================================================
 * **CE QUE CETTE FICHE GARDE, et ce qu'elle ne garde pas encore.**
 *
 * Mesuré le 04/12 : `apps/user-ui/src` portait **894 couleurs en hexadécimal
 * dans 175 fichiers, 68 teintes, et aucun jeton** — la règle du dépôt (*aucune
 * couleur en dur*) violée près de neuf cents fois sur le front de référence.
 *
 * Le comptage a séparé deux maladies, et c'est sa vraie valeur :
 *
 *   ① **185 occurrences SONT la palette de Tailwind, écrites en hexadécimal.**
 *      `#0F766E` *est* `teal-700`. Elles n'ont aucun jeton à créer : elles ont
 *      déjà un nom, personne ne l'a écrit. **C'est la moitié que ce lot nettoie,
 *      et que cette fiche garde.**
 *   ② 709 occurrences sont la famille du mangue, absente de Tailwind. Elles
 *      demandent un vrai jeton — **lot 2**, et cette fiche ne les refuse donc
 *      PAS encore. *Un garde qui interdirait ce qui n'a pas de remède serait
 *      désactivé le jour même.*
 *
 * ── LA TABLE EST LUE, JAMAIS RECOPIÉE ───────────────────────────────────────
 * `tailwindcss/colors` est importé pour de vrai. Recopier les couples
 * hexadécimal → nom dans la fiche ferait une table de plus à maintenir, et elle
 * se périmerait à la prochaine montée de Tailwind sans que rien ne le dise.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import couleursDeTailwind from 'tailwindcss/colors';

import { JETONS_DU_MANGUE } from '@/lib/charte-de-couleurs';

const SITE = resolve(__dirname, '../..');
const SRC = join(SITE, 'src');

/**
 * **LES ALIAS DÉPRÉCIÉS SONT EXCLUS, et ce n'est pas un détail.**
 * `tailwindcss/colors` exporte encore ces cinq familles, qui renvoient les mêmes
 * hexadécimaux que `slate`, `gray`, `neutral`, `stone` et `sky` — et qui
 * **avertissent à l'import**. Une table construite naïvement aurait fait écrire
 * `text-blueGray-400` dans six fichiers : du code neuf portant un nom déprécié
 * le jour de sa naissance.
 *
 * *Quand une bibliothèque garde deux noms pour une valeur, le choix du nom est
 * une décision, pas une lecture.*
 */
const ALIAS_DEPRECIES = ['lightBlue', 'warmGray', 'trueGray', 'coolGray', 'blueGray'] as const;

/** hexadécimal (majuscules) → nom canonique, ex. `#0F766E` → `teal-700`. */
function tableDesNoms(): Map<string, string> {
  const table = new Map<string, string>();
  for (const [famille, valeur] of Object.entries(couleursDeTailwind)) {
    if ((ALIAS_DEPRECIES as readonly string[]).includes(famille)) continue;
    if (typeof valeur !== 'object' || valeur === null) continue;
    for (const [nuance, hex] of Object.entries(valeur as Record<string, unknown>)) {
      if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) continue;
      const cle = hex.toUpperCase();
      // La première famille gagne : l'ordre d'export de Tailwind est canonique.
      if (!table.has(cle)) table.set(cle, `${famille}-${nuance}`);
    }
  }
  return table;
}

/** Les six préfixes employés dans le site avec une teinte convertible. */
const PREFIXES = ['text', 'bg', 'decoration', 'fill', 'border', 'ring'] as const;
const MOTIF = new RegExp(`\\b(${PREFIXES.join('|')})-\\[(#[0-9a-fA-F]{6})\\]`, 'g');

function sourcesDuSite(): string[] {
  const out: string[] = [];
  const marche = (dossier: string): void => {
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, e.name);
      if (e.isDirectory()) marche(chemin);
      else if (/\.tsx?$/.test(e.name) && !/\.spec\.tsx?$/.test(e.name)) out.push(chemin);
    }
  };
  marche(SRC);
  return out;
}

const relatif = (chemin: string): string => chemin.slice(SITE.length + 1);

describe('① la table vient de Tailwind, et elle est saine', () => {
  it('elle couvre les familles réelles', () => {
    const table = tableDesNoms();
    // *Une fiche qui compte doit prouver qu'elle a compté* (A224 lot 5) : une
    // table vide rendrait tout le reste vert pour la pire des raisons.
    expect(table.size).toBeGreaterThan(200);
  });

  it('elle connaît les trois équivalences que ce lot a employées', () => {
    /**
     * Lues dans le paquet installé, pas de mémoire — c'est ce que CLAUDE.md
     * demande pour toute API tierce, et ici « l'API » est une table de valeurs.
     */
    const table = tableDesNoms();
    expect(table.get('#0F766E')).toBe('teal-700');
    expect(table.get('#B45309')).toBe('amber-700');
    expect(table.get('#2DD4BF')).toBe('teal-400');
  });

  it('elle ne propose JAMAIS un alias déprécié', () => {
    const noms = [...tableDesNoms().values()];
    for (const alias of ALIAS_DEPRECIES) {
      expect(noms.filter((n) => n.startsWith(`${alias}-`))).toHaveLength(0);
    }
    // Et le nom canonique, lui, est bien là.
    expect(tableDesNoms().get('#94A3B8')).toBe('slate-400');
  });
});

describe('② aucune couleur de la palette Tailwind n’est écrite en hexadécimal', () => {
  /** Toutes les violations du site, avec leur fichier et leur remplacement. */
  const violations = (): { fichier: string; ecrit: string; attendu: string }[] => {
    const table = tableDesNoms();
    const out: { fichier: string; ecrit: string; attendu: string }[] = [];
    for (const chemin of sourcesDuSite()) {
      const source = readFileSync(chemin, 'utf8');
      for (const m of source.matchAll(MOTIF)) {
        const nom = table.get(m[2].toUpperCase());
        if (nom) out.push({ fichier: relatif(chemin), ecrit: m[0], attendu: `${m[1]}-${nom}` });
      }
    }
    return out;
  };

  it('le balayage voit bien le site', () => {
    // Sans cela, « zéro violation » ne voudrait rien dire.
    expect(sourcesDuSite().length).toBeGreaterThan(200);
  });

  it('et il n’en trouve AUCUNE', () => {
    /**
     * **Le message d'échec porte le remplacement**, et c'est délibéré : une
     * fiche qui dit « il reste des couleurs en dur » fait rouvrir l'enquête à
     * chaque fois. Celle-ci dit quoi écrire à la place.
     */
    const trouvees = violations();
    const message = trouvees
      .slice(0, 12)
      .map((v) => `  ${v.fichier} : ${v.ecrit} → ${v.attendu}`)
      .join('\n');
    expect(trouvees.length === 0 ? '' : `\n${message}`).toBe('');
  });
});

describe('③ la famille du mangue a un domicile, et deux exceptions NOMMÉES', () => {
  /**
   * **D185 — CE BLOC A REMPLACÉ UNE BORNE QUI A ROUGI, ET C'ÉTAIT LE BUT.**
   * Le lot 1 écrivait `expect(restantes).toBeGreaterThan(300)` : une borne qui
   * exigeait que la dette existe encore, pour que son remboursement **force à la
   * relire**. Elle a rougi au premier passage du lot 2, exactement comme prévu.
   * *Une borne qui ne bouge jamais est une borne que personne ne relit.*
   */
  const FAMILLE = [
    '#FF9900', '#F08700', '#E07A00', '#FFB84D',
    '#FFAE33', '#FFF6E8', '#FAEEDA', '#1F1408', '#CC7A00',
  ] as const;

  /**
   * **DEUX EXCEPTIONS, ET CHACUNE A UNE RAISON STRUCTURELLE.**
   *
   * `global-error.tsx` remplace la mise en page RACINE quand celle-ci échoue et
   * **n'importe aucune feuille de styles** — ses dix éléments sont stylés en
   * ligne de bout en bout. *Un écran qui s'affiche quand tout le reste a échoué
   * ne peut pas dépendre de ce qui a échoué.*
   *
   * `TripResultCard.tsx` porte un `bg-[repeating-conic-gradient(#FF9900_0deg_…)]` :
   * une valeur arbitraire COMPOSÉE, dans laquelle un jeton ne peut pas entrer —
   * et un nom de classe construit dynamiquement serait invisible au scanner de
   * Tailwind, donc la classe ne serait jamais produite.
   */
  const EXCEPTIONS: Record<string, string> = {
    'src/app/global-error.tsx':
      "remplace la mise en page RACINE et n'importe aucune feuille de styles — les classes n'existent pas quand il s'affiche",
    'src/components/search/TripResultCard.tsx':
      'valeur arbitraire composée (`repeating-conic-gradient`) : un jeton ne peut pas y entrer, et une classe construite dynamiquement serait invisible au scanner',
  };

  /**
   * **LE DOMICILE EST EXCLU DU BALAYAGE, et il faut le dire.** `charte-de-couleurs.ts`
   * PORTE les neuf valeurs : c'est sa raison d'être. L'y chercher serait demander
   * à la source de ne pas contenir ce qu'elle définit — et ma première version de
   * cette fiche l'a fait, puis a rougi en l'accusant.
   */
  const DOMICILE = 'src/lib/charte-de-couleurs.ts';

  /** Les occurrences de la famille, hors commentaires (ils la CITENT). */
  const occurrences = (): { fichier: string; teinte: string }[] => {
    const out: { fichier: string; teinte: string }[] = [];
    const motif = new RegExp(FAMILLE.join('|'), 'gi');
    for (const chemin of sourcesDuSite()) {
      if (relatif(chemin) === DOMICILE) continue;
      const nu = readFileSync(chemin, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/^[ \t]*\/\/.*$/gm, ' ');
      for (const m of nu.matchAll(motif)) out.push({ fichier: relatif(chemin), teinte: m[0].toUpperCase() });
    }
    return out;
  };

  it('le domicile existe, et il porte les DIX rôles', () => {
    /**
     * **D213 — UN DIXIÈME RÔLE, et la fiche a refusé le silence.** `fondClair`
     * n'avait pas d'encre associée : quatre teintes se partageaient le rôle
     * (`#B45309` ×7, `#9A3412` ×5, `#854F0B` ×5, `#C2410C` ×1), dont trois sur
     * le téléphone. *La majorité l'emporte, le contraste tranche* — 4,69 : 1
     * sur `fondClair`, CALCULÉ par `lib/couleurs.ts` du mobile.
     *
     * Cette liste est écrite en entier À DESSEIN : un `length` aurait accepté
     * n'importe quel dixième nom. *Une fiche qui compte n'empêche pas de
     * renommer en silence ; une fiche qui NOMME, si.*
     */
    expect(Object.keys(JETONS_DU_MANGUE).sort()).toEqual(
      ['DEFAULT', 'active', 'deep', 'focus-dark', 'hover', 'ink', 'on-dark', 'on-tint', 'tint', 'tint-strong'].sort()
    );
    // Chaque rôle porte une valeur, et aucune n'est partagée par deux rôles…
    const valeurs = Object.values(JETONS_DU_MANGUE);
    expect(new Set(valeurs).size).toBe(valeurs.length);
  });

  it('`tailwind.config.ts` IMPORTE le domicile, il ne le recopie pas', () => {
    /**
     * *Une source de vérité qu'on n'importe pas est un commentaire* (D110) — et
     * ici elle avait été réécrite **vingt-sept fois** (25 `const MANGO`, 2
     * `mangoTint`) avant ce lot.
     */
    const config = readFileSync(join(SITE, 'tailwind.config.ts'), 'utf8');
    expect(config).toContain('from "./src/lib/charte-de-couleurs"');
    // **R39.5 / D309 — on vise l'USAGE, pas l'orthographe.** La configuration
    // porte désormais DEUX jetons du même domicile (`etoile` a reçu sa classe,
    // parce qu'une couleur en ligne ne peut pas porter de variante sombre) : ce
    // qui se garde est qu'elle les IMPORTE, pas la forme de la ligne.
    expect(config).toMatch(/colors:\s*\{[^}]*mango:\s*JETONS_DU_MANGUE/);
    expect(config).not.toMatch(/colors:\s*\{[^}]*#[0-9A-Fa-f]{6}/);
    // Et il ne porte AUCUN hexadécimal de la famille.
    for (const teinte of FAMILLE) expect(config.toUpperCase()).not.toContain(teinte);
  });

  it('aucune teinte de la famille n’est écrite en dur, hors les deux exceptions', () => {
    const fautifs = occurrences().filter((o) => !(o.fichier in EXCEPTIONS));
    const message = fautifs.slice(0, 12).map((o) => `  ${o.fichier} : ${o.teinte}`).join('\n');
    expect(fautifs.length === 0 ? '' : `\n${message}`).toBe('');
  });

  it('et les deux exceptions sont TOUJOURS justifiées — pas une de plus, pas une de trop', () => {
    /**
     * Les deux sens comptent. Une exception qui n'a plus d'objet **doit** rougir,
     * sinon elle survit à sa raison et devient un mensonge (la leçon d'A224
     * lot 5 : *une exception nommant un fichier disparu passe au rouge*).
     */
    const parFichier = new Set(occurrences().map((o) => o.fichier));
    for (const fichier of Object.keys(EXCEPTIONS)) {
      expect(parFichier.has(fichier)).toBe(true);
    }
    expect([...parFichier].filter((f) => !(f in EXCEPTIONS))).toEqual([]);
    // Et chaque raison est ÉCRITE : une exception sans motif est une omission déguisée.
    for (const raison of Object.values(EXCEPTIONS)) expect(raison.length).toBeGreaterThan(40);
  });

  it('la DÉRIVE du mangue est recensée, et renvoyée au lot 3', () => {
    /**
     * **La trouvaille du lot, et elle ne vient pas d'un comptage hexadécimal.**
     * Un balayage en espace de TEINTE (angle + saturation) montre que, faute de
     * jeton, le mangue a dérivé en au moins **cinq variantes sombres**
     * (`#F08700`, `#E07A00`, `#CC7A00`, `#E68A00`, `#D97F00`) et **deux claires**
     * (`#FFB84D`, `#FFB347`). Trois sont désormais des rôles ; les autres
     * attendent un arbitrage de l'utilisateur et partent au lot 3.
     *
     * Cette fiche les NOMME plutôt que de les taire — *une dette nommée avec son
     * chiffre est un lot ; une dette nommée sans chiffre est un regret* — et elle
     * rougira le jour où l'une d'elles disparaît, ce qui obligera à la relire.
     */
    const DERIVE = ['#E68A00', '#D97F00', '#FFB347', '#EF9F27', '#FAC775', '#FFE8BF'] as const;
    const trouvees = new Set<string>();
    for (const chemin of sourcesDuSite()) {
      const nu = readFileSync(chemin, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
      for (const teinte of DERIVE) if (nu.toUpperCase().includes(teinte)) trouvees.add(teinte);
    }
    expect([...trouvees].sort()).toEqual([...DERIVE].sort());
  });
});

describe('④ le RECENSEMENT : chaque teinte restante est nommée avec sa raison (D186)', () => {
  /**
   * **CE QUE CE RECENSEMENT EST, ET CE QU'IL N'EST PAS.**
   *
   * Ce n'est pas un seuil de couverture. *Un seuil dit « combien de code est
   * couvert » ; un recensement dit « laquelle personne ne surveille »* — et
   * c'est la seconde question qui a coûté trois lots. Un seuil reste silencieux
   * sur la teinte qu'on vient d'ajouter ; une liste de teintes non expliquées,
   * non.
   *
   * Forme reprise d'A224 lot 5 (`recensement.spec.ts`), avec ses deux garanties :
   * **la raison est obligatoire** — une entrée sans motif est une omission
   * déguisée — et **une entrée qui n'a plus d'objet rougit**, sinon elle survit à
   * sa raison et devient un mensonge.
   *
   * Sept populations, sept remèdes. Les mélanger aurait produit un lot
   * incohérent : on ne traite pas une couleur de Stripe comme une dérive du
   * mangue.
   */
  const RECENSEMENT: Record<string, string> = {
    /* ── ① Identités TIERCES : ce ne sont pas nos couleurs, et nous n'avons pas
       le droit de les changer. Les promouvoir dans la charte serait prétendre
       les gouverner. ───────────────────────────────────────────────────────── */
    '#635BFF': 'Stripe — couleur de marque du prestataire de paiement, imposée par sa charte',
    '#5147E5': 'Stripe — sa teinte de survol, imposée par la même charte',
    '#1877F2': 'Facebook — couleur de marque du bouton de connexion tierce',
    '#FFC107': 'Google — jaune du logo « G », une des quatre couleurs officielles du glyphe',
    '#FF3D00': 'Google — rouge du logo « G », une des quatre couleurs officielles du glyphe',
    '#4CAF50': 'Google — vert du logo « G », une des quatre couleurs officielles du glyphe',
    '#1976D2': 'Google — bleu du logo « G », une des quatre couleurs officielles du glyphe',

    /* ── ② Écrans qui s'affichent SANS feuille de styles ──────────────────── */
    '#0B1220': "page d'erreur racine : elle remplace la mise en page et n'importe aucune feuille de styles",
    '#E2E8F0': "page d'erreur racine : même raison — aucune classe n'existe quand elle s'affiche",

    /* ── ③ Valeurs lues AVANT qu'une feuille existe ───────────────────────── */
    '#020617': "slate-950 : couleur de thème de la PWA (`manifest.ts`) lue par le système d'exploitation, ET le fond exigé en hexadécimal par l'apparence d'un composant Stripe Connect",

    /* ── ④ Palette Tailwind employée HORS utilitaire (styles en ligne, objets
       de constantes). Recensée et NON convertie : les convertir demande de
       changer des composants, et un lot de recensement qui modifie des
       composants n'est plus un recensement. Dette nommée avec son chiffre. ── */
    '#0F766E': 'teal-700 dans un style en ligne ou une constante — conversion = modifier des composants (lot à part)',
    '#2DD4BF': 'teal-400 hors utilitaire — même dette que teal-700',
    '#5EEAD4': 'teal-300 dans un style en ligne — conversion = modifier des composants, lot à part',
    '#0F6E56': "vert proche de teal-800, employé comme repère d'étape franchie",
    '#64748B': 'slate-500 dans un style en ligne — même dette que teal-700',
    '#94A3B8': 'slate-400 dans un style en ligne — même dette',
    '#475569': 'slate-600 dans un style en ligne — même dette',
    '#334155': 'slate-700 dans un style en ligne — même dette',
    /* R62 lot 2 — ET CES DEUX-LÀ SONT D'UNE AUTRE ESPÈCE QUE LA DETTE CI-DESSUS.
       L'apparence d'un composant Connect intégré (`appearance.variables`) n'accepte QUE des
       chaînes hexadécimales : aucune classe Tailwind ne peut y entrer, donc il n'y a RIEN à
       convertir un jour. Et la valeur doit être EXACTEMENT celle du fond de la page, sinon le
       cadre de Stripe se voit comme un rectangle rapporté au milieu de l'écran.
       *Une teinte imposée par une interface tierce n'est pas une dette, c'est une frontière.* */
    '#F8FAFC': "slate-50 — couleur de TEXTE exigée en hexadécimal par l'apparence d'un composant Stripe Connect (aucune classe n'y entre)",
    '#0F172A': "slate-900 — même raison : le texte du composant Connect en apparence claire, accordé au `text-slate-900` du <body>",
    '#10B981': "emerald-500 hors utilitaire — couleur d'un état accompli",
    '#34D399': 'emerald-400 dans un objet de constantes — conversion = modifier des composants, lot à part',
    '#B45309': "amber-700 hors utilitaire — fond d'avatar d'exemple dans l'aperçu des messages",
    '#F59E0B': "amber-500 hors utilitaire — couleur d'alerte douce",
    '#FBBF24': 'amber-400 dans un objet de constantes — conversion = modifier des composants, lot à part',
    '#EF4444': "red-500 hors utilitaire — couleur de refus ou d'annulation",
    // R39.3 / D308 — le FOND de la pastille « 99+ », qui porte du blanc : `red-500`
    // rendait 3,76:1, sous le seuil d'un texte ; `red-600` rend 4,83:1.
    '#DC2626': "red-600 hors utilitaire — fond d'une pastille qui porte du blanc, choisi pour 4,83:1",
    '#F87171': 'red-400 dans un objet de constantes — conversion = modifier des composants, lot à part',
    '#BE185D': "pink-700 hors utilitaire — fond d'avatar d'exemple dans l'aperçu des messages",

    /* ── ⑤ Dérive résiduelle du mangue. Consolider sept teintes de plus serait
       sept décisions de design prises sans l'utilisateur : une a déjà été prise
       au lot 2 et signalée. Recensée avec son chiffre. ───────────────────── */
    '#FF9900': "le mangue, dans la page d'erreur racine qui n'a pas de feuille de styles",
    '#FFAE33': "le mangue de focus, dans la page d'erreur racine — même raison",
    '#FFB347': "variante claire du mangue, un ton au-dessus de `mango-on-dark` — à arbitrer",
    '#FAC775': "bordure du bloc d'information chaud, accordée à `mango-tint-strong`",
    '#E68A00': 'variante sombre du mangue, proche de `mango-active` — à arbitrer',
    '#D97F00': 'variante sombre du mangue, proche de `mango-active` — à arbitrer',
    '#FFE8BF': 'fond mangue très clair, un ton au-dessus de `mango-tint` — à arbitrer',
    '#663D00': 'brun mangue très sombre, texte sur fond chaud en apparence claire',
    '#633806': 'brun mangue très sombre, variante du précédent — à arbitrer',
    '#2A1E05': 'brun mangue quasi noir, fond de case de calendrier en apparence sombre',

    /* ── ⑥ Familles maison non identifiées, avec leur rôle LU dans les usages,
       pour qu'un futur lot ait de quoi décider. ──────────────────────────── */
    '#185FA5': "bleu d'un lien d'action secondaire (téléphone, itinéraire)",
    '#0C447C': 'le même bleu au survol — la paire forme un rôle',
    '#534AB7': "fond d'avatar d'exemple dans l'aperçu des messages (le DÉGRADÉ de l'avatar, lui, est dans la charte)",
    '#7F77DD': "seconde teinte du dégradé d'avatar, sans existence propre — voir `DEGRADE_DE_L_AVATAR`",
    '#5DCAA5': "vert d'accompagnement d'une illustration et d'un bloc de notation",
    '#1D9E75': 'vert franc du bloc de notation, accordé au vert clair qui le précède — paire maison',
    '#ECFAF7': "vert très clair : fond d'une section d'accueil",
    '#A32D2D': "rouge sombre d'un cadre de photo signalée",
    '#E24B4A': 'rouge plus clair du même cadre — la paire forme un rôle',
    '#FCEBEB': "rouge très clair : fond d'un bloc d'avertissement",
    '#791F1F': "rouge très sombre : le texte du bloc d'avertissement dont le fond est rouge très clair",
    '#1A1A1A': "noir d'un menu et d'un champ en apparence sombre",
    '#A8A8A2': 'gris chaud : bordure neutre de bloc, accordée au gris chaud plus sombre qui la double',
    '#B4B2A9': "gris chaud plus sombre : le compagnon de la bordure neutre, employé sur l'autre apparence",

    /* ── ⑦ Teintes uniques ───────────────────────────────────────────────── */
    '#FFFFFF': "le blanc du symbole de marque, variante « white » du logo — ce n'est pas une couleur de charte",
  };

  /** Toutes les teintes restantes, hors commentaires, hors fiches, hors domicile. */
  const restantes = (): Map<string, Set<string>> => {
    const par = new Map<string, Set<string>>();
    for (const chemin of sourcesDuSite()) {
      if (relatif(chemin) === 'src/lib/charte-de-couleurs.ts') continue;
      const nu = readFileSync(chemin, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/^[ \t]*\/\/.*$/gm, ' ');
      for (const m of nu.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
        const teinte = m[0].toUpperCase();
        if (!par.has(teinte)) par.set(teinte, new Set());
        par.get(teinte)!.add(relatif(chemin));
      }
    }
    return par;
  };

  it('le balayage voit bien le site', () => {
    expect(sourcesDuSite().length).toBeGreaterThan(200);
    // Et il trouve encore des teintes : un recensement qui recense zéro chose
    // serait vert pour la pire des raisons.
    expect(restantes().size).toBeGreaterThan(20);
  });

  it('AUCUNE teinte n’échappe au recensement', () => {
    /**
     * **C'est le garde total.** Jusqu'ici la fiche refusait la palette Tailwind
     * (D184) puis la famille du mangue (D185). Elle refuse désormais tout
     * hexadécimal qui n'est ni dans la charte, ni nommé ici avec sa raison.
     *
     * Le message d'échec porte le fichier, pour qu'on sache quoi décider.
     */
    const inconnues = [...restantes().entries()]
      .filter(([teinte]) => !(teinte in RECENSEMENT))
      .map(([teinte, fichiers]) => `  ${teinte} — ${[...fichiers].sort().slice(0, 2).join(', ')}`);
    expect(inconnues.length === 0 ? '' : `\n${inconnues.join('\n')}`).toBe('');
  });

  it('chaque raison est ÉCRITE, et assez longue pour être une raison', () => {
    // *Une exception sans raison est une omission déguisée* (A224 lot 5).
    for (const [teinte, raison] of Object.entries(RECENSEMENT)) {
      expect(raison.length).toBeGreaterThan(40);
      expect(teinte).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('et une entrée qui n’a plus d’OBJET rougit', () => {
    /**
     * Sans ce sens-là, une entrée survit à sa raison : la teinte a disparu du
     * code, la ligne reste, et le prochain lecteur croit que le cas est encore
     * épineux. *Une exception qui outlive son objet devient un mensonge
     * silencieux.*
     */
    const presentes = restantes();
    const perimees = Object.keys(RECENSEMENT).filter((t) => !presentes.has(t));
    expect(perimees).toEqual([]);
  });
});

describe('④ les six préfixes du balayage sont ceux que le site emploie vraiment', () => {
  it('aucun autre préfixe de couleur n’échappe au motif', () => {
    /**
     * **Le risque d'un balayage est le trou qu'il laisse**, pas le faux positif
     * (D110 : *un faux positif coûte autant qu'un trou, parce qu'on finit par
     * le désactiver* — mais un trou, lui, rassure). Cette fiche énumère TOUS
     * les préfixes employés avec un hexadécimal dans le site, et vérifie que
     * ceux qui portent une teinte de la palette sont bien dans la liste.
     */
    const table = tableDesNoms();
    const hors = new Set<string>();
    for (const chemin of sourcesDuSite()) {
      const source = readFileSync(chemin, 'utf8');
      for (const m of source.matchAll(/\b([a-z][a-z-]*)-\[(#[0-9a-fA-F]{6})\]/g)) {
        if (!table.has(m[2].toUpperCase())) continue; // mangue & co : lot 2
        if (!(PREFIXES as readonly string[]).includes(m[1])) hors.add(`${m[1]} (${m[2]})`);
      }
    }
    expect([...hors].sort()).toEqual([]);
  });
});
