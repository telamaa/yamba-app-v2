/**
 * preference-de-langue.spec.ts — l'ordre des sources, et l'asymétrie assumée (D44 · D147)
 * ========================================================================================
 * Cette fiche existe surtout pour UNE raison : *l'ordre de la langue est
 * l'inverse de celui du thème, et quelqu'un voudra « harmoniser » un jour.*
 * Elle épingle les deux sens côte à côte, avec leur motif, pour que
 * l'harmonisation se heurte à un rouge et non à un silence.
 *
 * Le second piège qu'elle tient est plus discret : `resolveLocale` **replie
 * toujours** sur le français. S'en servir seule pour parcourir les sources
 * ferait que la PREMIÈRE source non nulle gagne, même illisible — un compte
 * portant `"de"` renverrait « fr » sans jamais consulter l'appareil. *Une
 * fonction tolérante ne sait pas dire « je ne sais pas », donc elle ne peut pas
 * servir d'arbitre.*
 */
import { choisirLaPreference } from './preference-de-theme';
import {
  CLE_DE_LA_LANGUE,
  DEFAULT_LOCALE,
  LANGUES_AFFICHEES,
  SUPPORTED_LOCALES,
  choisirLaLangue,
  faudraitPousserLaLangue,
} from './preference-de-langue';

describe('l’ordre des sources (D44) — le compte d’abord', () => {
  it('le compte l’emporte sur l’appareil : c’est toute la décision D44', () => {
    expect(choisirLaLangue({ compte: 'en', appareil: 'fr-FR' })).toBe('en');
  });

  it('… et sur le choix mémorisé localement, si les deux divergent', () => {
    // Le cas réel : la langue a été changée depuis le SITE pendant que le
    // téléphone dormait. C'est le compte qui a raison.
    expect(choisirLaLangue({ compte: 'en', local: 'fr', appareil: 'fr-FR' })).toBe('en');
  });

  it('sans compte, le choix local sert — c’est la langue d’un visiteur', () => {
    expect(choisirLaLangue({ compte: null, local: 'en', appareil: 'fr-FR' })).toBe('en');
  });

  it('sans rien de choisi, l’appareil décide', () => {
    expect(choisirLaLangue({ appareil: 'en-US' })).toBe('en');
    expect(choisirLaLangue({ appareil: 'fr-FR' })).toBe('fr');
  });

  it('sans aucune source, le défaut du produit', () => {
    expect(choisirLaLangue({})).toBe(DEFAULT_LOCALE);
    expect(choisirLaLangue({ compte: null, local: null, appareil: null })).toBe('fr');
  });

  it.each([
    ['en-US,en;q=0.9,fr;q=0.8', 'en'],
    ['FR', 'fr'],
    ['en_GB', 'en'],
    ['  en  ', 'en'],
  ])('une étiquette réelle (%p) est normalisée en %s', (brut, attendu) => {
    expect(choisirLaLangue({ appareil: brut })).toBe(attendu);
  });
});

describe('une source ILLISIBLE ne coupe pas court aux suivantes', () => {
  /**
   * Le piège : `resolveLocale("de")` rend `"fr"`. Si l'arbitre s'appuyait sur
   * elle seule, un compte en allemand aurait servi du français et l'appareil
   * n'aurait JAMAIS été consulté — un repli qui se fait passer pour un choix.
   */
  it('un compte dans une langue non servie laisse parler l’appareil', () => {
    expect(choisirLaLangue({ compte: 'de', appareil: 'en-US' })).toBe('en');
  });

  it('un local illisible laisse parler l’appareil', () => {
    expect(choisirLaLangue({ local: 'zz', appareil: 'en-US' })).toBe('en');
  });

  it.each([[''], ['  '], ['xx-YY'], ['123']])(
    'une valeur sale (%p) est ignorée, pas repliée en silence',
    (sale) => {
      expect(choisirLaLangue({ compte: sale, appareil: 'en-US' })).toBe('en');
    }
  );

  it('toutes les sources illisibles → le défaut, et seulement là', () => {
    expect(choisirLaLangue({ compte: 'de', local: 'it', appareil: 'es-ES' })).toBe('fr');
  });
});

describe('L’ASYMÉTRIE AVEC LE THÈME EST DÉLIBÉRÉE (D147 1A)', () => {
  /**
   * Les deux fonctions reçoivent le MÊME conflit — le compte dit une chose,
   * l'appareil une autre — et répondent l'inverse l'une de l'autre. Si un jour
   * quelqu'un « harmonise », c'est ici qu'il lira que la divergence était le but.
   */
  it('même conflit, réponses opposées : la langue suit le compte, le thème suit l’appareil', () => {
    // Langue : le compte gagne — elle décide aussi les e-mails et les notifications.
    expect(choisirLaLangue({ compte: 'en', local: 'fr' })).toBe('en');
    // Thème : l'appareil gagne — il décide ce que cet écran-ci montre.
    expect(choisirLaPreference({ compte: 'dark', local: 'light' })).toBe('light');
  });

  it('et leurs clés de stockage sont distinctes, sous le même préfixe produit', () => {
    expect(CLE_DE_LA_LANGUE).toMatch(/^yamba\./);
    expect(CLE_DE_LA_LANGUE).not.toBe('yamba.themePreference');
  });
});

describe('on ne pousse au serveur que ce qu’il ne porte pas déjà', () => {
  it.each([
    ['en', 'en', false],
    ['en', 'fr', true],
    ['fr', null, true],
    ['fr', undefined, true],
  ])('faudraitPousserLaLangue(%p, %p) → %p', (choix, compte, attendu) => {
    expect(faudraitPousserLaLangue(choix as 'fr' | 'en', compte as string | null)).toBe(attendu);
  });
});

describe('les langues affichées', () => {
  it('couvrent la liste servie, sans doublon ni intrus', () => {
    expect(LANGUES_AFFICHEES.map((l) => l.code).sort()).toEqual([...SUPPORTED_LOCALES].sort());
    expect(new Set(LANGUES_AFFICHEES.map((l) => l.code)).size).toBe(LANGUES_AFFICHEES.length);
  });

  /**
   * *Une langue se nomme dans sa propre langue.* Un membre qui ne lit pas le
   * français doit reconnaître « Français » pour en sortir — si le libellé était
   * traduit, « English » deviendrait « Anglais » sur un téléphone français et
   * serait invisible pour qui le cherche. C'est la raison pour laquelle ces
   * noms ne vivent PAS dans les dictionnaires.
   */
  it('se nomment dans leur propre langue, jamais traduites', () => {
    expect(LANGUES_AFFICHEES.find((l) => l.code === 'fr')?.nom).toBe('Français');
    expect(LANGUES_AFFICHEES.find((l) => l.code === 'en')?.nom).toBe('English');
  });

  it('aucun nom n’est vide — un choix sans libellé est un choix invisible', () => {
    for (const l of LANGUES_AFFICHEES) expect(l.nom.trim().length).toBeGreaterThan(0);
  });
});
