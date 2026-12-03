/**
 * otp-envoi-impossible.spec.ts — « aucun code n'est parti » se dit dans la langue du lecteur
 * ==========================================================================================
 * Le serveur a longtemps écrit l'empreinte d'un code que personne n'avait reçu : corrigé
 * par `apps/auth-service/src/utils/otp-envoi-decide.spec.ts`, qui tient le refus
 * `OTP_SEND_FAILED` (503). **Cette fiche-ci tient l'autre bout** : que ce refus arrive
 * jusqu'à l'écran en phrase lisible, et pas en identifiant technique ni en anglais.
 *
 * ── CE QUE LA CORRECTION A TROUVÉ, ET QUI VAUT PLUS QUE LE DÉFAUT ──────────────────────
 * Les deux fronts donnaient DEUX réponses différentes au même refus, fausses toutes les
 * deux. Le téléphone retombait sur `err.message` — donc la phrase ANGLAISE du serveur sous
 * une interface française. Le site affichait son `genericError` — localisé, mais muet.
 * *Un message générique après « Renvoyer le code » laisse attendre un e-mail qui
 * n'arrivera jamais.* Le pire des deux n'est pas celui qui parle mal : c'est celui qui ne
 * dit pas que rien n'est en route.
 *
 * ── POURQUOI UN BALAYAGE ET PAS DEUX ASSERTIONS ────────────────────────────────────────
 * Le refus apparaît sur TOUT écran qui demande ou redemande un code. Deux le font
 * aujourd'hui (`register`, et `otp-verify-view` partagé par les cinq parcours) ; un
 * troisième ne doit pas pouvoir l'oublier en silence. Le balayage se garde lui-même
 * (`ecrans.length >= 2`) — *une fiche qui compte doit prouver qu'elle a compté* (A224
 * lot 5).
 *
 * ── L'ANGLE MORT DE LA CLÉ CALCULÉE (D83) ──────────────────────────────────────────────
 * `t('otp.errors.OTP_SEND_FAILED')` est une chaîne pour `tsc`, et le contrôle i18n de la
 * CI compare FR et EN ENTRE EUX : deux dictionnaires qui oublient la même clé sont un
 * miroir parfait. La clé est donc cherchée dans les deux fichiers RÉELS.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const CODE = 'OTP_SEND_FAILED';
const CLE = `otp.errors.${CODE}`;
const LOCALES = ['fr', 'en'] as const;

const lire = (chemin: string) => readFileSync(resolve(__dirname, '..', '..', chemin), 'utf8');

/** La valeur sous `a.b.c`, traversée par le POINT, exactement comme `use-intl`. */
function valeur(racine: unknown, cle: string): unknown {
  return cle.split('.').reduce<unknown>((noeud, segment) => {
    if (noeud === null || typeof noeud !== 'object') return undefined;
    return (noeud as Record<string, unknown>)[segment];
  }, racine);
}

/**
 * Les écrans qui TRADUISENT un refus de l'API — reconnus par l'usage (`switch (code)` sur
 * un `ApiError`), jamais par leur nom. *On vise le sens, pas la forme* : un balayage qui
 * ramasse les fichiers par leur nom rate le prochain et rougit sur un homonyme (D110).
 */
function ecransQuiTraduisentUnRefus(): Array<{ chemin: string; source: string }> {
  const trouves: Array<{ chemin: string; source: string }> = [];
  const parcourir = (dossier: string) => {
    for (const entree of readdirSync(resolve(__dirname, '..', dossier), { withFileTypes: true })) {
      const chemin = `${dossier}/${entree.name}`;
      if (entree.isDirectory()) {
        parcourir(chemin);
        continue;
      }
      if (!entree.name.endsWith('.tsx')) continue;
      const source = readFileSync(resolve(__dirname, '..', chemin), 'utf8');
      // Le marqueur est la famille elle-même : un écran qui sait dire « patiente une
      // minute » (`OTP_COOLDOWN`) demande des codes, donc peut échouer à en envoyer un.
      if (source.includes("'OTP_COOLDOWN'")) trouves.push({ chemin, source });
    }
  };
  parcourir('app');
  parcourir('components');
  return trouves;
}

describe("le refus « aucun code n'est parti » arrive jusqu'à l'écran", () => {
  const ecrans = ecransQuiTraduisentUnRefus();

  it('le balayage a bien balayé quelque chose', () => {
    // Sans ce garde, un chemin cassé rendrait la fiche verte en ne regardant rien.
    expect(ecrans.length).toBeGreaterThanOrEqual(2);
  });

  it.each(ecrans.map((e) => [e.chemin, e.source] as const))(
    '%s traduit OTP_SEND_FAILED au lieu de montrer le message du serveur',
    (_chemin, source) => {
      expect(source).toContain(`case '${CODE}':`);
      expect(source).toContain(`t('${CLE}')`);
    }
  );
});

describe('la clé CALCULÉE existe vraiment, dans les deux langues', () => {
  it.each(LOCALES)('%s — la phrase est présente et non vide', (locale) => {
    const dico = JSON.parse(lire(`messages/${locale}/auth.json`)) as unknown;
    const phrase = valeur(dico, CLE);
    expect(typeof phrase).toBe('string');
    expect(String(phrase).length).toBeGreaterThan(20);
  });

  it.each(LOCALES)('%s — la phrase dit que RIEN n\'est en route, pas seulement que ça a échoué', (locale) => {
    /**
     * **La propriété, pas le texte du jour.** Ce dépôt a déjà appris qu'une fiche qui
     * épingle la phrase exacte rougit au premier reformulage et ne dit rien de l'erreur
     * qui compte (D98). Ce qui doit survivre à toute réécriture : le membre apprend
     * qu'aucun code ne va arriver — sinon il attend sa boîte au lieu de réessayer.
     */
    const dico = JSON.parse(lire(`messages/${locale}/auth.json`)) as unknown;
    const phrase = String(valeur(dico, CLE)).toLowerCase();
    const ditQueRienNArrive = locale === 'fr'
      ? phrase.includes('aucun code')
      : phrase.includes('no code');
    expect(ditQueRienNArrive).toBe(true);
  });
});

describe('les deux fronts disent la MÊME chose', () => {
  /**
   * **Lu avec `readFileSync`, jamais par un `import`.** Un `import` à travers une
   * frontière de projet est une dépendance de BUILD : `targetDefaults.test.dependsOn`
   * ferait construire user-ui avant de jouer les fiches du mobile, et coupler deux
   * contrôles de CI (D93, 53,6 s mesurées).
   */
  const siteSource = () =>
    readFileSync(
      resolve(__dirname, '../../../user-ui/src/lib/auth/auth-error-codes.ts'),
      'utf8'
    );

  it('le site connaît le même code, et le traduit lui aussi', () => {
    const s = siteSource();
    expect(s).toContain(`"${CODE}"`);
    expect(s).toContain('otpSendFailedMessage');
  });

  it.each(LOCALES)('%s — la phrase du site est celle du téléphone, au caractère près', (locale) => {
    /**
     * Les deux fronts ne RANGENT pas la phrase au même endroit (dictionnaire JSON ici,
     * module pur là-bas) et c'est assumé : chacun garde son idiome. Mais *une même
     * phrase écrite deux fois dérive* — ici elle est comparée, pas supposée.
     */
    const dico = JSON.parse(lire(`messages/${locale}/auth.json`)) as unknown;
    const duTelephone = String(valeur(dico, CLE));
    expect(siteSource()).toContain(duTelephone);
  });
});
