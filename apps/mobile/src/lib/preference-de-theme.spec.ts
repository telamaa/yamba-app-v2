/**
 * preference-de-theme.spec.ts — la règle du thème du téléphone (D147)
 * ===================================================================
 * Deux choses à tenir, et la seconde est celle qui coûterait cher.
 *
 * ① **LA RÈGLE DE CONFLIT.** L'appareil gagne, le compte amorce. Elle est
 *    asymétrique à celle de la langue (D44 : le compte gagne), donc elle sera
 *    lue un jour comme une incohérence — la fiche épingle les DEUX sens pour
 *    qu'on voie que c'est un choix.
 *
 * ② **LA TRADUCTION DES DEUX VOCABULAIRES.** Yamba dit `system`, React Native
 *    dit `auto`. `Appearance.setColorScheme('system')` **ne lève pas** : la
 *    valeur n'est pas dans son union, elle est ignorée. *Une surcharge
 *    silencieusement ignorée se lit exactement comme une surcharge appliquée* —
 *    le thème resterait sur l'OS et on chercherait le bogue dans le stockage.
 *    C'est le défaut des Material Symbols (souligné pour `expo-router`, tiret
 *    pour `@expo/vector-icons`) et des icônes de D143 1B, à sa troisième
 *    occurrence. La fiche prouve que la traduction est **totale** : chaque
 *    valeur de notre liste a une image, et aucune image n'est hors de l'union
 *    de React Native.
 */
import {
  CLE_DU_THEME,
  DEFAULT_THEME_PREFERENCE,
  ORDRE_DAFFICHAGE,
  THEME_PREFERENCES,
  choisirLaPreference,
  faudraitPousser,
  pourAppearance,
  type ThemePreference,
} from './preference-de-theme';

/** L'union de `ColorSchemeOverride` (React Native 0.88), recopiée pour la confronter. */
const UNION_DE_REACT_NATIVE = ['light', 'dark', 'auto', 'unspecified'] as const;

describe('① la règle de conflit (D147 1A)', () => {
  it('le choix de CET appareil gagne, même quand le compte dit autre chose', () => {
    expect(choisirLaPreference({ local: 'dark', compte: 'light' })).toBe('dark');
  });

  /**
   * Le cas qui donne son sens à la règle : « je suis l'OS » est un CHOIX, pas
   * une absence de choix. Sans cette distinction, chaque synchronisation du
   * compte reprendrait au membre le réglage qu'il vient de poser.
   */
  it('« system » choisi localement RÉSISTE à la valeur du compte', () => {
    expect(choisirLaPreference({ local: 'system', compte: 'dark' })).toBe('system');
  });

  it('sans choix local, le compte amorce l’appareil neuf', () => {
    expect(choisirLaPreference({ local: null, compte: 'dark' })).toBe('dark');
    expect(choisirLaPreference({ compte: 'light' })).toBe('light');
  });

  it('sans rien, le défaut — et le défaut est « suivre l’appareil »', () => {
    expect(choisirLaPreference({})).toBe('system');
    expect(choisirLaPreference({ local: null, compte: null })).toBe(DEFAULT_THEME_PREFERENCE);
  });

  it.each([['auto'], ['Dark'], [''], ['sombre'], [42], [{}]])(
    'une valeur illisible (%p) est ignorée, des deux côtés, sans jeter',
    (sale) => {
      expect(choisirLaPreference({ local: sale as unknown as ThemePreference })).toBe('system');
      expect(choisirLaPreference({ compte: sale as unknown as string })).toBe('system');
    }
  );

  /**
   * `faudraitPousser` décide, elle n'écrit pas (CQS, leçon D88 : une fonction
   * qui répond à une question n'écrit jamais). Sans elle, chaque ouverture de
   * l'écran de réglages écrirait en base.
   */
  it('on ne pousse au serveur que ce qui DIFFÈRE de ce qu’il porte déjà', () => {
    expect(faudraitPousser('dark', 'dark')).toBe(false);
    expect(faudraitPousser('dark', 'light')).toBe(true);
    expect(faudraitPousser('system', null)).toBe(true);
    expect(faudraitPousser('system', undefined)).toBe(true);
  });

  it('l’asymétrie avec la langue est DÉLIBÉRÉE, et dite ici', () => {
    // Langue (D44) : le compte l'emporte sur l'appareil, parce qu'elle décide aussi
    // la langue des e-mails — une propriété de la PERSONNE.
    // Thème (D147) : l'appareil l'emporte sur le compte — une propriété de l'ÉCRAN.
    // Si un jour quelqu'un « harmonise » les deux, cette fiche est l'endroit où il
    // lira que la divergence était le but.
    expect(choisirLaPreference({ local: 'light', compte: 'dark' })).toBe('light');
  });
});

describe('② Yamba dit « system », React Native dit « auto »', () => {
  it('la traduction est TOTALE : chaque valeur de notre liste a une image', () => {
    for (const p of THEME_PREFERENCES) {
      expect(typeof pourAppearance(p)).toBe('string');
    }
    expect(THEME_PREFERENCES.map(pourAppearance)).toEqual(['auto', 'light', 'dark']);
  });

  it('aucune image ne sort de l’union de React Native', () => {
    for (const p of THEME_PREFERENCES) {
      expect(UNION_DE_REACT_NATIVE).toContain(pourAppearance(p));
    }
  });

  it('« system » ne traverse JAMAIS la frontière — c’est tout l’objet du fichier', () => {
    // `setColorScheme('system')` n'aurait pas levé : elle aurait été ignorée.
    expect(THEME_PREFERENCES.map(pourAppearance)).not.toContain('system');
    expect(pourAppearance('system')).toBe('auto');
  });

  it('« light » et « dark » traversent inchangés — on ne traduit que ce qui diffère', () => {
    expect(pourAppearance('light')).toBe('light');
    expect(pourAppearance('dark')).toBe('dark');
  });

  it('`unspecified` n’est jamais produit : ce n’est pas un choix de membre', () => {
    expect(THEME_PREFERENCES.map(pourAppearance)).not.toContain('unspecified');
  });
});

describe('les détails qui dérivent en silence', () => {
  it('l’ordre d’affichage couvre la liste entière, sans doublon ni intrus', () => {
    expect([...ORDRE_DAFFICHAGE].sort()).toEqual([...THEME_PREFERENCES].sort());
    expect(new Set(ORDRE_DAFFICHAGE).size).toBe(ORDRE_DAFFICHAGE.length);
  });

  it('le défaut vient en tête : on lit d’abord ce qu’on a déjà', () => {
    expect(ORDRE_DAFFICHAGE[0]).toBe(DEFAULT_THEME_PREFERENCE);
  });

  it('la clé de stockage est préfixée par le produit — un trousseau est partagé', () => {
    expect(CLE_DU_THEME).toMatch(/^yamba\./);
  });
});
