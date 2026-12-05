/**
 * un-seul-nom-par-concept.spec.ts — un concept, un mot, sur les trois fronts (D177)
 * ==================================================================================
 * **LE CONSTAT SE COMPTE, IL NE SE LIT PAS.** Le même objet — une route enregistrée
 * qui prévient quand un Voyageur publie un trajet dessus — portait **trois noms** :
 *
 * | front | langue | libellé |
 * |---|---|---|
 * | téléphone | fr | « Souhaits » |
 * | téléphone | en | « Alerts » |
 * | site | fr | « Alertes route » |
 * | site | en | « Route alerts » |
 *
 * *Le français du téléphone était l'unique exception, et l'anglais du MÊME téléphone
 * disait déjà « Alerts ».* Un concept qui change de nom d'une langue à l'autre dans un
 * même dictionnaire n'est pas un choix de produit, c'est une dérive.
 *
 * **LE NOM UNIQUE A ÉTÉ TROUVÉ, PAS CHOISI.** Mesuré le 04/12/2026 : le mot « alerte »
 * était déjà celui du produit — quatorze chaînes du site (« Créer l'alerte », « Alerte
 * créée ! », « Aucune alerte pour l'instant »…), la porte d'identité (« Connecte-toi pour
 * créer une alerte ») et l'e-mail de suppression de compte, qui énumère « alertes,
 * favoris ». *Quand un vocabulaire existe déjà dans ce que le produit DIT au membre, on
 * ne tranche pas : on compte.*
 *
 * Et « Souhaits » posait un problème propre : il cohabitait avec « Favoris » **dans la
 * même barre d'onglets**. Deux quasi-synonymes côte à côte, dont rien ne dit lequel
 * prévient et lequel garde.
 *
 * ── CE QUE CETTE FICHE NE GARDE PAS ─────────────────────────────────────────────────
 * Les IDENTIFIANTS de code (`wishes`, `WishesSegment`, `savedRoutes`, `SavedRoute`).
 * Précédent A144 : « Yamber » a disparu des écrans sans que `becomeYamber` ne bouge.
 * *Un libellé se renomme, un identifiant se garde.*
 *
 * ── POURQUOI `readFileSync` ET JAMAIS UN `import` ───────────────────────────────────
 * D93 : un `import` à travers une frontière de projet Nx est une dépendance de BUILD
 * (`targetDefaults.test.dependsOn = ["^build"]`), et faire construire le site pour jouer
 * une fiche du téléphone couple deux contrôles de CI. Mesuré une fois : 53,6 s.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const MOBILE = resolve(__dirname, '../..');
const SITE = resolve(MOBILE, '../user-ui');

const dico = (racine: string, chemin: string): Record<string, never> =>
  JSON.parse(readFileSync(join(racine, chemin), 'utf8'));

/** Tous les dictionnaires, à plat, pour les balayages de vocabulaire. */
const aPlat = (o: unknown, prefixe = ''): [string, string][] => {
  if (typeof o === 'string') return [[prefixe, o]];
  if (o === null || typeof o !== 'object') return [];
  return Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
    aPlat(v, prefixe ? `${prefixe}.${k}` : k)
  );
};

describe('① le concept « alerte » porte UN mot, sur les trois fronts et dans les deux langues', () => {
  it('le segment du téléphone et la section du site disent la même chose', () => {
    const tel = { fr: dico(MOBILE, 'messages/fr/favorites.json'), en: dico(MOBILE, 'messages/en/favorites.json') };
    const site = { fr: dico(SITE, 'messages/fr/dashboard.json'), en: dico(SITE, 'messages/en/dashboard.json') };

    expect((tel.fr as any).segments.wishes).toBe('Alertes');
    expect((site.fr as any).sections.savedRoutes).toBe('Alertes');
    expect((tel.en as any).segments.wishes).toBe('Alerts');
    expect((site.en as any).sections.savedRoutes).toBe('Alerts');
  });

  it('le titre de l’écran du site dit « trajet » et non « route »', () => {
    /**
     * *« route » n'est pas un mot du produit* : on publie un **trajet**, on cherche un
     * **trajet**, on reçoit une alerte quand un **trajet** correspond. Le modèle de
     * données s'appelle `SavedRoute` et c'est très bien — il n'est pas affiché.
     */
    expect((dico(SITE, 'messages/fr/savedRoutes.json') as any).page.title).toBe('Mes alertes trajet');
    expect((dico(SITE, 'messages/en/savedRoutes.json') as any).page.title).toBe('My trip alerts');
  });

  it('plus AUCUN dictionnaire ne dit « souhait » pour ce concept', () => {
    /**
     * Le balayage vise les quatre dictionnaires de l'écran Favoris et du tableau de
     * bord. Il tolère « souhaitée » (« Solution souhaitée », dans le signalement d'un
     * litige) : c'est l'adjectif, pas le concept — *on vise le SENS, pas la forme*,
     * cinquième fois que ce piège est nommé dans ce dépôt.
     */
    const fichiers: [string, string][] = [
      [MOBILE, 'messages/fr/favorites.json'],
      [MOBILE, 'messages/en/favorites.json'],
      [SITE, 'messages/fr/dashboard.json'],
      [SITE, 'messages/fr/savedRoutes.json'],
    ];
    for (const [racine, chemin] of fichiers) {
      for (const [cle, valeur] of aPlat(dico(racine, chemin))) {
        expect(`${chemin} · ${cle} = ${valeur}`).not.toMatch(/souhait(?!ée)/i);
      }
    }
  });
});

