import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { sansCommentaires } from '@packages/source/sans-commentaires';

/**
 * liban-ne-sattarde-pas.spec.ts — LA PROMESSE DU PARCOURS RIB, TENUE PAR UNE GARDE.
 * ==================================================================================
 * **R77.9 met un champ IBAN dans Yamba, après trois demandes et deux refus
 * argumentés de ma part.** L'arbitrage est pris ; ce qui reste à faire, c'est
 * que la promesse qui l'accompagne ne soit pas une phrase.
 *
 * Elle tient en une ligne : **l'IBAN existe le temps d'être échangé contre un
 * jeton, et pas une seconde de plus.**
 *
 * ```
 *   l'écran ──IBAN──▶ SDK Stripe ──▶ api.stripe.com ──jeton──▶ serveur Yamba
 *                      (appareil)                     (btok_…)
 * ```
 *
 * ── CE QUE CETTE FICHE A TROUVÉ, ET QUI N'ÉTAIT PAS ÉVIDENT ────────────────
 * Le serveur refuse le geste tant que la **fenêtre sudo** est fermée (D65) :
 * il répond `SUDO_REQUIRED`, un code part par e-mail, et le membre le saisit.
 * Il faut donc garder de quoi **rejouer** le geste — et la réponse évidente,
 * « garder la saisie pour la renvoyer », est la mauvaise : elle laisse un IBAN
 * dans l'état de l'application pendant les minutes que dure la lecture d'un
 * e-mail.
 *
 * > **Ce qui est gardé est le JETON**, à usage unique et de courte vie, qui ne
 * > contient aucune coordonnée bancaire — et le formulaire s'efface à
 * > l'instant. *Ce qu'on n'a pas besoin de garder, on ne le garde pas.*
 *
 * ⚠️ **Ce que cette fiche ne prouve PAS, et qui doit rester écrit** : entre la
 * frappe et la tokenisation, l'IBAN vit dans l'état du formulaire. C'est le
 * prix d'un champ dessiné par nous — la raison de mon refus initial (D373),
 * levée par décision de l'utilisateur, et tracée.
 */
const SRC = resolve(__dirname, '../..');
const lire = (chemin: string) => sansCommentaires(readFileSync(resolve(SRC, chemin), 'utf8'));

