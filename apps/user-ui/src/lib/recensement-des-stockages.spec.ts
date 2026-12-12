/**
 * recensement-des-stockages.spec.ts — **R00.5, la garde qui empêche la rechute**
 * ==============================================================================
 * **CE QUE CE RECENSEMENT EMPÊCHE.** D170 effaçait une **liste de clés fixes**.
 * Trois familles du site construisaient la leur, n'y figuraient pas, et
 * survivaient donc à la déconnexion. Le module de nettoyage l'avait prédit sur
 * lui-même : *« une liste de dix-huit clés est une liste où la dix-neuvième ne
 * serait pas »* — et la dix-neuvième était déjà là.
 *
 * R00.5 remplace la liste par un **espace de noms** balayé au préfixe. Mais rien
 * n'empêcherait la vingtième d'être écrite **nue**. Cette fiche l'empêche :
 * **toute écriture persistante passe par `cleCloisonnee`, ou elle est NOMMÉE
 * ici avec sa raison.**
 *
 * *Ce qui empêche la répétition est la structure, pas la mémoire* (D105).
 *
 * Elle balaie **les deux fronts**, au `readFileSync` et jamais par un `import` :
 * *un `import` à travers une frontière de projet est une dépendance de
 * construction* (D93).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const SITE = resolve(__dirname, '../..');
const MOBILE = resolve(SITE, '..', 'mobile');

/** Les gestes qui écrivent pour de bon. Les lectures ne fuient rien. */
const ECRITURES_SITE = ['localStorage.setItem', 'sessionStorage.setItem'] as const;
const ECRITURES_MOBILE = ['SecureStore.setItemAsync', 'AsyncStorage.setItem'] as const;

/**
 * **LES ÉCRITURES NOMMÉES DU SITE.** Chacune porte une raison, et une raison est
 * une **propriété** de la donnée — jamais un coût.
 */
const NOMMEES_SITE: readonly { fichier: string; raison: string }[] = [
  {
    fichier: 'src/lib/nettoyage-de-session.ts',
    raison: "c'est le module qui déménage et purge : il écrit des clés DÉJÀ cloisonnées",
  },
  {
    fichier: 'src/components/theme/ThemeProvider.tsx',
    raison: "le thème est une propriété de l'APPAREIL, pas du compte (arbitrage D147)",
  },
  {
    fichier: 'src/lib/analytics.ts',
    raison: "le consentement d'audience appartient au navigateur ; un refus oublié reposerait la question",
  },
  {
    fichier: 'src/lib/session-marker.ts',
    raison: "une marque de passage du NAVIGATEUR, sans donnée de membre, qui sert à détecter un appareil neuf",
  },
  {
    fichier: 'src/lib/flash-toast.ts',
    raison: "un message d'une page à la suivante, consommé au premier rendu et jamais relu ensuite",
  },
  {
    fichier: 'src/services/auth-clients.ts',
    raison: "les jetons de session : ils meurent avec la session, et le nettoyage les nomme explicitement",
  },
  {
    fichier: 'src/components/auth/forms/RegisterForm.tsx',
    raison: "jeton et e-mail de VÉRIFICATION, avant qu'un compte existe : il n'y a pas encore de membre",
  },
  {
    fichier: 'src/components/auth/forms/RegisterVerifyForm.tsx',
    raison: "même parcours de vérification, avant l'existence du compte",
  },
  {
    fichier: 'src/components/auth/forms/ResetVerifyForm.tsx',
    raison: "réinitialisation de mot de passe : le membre n'est pas encore authentifié",
  },
  {
    fichier: 'src/components/auth/forms/ForgotPasswordForm.tsx',
    raison: "l'e-mail saisi avant toute authentification, pour le report à l'écran suivant",
  },
  {
    fichier: 'src/components/search/SearchResultsView.tsx',
    raison: "le poids du colis est effacé par le nettoyage, qui le nomme (yamba.search.weightKg)",
  },
];

/** Côté téléphone, mesuré : rien de persistant n'appartient à un membre. */
const NOMMEES_MOBILE: readonly { fichier: string; raison: string }[] = [
  {
    fichier: 'src/lib/stockage-local.ts',
    raison: "la porte des RÉGLAGES d'appareil (thème, langue) : propriétés de l'appareil, pas du compte",
  },
  {
    fichier: 'src/lib/verrou-biometrique-store.ts',
    raison: "la sentinelle du verrou appartient à l'appareil et se désarme à la déconnexion",
  },
  {
    fichier: 'src/lib/api/token-store.ts',
    raison: "le jeton de rafraîchissement : il EST la session, et il part avec elle",
  },
];

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const complet = join(dossier, entree);
    if (statSync(complet).isDirectory()) return fichiers(complet);
    return (complet.endsWith('.ts') || complet.endsWith('.tsx')) && !complet.includes('.spec.') ? [complet] : [];
  });
}