describe('② le chemin vers les versements PORTE le mot qu’on cherche', () => {
  /**
   * **C'est le défaut que ce lot corrige vraiment**, et il a un titre : *une page
   * atteignable par un nom qui ne la décrit pas est introuvable* (D168). La page des
   * versements existait, atteignable, et derrière un bloc intitulé « Argent ».
   */
  it('le bloc d’argent s’appelle « Finances », comme sur le site', () => {
    const fr = dico(MOBILE, 'messages/fr/tabs.json') as any;
    const en = dico(MOBILE, 'messages/en/tabs.json') as any;
    // D199 — la clé a suivi le bloc, de « Réglages » vers l'onglet « Suivi ».
    expect(fr.activity.financesTitle).toBe('Finances');
    expect(en.activity.financesTitle).toBe('Finances');
    // Et l'ancienne n'a pas survécu à son déménagement : deux clés pour un mot,
    // c'est la dérive que cette fiche existe pour empêcher.
    expect(fr.parametres.argentTitre).toBeUndefined();
    expect(en.parametres.argentTitre).toBeUndefined();
    // Le site dit déjà « Finances » pour le même groupe : le mot n'est pas inventé ici.
    expect((dico(SITE, 'messages/fr/dashboard.json') as any).sections.finances).toBe('Finances');
  });

  it('et la rangée qui y mène porte EXACTEMENT le titre de la page', () => {
    /**
     * La rangée lit `versements.titre` (`tv('titre')` dans l'écran) au lieu de recopier
     * le mot. *Un libellé de porte recopié dérive du nom de la pièce* — et c'est
     * précisément comment une page devient introuvable.
     */
    const ecran = readFileSync(join(MOBILE, 'src/app/(tabs)/activity.tsx'), 'utf8');
    expect(ecran).toContain("libelle={tv('titre')}");
    expect(ecran).toContain("router.push('/versements')");
    for (const langue of ['fr', 'en']) {
      const page = dico(MOBILE, `messages/${langue}/versements.json`) as any;
      expect(typeof page.titre).toBe('string');
      expect(page.titre.length).toBeGreaterThan(3);
    }
  });
});

describe('③ le hub de réglages porte le nom du SYSTÈME, langue par langue', () => {
  it('« Réglages » en français, « Settings » en anglais', () => {
    /**
     * **Ce n'est pas une incohérence, c'est la grammaire des plateformes** : l'app
     * système d'iOS s'appelle « Réglages » en français et « Settings » en anglais. Le
     * français du dépôt disait « Paramètres », qui est le mot d'Android — et le mot du
     * BLOC intérieur reste « Préférences », pour que deux objets de la même page ne
     * portent pas le même nom.
     */
    const fr = dico(MOBILE, 'messages/fr/tabs.json') as any;
    const en = dico(MOBILE, 'messages/en/tabs.json') as any;
    expect(fr.parametres.titre).toBe('Réglages');
    expect(en.parametres.titre).toBe('Settings');
    expect(fr.parametres.preferencesTitre).toBe('Préférences');
    expect(fr.parametres.titre).not.toBe(fr.parametres.preferencesTitre);
  });

  it('l’avatar ouvre ce hub, et c’est la seule porte', () => {
    const bouton = readFileSync(join(MOBILE, 'src/components/profile-avatar-button.tsx'), 'utf8');
    expect(bouton).toContain("router.push('/parametres')");
    /**
     * **La ROUTE n'est pas renommée, et c'est un choix.** `/parametres` n'est jamais
     * affiché ; la renommer casserait tout lien profond existant pour un gain nul.
     * *Un libellé se renomme, une adresse se garde* — même raison que les identifiants
     * de code ci-dessus (A144).
     */
  });
});