describe('⛔ l’IBAN ne s’attarde pas dans Yamba', () => {
  const ecran = () => lire('app/versements.tsx');
  const formulaire = () => lire('components/versements/formulaire-de-rib.tsx');

  it('le balayage lit bien les deux fichiers — sinon tout le reste est vert pour rien', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(ecran().length).toBeGreaterThan(20_000);
    expect(formulaire().length).toBeGreaterThan(2_000);
  });

  /**
   * ⛔ **L'ÉCRAN NE DÉTIENT JAMAIS LA SAISIE.** Elle naît dans le formulaire,
   * traverse `onEnregistreAction` et meurt là. Si un `useState` de l'écran
   * portait un IBAN, il survivrait à la fermeture du formulaire.
   */
  it('⛔ aucun état de l’écran ne porte une coordonnée bancaire', () => {
    const code = ecran();
    const etats = [...code.matchAll(/useState<?[^>]*>?\(/g)].map((m) => {
      const avant = code.slice(Math.max(0, m.index - 120), m.index);
      return avant.slice(avant.lastIndexOf('const'));
    });
    expect(etats.length).toBeGreaterThan(5);
    for (const declaration of etats) {
      expect(declaration).not.toMatch(/iban|saisie|titulaire|rib(?!Ouvert)/i);
    }
  });

  /**
   * **Et ce qui attend derrière la porte sudo est le JETON.** La garde vise un
   * USAGE — la variable existe, elle est alimentée par le jeton de la
   * tokenisation, et c'est elle que la confirmation rejoue.
   */
  it('⛔ c’est le JETON qui attend la fenêtre sudo, jamais la saisie', () => {
    const code = ecran();
    expect(code).toContain('jetonEnAttente');
    expect(code).toContain('setJetonEnAttente(tokenise.jeton)');
    // Rejoué à la validation du code, et vidé AVANT l'appel : un jeton à usage
    // unique rejoué deux fois est un refus du prestataire.
    expect(code).toMatch(/const jeton = jetonEnAttente;\s*setJetonEnAttente\(null\);/);
    expect(code).toContain('await enregistrerLeCompteBancaire(jeton)');
  });

  /**
   * ⛔ **LA CONFIRMATION SE LIT LÀ OÙ LE GESTE A ÉTÉ FAIT.**
   *
   * Ce bloc vivait **tout en bas de l'écran**, sous le calendrier et les
   * informations : le membre validait son RIB, et les six cases l'attendaient
   * trois écrans plus loin. *Une confirmation qu'il faut aller chercher se lit
   * comme un écran qui ne répond pas* — c'est mot pour mot le signalement
   * qu'avait produit D200 sur ce même bloc.
   *
   * ⚠️ **La fiche visait « au-dessus des informations », et R77.17 l'a fait
   * rougir à tort** en déplaçant « Informations et sécurité ». Le formulaire
   * de RIB et sa confirmation viennent après les rubriques, parce qu'ils sont
   * des gestes en cours et non des sujets de la page.
   *
   * > *Une garde qui épingle une POSITION rougit dès qu'on déplace un
   * > voisin ; ce qu'il fallait épingler, c'est la RELATION.*
   *
   * La relation, la voici : **les six cases suivent immédiatement le
   * formulaire**, et rien d'autre ne s'intercale.
   */
  it('⛔ la confirmation REMPLACE le formulaire, dans sa propre carte', () => {
    /**
     * ⚠️ **R78.2 a changé la nature de la réponse, pas sa place.** La fiche
     * exigeait que les six cases SUIVENT le formulaire ; elles le
     * **remplacent** désormais — même carte, maquette 08. *Ce qu'il faut
     * épingler n'est pas l'ordre de deux blocs, c'est qu'ils ne s'affichent
     * jamais ensemble.*
     */
    const code = ecran();
    const formulaire = code.indexOf('<FormulaireDeRib');
    const confirmation = code.indexOf('<ConfirmationDuRib');
    expect(formulaire).toBeGreaterThan(0);
    expect(confirmation).toBeGreaterThan(formulaire);
    // Les deux conditions s'excluent : le jeton en attente décide.
    expect(code).toContain('ribOuvert && jetonEnAttente === null && laSaisieDuRibEstPossible()');
    expect(code).toContain('codeAttendu && jetonEnAttente !== null ? (');
    // Et rien ne s'intercale entre eux.
    const entreLesDeux = code.slice(code.indexOf('/>', formulaire), confirmation);
    expect(entreLesDeux).not.toContain('<CarteDeSection');
  });

  /**
   * **Le formulaire s'efface dès que la saisie ne sert plus** — que
   * l'enregistrement ait abouti ou qu'il attende un code. *Une donnée bancaire
   * qui survit à son usage est une donnée qu'on n'avait pas besoin de garder.*
   */
  it('le formulaire efface sa saisie dès qu’elle ne sert plus', () => {
    const code = formulaire();
    expect(code).toMatch(/if \(reussi\) \{ setTitulaire\(''\); setIban\(''\); retirerLeFichier\(\); \}/);
  });

  /**
   * ⛔ **ET IL NE COLLECTE QUE CE QUI PART.** Les maquettes dessinent un champ
   * « BIC (si nécessaire) » ; la tokenisation n'en envoie aucun. *Un contrôle
   * qui affiche une valeur qu'il n'applique pas est pire qu'un contrôle
   * absent* (D100) — et sur une donnée bancaire, c'est demander au membre de
   * confier quelque chose pour rien.
   */
  it('⛔ aucun champ ne collecte une donnée que personne n’envoie', () => {
    const code = formulaire();
    const envoye = lire('lib/rib-tokenise.ts');
    /**
     * ⛔ **ET LA GARDE A DÛ APPRENDRE LA DIFFÉRENCE ENTRE COLLECTER ET
     * MONTRER.** Elle cherchait `mots.bic`, et `mots.bicLu` — la phrase qui
     * AFFICHE le BIC lu dans un PDF — commence par les mêmes lettres.
     *
     * > *Collecter, c'est demander ; montrer, c'est rendre compte.* Un
     * > `TextInput` réclame une donnée au membre ; une ligne de texte lui dit
     * > ce qu'on a compris de son document. La première est interdite ici, la
     * > seconde est le cœur de « informations extraites · à vérifier ».
     *
     * Elle vise donc un **champ de saisie**, pas un mot.
     */
    for (const inutile of ['bic', 'swift', 'routingNumber']) {
      expect(code).not.toMatch(new RegExp(`value=\\{${inutile}`, 'i'));
      expect(code).not.toMatch(new RegExp(`accessibilityLabel=\\{mots\\.${inutile}\\}`, 'i'));
      expect(envoye.toLowerCase()).not.toContain(inutile.toLowerCase());
    }
    // Deux champs de saisie, pas trois : le titulaire et l'IBAN.
    expect((code.match(/<TextInput/g) ?? []).length).toBe(2);
    // Et ce qui EST saisi part bien : les trois champs du jeton.
    for (const envoie of ['accountNumber', 'accountHolderName', 'country']) {
      expect(envoye).toContain(envoie);
    }
  });

  /**
   * **Le contre-essai.** *Une garde qu'on n'a pas vue rougir n'a rien prouvé* —
   * on soumet au détecteur d'états la forme qu'aurait la faute.
   */
  it('⛔ et le détecteur attrape bien ce qu’il doit attraper', () => {
    const faute = "  const [iban, setIban] = useState('');";
    expect(faute).toMatch(/iban|saisie|titulaire|rib(?!Ouvert)/i);
    // Et il n'accuse pas l'ouverture du formulaire, qui ne porte aucune donnée.
    expect('  const [ribOuvert, setRibOuvert] = useState(false);').not.toMatch(
      /iban|saisie|titulaire|rib(?!Ouvert)/i,
    );
  });

  /**
   * ══ R78.7 — LE CONTRÔLE DE FORMAT DIT CE QU'IL REFUSE ════════════════════
   *
   * ⛔ La règle distingue **quatre** motifs depuis R77.9 — `vide`, `forme`,
   * `longueur`, `cle` — et l'écran les écrasait en une seule phrase :
   * « Cet IBAN ne semble pas valide. »
   *
   * > *« Invalide » n'est pas un diagnostic, c'est un haussement d'épaules.*
   * > Celui qui a tapé 24 caractères au lieu de 27 doit l'apprendre de
   * > l'écran, pas en comptant lui-même.
   *
   * ⚠️ Et le refus de longueur **cite les nombres** — le pays, l'attendu, le
   * saisi : *un reproche chiffré se corrige ; un reproche vague se subit.*
   */
  it('⛔ chacun des quatre refus a sa phrase, et la longueur cite ses nombres', () => {
    const code = ecran();
    for (const cle of ['rib.ibanVide', 'rib.ibanForme', 'rib.ibanCle', 'rib.ibanLongueur']) {
      expect(code).toContain(cle);
    }
    expect(code).toContain('attendue,');
    expect(code).toContain('saisie: normaliserLIban(saisi).length');
    // *On ne reproche pas une longueur qu'on ne connaît pas* : pays inconnu →
    // la phrase générale, jamais un nombre inventé.
    expect(code).toContain("if (pays === null || attendue === null) return t('rib.ibanInvalide');");
  });

  /**
   * **ET LA SAISIE SE RELIT.** Vingt-sept caractères d'un seul tenant ne se
   * vérifient pas à l'œil : le champ groupe par quatre, comme un relevé.
   *
   * ⛔ **Le groupement ne corrige rien** — un caractère interdit reste
   * visible : *une mise en forme qui corrige la saisie cache la faute au lieu
   * de la montrer.*
   */
  it('l’IBAN se groupe par quatre à la frappe, et rien n’est corrigé', () => {
    const code = formulaire();
    expect(code).toContain('onChangeText={(v) => setIban(grouperLIban(v))}');
    // Et c'est la normalisation qui tranche au moment d'envoyer.
    expect(code).toContain('iban: normaliserLIban(iban)');
  });
});