/** Dépouille les commentaires sans toucher aux chaînes (la leçon d'A226). */
function sansCommentaires(source: string): string {
  let sortie = '';
  let i = 0;
  let chaine: string | null = null;
  while (i < source.length) {
    const c = source[i];
    const suivant = source[i + 1];
    if (chaine !== null) {
      sortie += c;
      if (c === '\\') {
        sortie += suivant ?? '';
        i += 2;
        continue;
      }
      if (c === chaine) chaine = null;
      i += 1;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      chaine = c;
      sortie += c;
      i += 1;
      continue;
    }
    if (c === '/' && suivant === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && suivant === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    sortie += c;
    i += 1;
  }
  return sortie;
}

function balayer(racine: string, ecritures: readonly string[]) {
  const tous = fichiers(join(racine, 'src'));
  const ecrivains: { fichier: string; cloisonne: boolean }[] = [];
  for (const complet of tous) {
    const nu = sansCommentaires(readFileSync(complet, 'utf8'));
    if (!ecritures.some((e) => nu.includes(e))) continue;
    /**
     * **`cleDeFormulaire` COMPTE COMME CLOISONNÉ, et c'est une correction de
     * R34 (D290) : elle DÉLÈGUE à `cleCloisonnee`.**
     *
     * ⚠️ **ET CE BALAYAGE N'AURAIT PAS PU ATTRAPER LE DÉFAUT DE R34, parce que
     * sa granularité est le FICHIER.** `usePersistedFormState.ts` contenait
     * `cleCloisonnee` — dans le hook — donc il passait au vert, pendant que
     * l'écrivain du même fichier posait la clé NUE trois cents lignes plus bas.
     *
     * *Un balayage par fichier ne voit pas un contournement dans un fichier qui,
     * par ailleurs, se conforme.* C'est pourquoi la famille `yamba:form:` est
     * désormais gardée **par écriture** dans `cloisonnement-par-membre.spec.ts`
     * (groupe ⑥) : ce recensement dit QUELS FICHIERS écrivent, l'autre dit
     * COMMENT chaque écriture construit sa clé. Les deux granularités sont
     * nécessaires, et aucune ne remplace l'autre.
     */
    const cloisonne = nu.includes('cleCloisonnee') || nu.includes('cleDeFormulaire');
    ecrivains.push({ fichier: relative(racine, complet), cloisonne });
  }
  return { ecrivains, fichiersLus: tous.length };
}

describe('R00.5 — toute écriture persistante du SITE est cloisonnée, ou nommée', () => {
  const { ecrivains, fichiersLus } = balayer(SITE, ECRITURES_SITE);
  const nommes = NOMMEES_SITE.map((e) => e.fichier);

  it('le recensement a vraiment lu le site, et il a trouvé des écrivains', () => {
    expect(fichiersLus).toBeGreaterThanOrEqual(200);
    expect(ecrivains.length).toBeGreaterThanOrEqual(8);
  });

  it('aucun écrivain n’échappe au cloisonnement sans être nommé', () => {
    const orphelins = ecrivains.filter((e) => !e.cloisonne && !nommes.includes(e.fichier));
    expect(orphelins.map((e) => e.fichier).join('\n') || 'aucun').toBe('aucun');
  });

  it('chaque exception nomme un fichier qui EXISTE et porte une PROPRIÉTÉ', () => {
    for (const { fichier, raison } of NOMMEES_SITE) {
      expect(() => statSync(join(SITE, fichier))).not.toThrow();
      expect(raison.length).toBeGreaterThan(20);
      // Une raison qui est un coût est une dette déguisée en exception (D109).
      expect(raison.toLowerCase()).not.toMatch(/risqu|trop long|plus tard|co[ûu]teux/);
    }
  });
});

describe('R00.5 — le TÉLÉPHONE : rien de persistant n’appartient à un membre', () => {
  /**
   * **MESURE QUI A DÉCIDÉ DU LOT.** Onze des douze mémoires du registre d'oubli
   * du téléphone sont en **mémoire de processus** : elles meurent avec l'app, et
   * le nettoyage les couvre déjà. Cloisonner une mémoire RAM par utilisateur
   * n'apporte **rien** — c'est du coût sans effet.
   *
   * Ce qui persiste sur le téléphone est donc, et doit rester : un **réglage
   * d'appareil**, une **sentinelle de verrou**, un **jeton de session**. Aucune
   * donnée de membre. Le jour où l'une apparaît, cette fiche l'exigera
   * cloisonnée.
   */
  const { ecrivains, fichiersLus } = balayer(MOBILE, ECRITURES_MOBILE);
  const nommes = NOMMEES_MOBILE.map((e) => e.fichier);

  it('le téléphone est bien là où cette fiche le cherche', () => {
    expect(() => statSync(join(MOBILE, 'src'))).not.toThrow();
    expect(fichiersLus).toBeGreaterThanOrEqual(150);
  });

  it('les écritures persistantes se comptent sur les doigts, et sont nommées', () => {
    const orphelins = ecrivains.filter((e) => !e.cloisonne && !nommes.includes(e.fichier));
    expect(orphelins.map((e) => e.fichier).join('\n') || 'aucun').toBe('aucun');
    // Trois, mesurées le 09/12. Un quatrième écrivain doit passer par ici.
    expect(ecrivains).toHaveLength(3);
  });

  it('et chaque exception nomme un fichier qui existe', () => {
    for (const { fichier } of NOMMEES_MOBILE) {
      expect(() => statSync(join(MOBILE, fichier))).not.toThrow();
    }
  });
});
