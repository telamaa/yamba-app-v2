/**
 * sorties-des-tunnels.spec.ts — tout tunnel a une sortie, et elle est dans son cadre (R59.1).
 * ============================================================================================
 * ── POURQUOI CETTE FICHE ────────────────────────────────────────────────────
 * Le tunnel de **publication** a reçu sa croix en R25.4, avec trois décisions et
 * **un piège de navigation mesuré sur l'appareil**. Le tunnel de **réservation**
 * n'en a jamais eu : sept écrans, et un seul retour pour sortir — *une sortie qui
 * coûte sept gestes n'est pas une sortie, c'est un labyrinthe poli.*
 *
 * **Deux tunnels, la même règle, et le second l'ignorait pendant deux mois.** Une
 * leçon écrite dans un fichier ne protège pas le fichier d'à côté : *ce qui
 * empêche la répétition est la structure, pas la mémoire* (D105). Cette fiche est
 * cette structure.
 *
 * ── LE PIÈGE QU'ELLE INTERDIT, PARCE QU'IL A ÉTÉ PAYÉ ───────────────────────
 * R25.4 a mesuré, dans les logs de Metro : enchaîner `router.dismissAll()` puis
 * un retour rend *« The action 'GO_BACK' was not handled by any navigator »* —
 * **deux gestes de navigation dans la même frappe ne se lisent pas l'un
 * l'autre** — et `dismissAll()` seule ramène à la **première étape** du tunnel,
 * pas dehors.
 *
 * La fiche interdit donc `dismissAll` dans les deux cadres : *une erreur mesurée
 * une fois se garde, elle ne se raconte pas.*
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = resolve(__dirname, '..');
const lire = (c: string) => readFileSync(resolve(SRC, c), 'utf8');
const sansCommentaires = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** Les cadres partagés des tunnels à plusieurs écrans, et leur domaine i18n. */
const CADRES = [
  { fichier: 'components/booking/booking-step-frame.tsx', domaine: 'booking' },
  { fichier: 'components/publish/publish-step-frame.tsx', domaine: 'publish' },
] as const;

describe('tout tunnel porte sa sortie, dans son CADRE', () => {
  it('il y a bien deux cadres — un balayage qui n’en trouve aucun est vert pour rien', () => {
    expect(CADRES).toHaveLength(2);
    for (const { fichier } of CADRES) expect(lire(fichier).length).toBeGreaterThan(1000);
  });

  it.each(CADRES)('$fichier porte une sortie nommée', ({ fichier, domaine }) => {
    const code = sansCommentaires(lire(fichier));
    expect(code).toContain("quitter.nomAccessible");
    expect(code).toMatch(/accessibilityLabel=\{t\('quitter\.nomAccessible'\)\}/);
    expect(domaine.length).toBeGreaterThan(0);
  });

  /** ① *Une croix qui ferme sans demander se touche par accident au bord de l'écran.* */
  it.each(CADRES)('$fichier CONFIRME avant de sortir', ({ fichier }) => {
    const code = sansCommentaires(lire(fichier));
    expect(code).toContain('Alert.alert(');
    expect(code).toMatch(/style: 'cancel'/);
    expect(code).toMatch(/style: 'destructive'/);
  });

  /**
   * ② *Une sortie qui détruit se paie une fois, en silence, et sans deuxième
   * chance.* Aucun des deux cadres n'efface le brouillon.
   */
  it.each(CADRES)('$fichier ne DÉTRUIT rien', ({ fichier }) => {
    const code = sansCommentaires(lire(fichier));
    expect(code).not.toMatch(/\b(clear|reset|effacer|vider)\w*Draft\b/i);
    expect(code).not.toMatch(/\bdraft\.(clear|reset)\b/);
  });

  /**
   * ③ Le piège MESURÉ de R25.4 : `dismissAll` ramène à la première étape, et
   * l'enchaîner avec un retour est une course que l'appareil perd.
   */
  it.each(CADRES)('$fichier sort par UNE navigation, jamais par `dismissAll`', ({ fichier }) => {
    const code = sansCommentaires(lire(fichier));
    expect(code).not.toContain('dismissAll');
    expect(code).toMatch(/router\.replace\(/);
    // `push` laisserait une entrée fantôme derrière le repli (D193).
    expect(code).not.toMatch(/router\.push\(/);
  });
});

describe('les mots de la sortie vivent dans les DEUX dictionnaires', () => {
  const dico = (langue: string, domaine: string) =>
    JSON.parse(readFileSync(resolve(SRC, `../messages/${langue}/${domaine}.json`), 'utf8'));

  it.each(CADRES)('$domaine', ({ domaine }) => {
    for (const langue of ['fr', 'en']) {
      const quitter = dico(langue, domaine).quitter;
      expect(typeof quitter).toBe('object');
      for (const cle of ['titre', 'rester', 'confirmer', 'nomAccessible']) {
        expect(typeof quitter[cle]).toBe('string');
        expect(quitter[cle].length).toBeGreaterThan(2);
      }
    }
  });

  /**
   * La réservation dit **ce qui n'arrivera pas à l'argent** : c'est la question
   * de quelqu'un qui abandonne au milieu d'un tunnel de paiement, et aucun autre
   * écran ne la lui pose. *Un texte de sortie qui ne parle pas de l'argent
   * laisse la peur à la place de la réponse.*
   */
  it('celle de la réservation promet qu’aucun montant n’est bloqué', () => {
    expect(dico('fr', 'booking').quitter.corps).toMatch(/aucun montant/i);
    expect(dico('en', 'booking').quitter.corps).toMatch(/no amount/i);
  });
});

describe('les contre-essais : la fiche sait rougir', () => {
  const HIER = `
    <View style={styles.header}>
      <BackButton variant="boxed" label={t('back')} />
    </View>`;

  it('un cadre SANS sortie serait pris', () => {
    expect(sansCommentaires(HIER)).not.toContain('quitter.nomAccessible');
  });

  it('une sortie SANS confirmation serait prise', () => {
    const brutal = `onPress={() => router.replace('/(tabs)')}`;
    expect(brutal).not.toContain('Alert.alert(');
  });

  it('le piège de navigation serait pris', () => {
    expect(sansCommentaires(`router.dismissAll(); revenir();`)).toContain('dismissAll');
  });

  it('un commentaire qui NOMME le piège ne rougit pas', () => {
    expect(sansCommentaires(`/* on n'enchaîne pas dismissAll et un retour */\nconst x = 1;`)).not.toContain(
      'dismissAll',
    );
  });
});
