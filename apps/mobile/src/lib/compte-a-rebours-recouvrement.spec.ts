/**
 * compte-a-rebours-recouvrement.spec.ts — R41.8 : DEUX règles de décompte, nommées.
 * =================================================================================
 * **Ce dépôt a désormais deux façons de dire « combien de temps reste-t-il », et
 * cette fiche existe pour que ce fait ne soit pas découvert par hasard.**
 *
 * | la règle | ce qu'elle fait | qui s'en sert |
 * |---|---|---|
 * | `shipment-view.ts` — `remainingUntil` / `remainingLabel` (D112) | décompte en **jours**, heures, minutes ; rend `null` à l'échéance ; choisit une **clé** i18n | trois écrans natifs (suivi, activité, demandes) |
 * | `compte-a-rebours.ts` (R41.8) | une **fenêtre unique** avec son **avancement** (barre) ; distingue *expiré* d'*inconnu* | le site, écran d'attente |
 *
 * ── POURQUOI ELLES NE SONT PAS FUSIONNÉES, ET CE QUE ÇA COÛTE ──────────────
 * Elles ne répondent pas à la même question. La native sert des échéances à
 * **plusieurs jours** (le versement est à J+4) sur trois écrans, et rend `null`
 * quand c'est fini — ce qui convient à une liste. La nouvelle sert **une** fenêtre
 * et doit distinguer « échu » de « inconnu » pour ne pas afficher « expiré » sur
 * une donnée manquante, et rendre un **avancement** pour une barre.
 *
 * **Les fusionner demanderait de réécrire trois écrans natifs** pour un bénéfice
 * invisible. *Une unification qui touche trois écrans sans rien changer à
 * l'affichage est un risque sans contrepartie.* **Dette NOMMÉE, non payée** —
 * et cette fiche est ce qui l'empêche d'être oubliée.
 *
 * ── CE QUI DOIT RESTER VRAI DES DEUX CÔTÉS ─────────────────────────────────
 * Quelle que soit la règle, **les deux fronts arrondissent pareil et disent la
 * même conséquence**. C'est ce que cette fiche garde — et elle est née d'un
 * écart que j'ai créé moi-même : en enrichissant la phrase du site (#697), le
 * natif ne nommait plus les kilos libérés. *Une conséquence énoncée d'un seul
 * côté est une conséquence que la moitié des membres ignore.*
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { remainingUntil } from '@/lib/shipment-view';
import { tempsRestant } from '@/lib/compte-a-rebours';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');
const lire = (c: string) => readFileSync(c, 'utf8');
const dico = (c: string) => JSON.parse(lire(c)) as Record<string, never>;

describe('① les deux règles existent, et chacune a son domaine', () => {
  it('la native rend des JOURS, la nouvelle non', () => {
    const dans = (ms: number) => new Date(Date.now() + ms).toISOString();
    const troisJours = remainingUntil(dans(3 * 24 * 3_600_000 + 5 * 3_600_000), Date.now());
    expect(troisJours?.days).toBe(3);
    // la nouvelle compte en heures : 77 h, pas « 3 j 5 h »
    expect(tempsRestant(dans(3 * 24 * 3_600_000 + 5 * 3_600_000)).heures).toBeGreaterThan(70);
  });

  /**
   * La différence qui compte vraiment : la native rend `null` à l'échéance ET
   * pour une donnée absente — les deux se confondent. La nouvelle les
   * **distingue**, pour ne jamais afficher « expiré » sur une donnée manquante.
   */
  it('seule la nouvelle distingue « échu » de « inconnu »', () => {
    expect(remainingUntil(null, Date.now())).toBeNull();
    expect(remainingUntil(new Date(Date.now() - 1000).toISOString(), Date.now())).toBeNull();

    expect(tempsRestant(null).expire).toBe(false);
    expect(tempsRestant(new Date(Date.now() - 1000).toISOString()).expire).toBe(true);
  });

  /** Mais elles arrondissent PAREIL : toutes deux vers le bas. */
  it('les deux arrondissent vers le bas', () => {
    const cible = new Date(Date.now() + 2 * 3_600_000 + 59 * 60_000 + 50_000).toISOString();
    expect(remainingUntil(cible, Date.now())?.hours).toBe(2);
    expect(tempsRestant(cible).heures).toBe(2);
  });
});

describe('② les deux fronts disent la MÊME conséquence à l’expiration', () => {
  /**
   * R41.8 demandait d'expliquer ce qui se passe à l'expiration : **demande
   * expirée, remboursement intégral, kilos libérés**. Les trois doivent être
   * nommés des deux côtés, dans les deux langues.
   */
  it.each(['fr', 'en'])('%s — les trois conséquences sont nommées des deux côtés', (locale) => {
    const natif = dico(resolve(MOBILE, `messages/${locale}/shipment.json`)) as unknown as {
      countdown: { acceptanceBody: string };
    };
    const site = dico(resolve(WEB, `messages/${locale}/bookingTracker.json`)) as unknown as {
      statusNotice: { awaiting: { dateLine: string } };
    };
    for (const phrase of [natif.countdown.acceptanceBody, site.statusNotice.awaiting.dateLine]) {
      const p = phrase.toLowerCase();
      expect(p).toMatch(/expir/);
      expect(p).toMatch(/rembours|refund/);
      expect(p).toMatch(/kilo/);
    }
  });
});
