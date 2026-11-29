import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * D134 — l'ordre du web sur l'écran Activité, et un profil qui ne promet que
 * ce qui existe.
 */
const MOBILE = resolve(__dirname, '../..');
const RACINE = resolve(MOBILE, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const lireRacine = (chemin: string) => readFileSync(join(RACINE, chemin), 'utf8');

describe('D134 ① — Activité se lit dans l’ordre du web', () => {
  const ecran = () => lire('src/app/(tabs)/activity.tsx');

  it('trajets, puis demandes, puis envois', () => {
    const code = ecran();
    const trajets = code.indexOf("'/trips/mine'");
    const demandes = code.indexOf("'/deals/mine'");
    const envois = code.indexOf("'/shipments/mine'");
    expect(trajets).toBeGreaterThan(0);
    expect(trajets).toBeLessThan(demandes);
    expect(demandes).toBeLessThan(envois);
  });

  it('la porte « Demandes reçues » reste — elle ne se fusionne pas', () => {
    // Sur le site c'est une BANDE dans le module trajets (A44) ; ici c'est un
    // écran réel, ouvert par D113 parce qu'un compteur n'allait nulle part et
    // qu'une demande meurt en 24 h. Aligner en la refermant serait un recul.
    expect(ecran()).toContain("'/deals/mine'");
  });

  it('les trois libellés sont ceux du web', () => {
    const fr = JSON.parse(lire('messages/fr/tabs.json')) as { activity: Record<string, string> };
    expect(fr.activity.myTrips).toBe('Mes trajets');
    expect(fr.activity.myShipments).toBe('Mes envois');
  });
});

describe('D134 ② — un compteur à zéro ne s’affiche pas', () => {
  it('les trois compteurs sont conditionnés', () => {
    // L'écran disait QUATRE fois qu'il n'y avait rien : la phrase d'état, puis
    // trois compteurs toujours présents — donc trois non-signaux (D100/D101).
    const code = lire('src/app/(tabs)/activity.tsx');
    for (const compteur of ['shipmentsToHandle', 'pendingDeals', 'draftTrips']) {
      expect(code).toMatch(new RegExp(`badges\\.${compteur} > 0 &&`));
    }
  });

  it('la phrase d’état, elle, reste', () => {
    // C'est l'état de la boîte, pas un compteur : elle se dit UNE fois.
    expect(lire('src/app/(tabs)/activity.tsx')).toContain("t('activity.nothingWaiting')");
  });
});

describe('D134 ③ — le profil ne mène qu’à ce qui existe', () => {
  const ecran = () => lire('src/app/profile.tsx');

  it('les deux destinations du groupe Alertes existent en natif', () => {
    const code = ecran();
    expect(code).toContain("segment: 'wishes'");
    expect(code).toContain("segment: 'carriers'");
    // Et la cible est bien un écran de l'app.
    expect(lire('src/app/(tabs)/favorites.tsx').length).toBeGreaterThan(0);
  });

  it('AUCUNE rangée ne mène nulle part, ni au site', () => {
    // D125 1B a retiré de cet écran la promesse d'un lot à venir ; A205
    // interdit de promettre une navigation absente. Le site propose neuf
    // destinations dans Compte/Alertes/Réglages, l'app en possède deux.
    const code = ecran();
    expect(code).not.toMatch(/openURL|WebBrowser|yamba\.(app|com)/);
    for (const absent of ['security', 'settings', 'help', 'editProfile']) {
      expect(code).not.toContain(`profile.${absent}`);
    }
  });

  it('la déconnexion est séparée des destinations', () => {
    const code = ecran();
    expect(code.indexOf('styles.groupe')).toBeLessThan(code.indexOf('signOut()'));
  });

  it('l’écran s’empile depuis le haut, il ne se centre plus', () => {
    // Un écran de trois lignes pouvait se centrer ; un écran qui porte des
    // destinations se lit de haut en bas, comme toutes les listes de l'app.
    const styles = ecran().slice(ecran().indexOf('  contenu: {'), ecran().indexOf('  identite: {'));
    expect(styles).not.toContain("justifyContent: 'center'");
  });
});

describe('D134 ④ — le segment des favoris s’ouvre par lien', () => {
  it('le paramètre est lu, et validé contre la liste des segments', () => {
    const code = lire('src/app/(tabs)/favorites.tsx');
    expect(code).toContain('useLocalSearchParams');
    expect(code).toContain('SEGMENTS as readonly string[]');
    // Une valeur inconnue retombe sur le premier segment, jamais sur un écran vide.
    expect(code).toContain("'trips'");
  });

  it('et le site a bien les deux mêmes destinations', () => {
    // Parité de DESTINATION, pas de mise en page : le web les range dans sa
    // colonne de gauche sous « Alertes ».
    const nav = lireRacine('apps/user-ui/src/app/[locale]/dashboard/dashboard.config.ts');
    expect(nav).toContain('savedRoutes');
    expect(nav).toContain('following');
  });
});
