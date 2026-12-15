/**
 * formulaire-de-carte.spec.ts — le formulaire de carte, et la frontière PCI (R53.1).
 * ===================================================================================
 * ── CE QUE CE LOT A CHANGÉ ──────────────────────────────────────────────────
 * `CardField` rend **une seule rangée** (numéro, date, CVC côte à côte) et cette
 * disposition est décidée **dans le natif** : aucun de nos styles ne la gouverne.
 * `CardForm`, du même SDK, en empile **deux**. *Un contrôle que le système
 * fournit est utilisé, pas redessiné* (D143).
 *
 * ── ET LA GARDE QUI COMPTE N'EST PAS LA DISPOSITION ─────────────────────────
 * `CardForm` expose une prop que `CardField` n'avait pas :
 *
 * > `dangerouslyGetFullCardDetails` — *« WARNING: If set to `true` the full card
 * > number will be returned in the `onFormComplete` handler. Only do this if
 * > you're certain that you fulfill the necessary PCI compliance requirements. »*
 *
 * L'en-tête de l'écran promet, depuis D83, que *« le numéro, la date et le
 * cryptogramme restent dans le champ NATIF de Stripe : notre JavaScript ne les
 * voit jamais, et c'est ce qui garde Yamba hors du périmètre PCI »*. **Changer de
 * composant a ouvert une porte que cette promesse interdit** — et une promesse
 * écrite dans un commentaire ne ferme aucune porte.
 *
 * *Un lot qui change de composant hérite de TOUTES ses props, y compris celles
 * qu'il ne voulait pas.*
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ECRAN = resolve(__dirname, '../app/booking/payment/card.tsx');
const source = readFileSync(ECRAN, 'utf8');
const sansCommentaires = source
  .replace(/\{\s*\/\*\*[\s\S]*?\*\/\s*\}/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

describe('la frontière PCI, et elle est GARDÉE plutôt que promise', () => {
  /**
   * **La fiche la plus importante du lot.** Elle ne vérifie pas une apparence :
   * elle vérifie que le numéro de carte **ne peut pas entrer** dans notre code.
   */
  it('le numéro complet ne peut pas remonter dans notre JavaScript', () => {
    expect(sansCommentaires).not.toContain('dangerouslyGetFullCardDetails');
  });

  it("et l'écran continue de ne transmettre que le secret et le nom du porteur", () => {
    expect(sansCommentaires).toContain('clientSecret');
    expect(sansCommentaires).toContain('holderName');
  });
});

describe('le formulaire est celui qui tient sur deux rangées', () => {
  it('`CardForm` remplace `CardField`', () => {
    expect(sansCommentaires).toContain('<CardForm');
    expect(sansCommentaires).not.toContain('<CardField');
    expect(sansCommentaires).not.toContain("import { CardField }");
  });

  /** Le rappel change de nom AVEC le composant : l'ancien ne serait jamais appelé. */
  it('le rappel est celui du formulaire, pas celui du champ', () => {
    expect(sansCommentaires).toContain('onFormComplete');
    expect(sansCommentaires).not.toContain('onCardChange');
  });

  /**
   * `CardForm` **exige une hauteur explicite** (sa doc donne `{height: 200}`), et
   * la hauteur d'une seule rangée le tronquerait. *Une hauteur héritée d'un autre
   * composant est une hauteur fausse.*
   */
  it('la hauteur tient DEUX rangées, pas une', () => {
    const hauteur = /cardField: \{[^}]*height: (\d+)/.exec(sansCommentaires);
    expect(hauteur).not.toBeNull();
    expect(Number(hauteur?.[1])).toBeGreaterThan(100);
  });

  /**
   * Les deux props que **seul Android honore** sont passées quand même : *un
   * style qu'on retire parce qu'une plateforme l'ignore le retire aussi à celle
   * qui l'honore.*
   */
  it('les styles et le gabarit sont passés, pour la plateforme qui les lit', () => {
    expect(sansCommentaires).toContain('placeholders=');
    expect(sansCommentaires).toContain('cardStyle=');
    expect(sansCommentaires).toContain("t('card.placeholder')");
  });
});

describe('les contre-essais : la fiche sait rougir', () => {
  it('la prop dangereuse serait prise', () => {
    expect('<CardForm dangerouslyGetFullCardDetails />').toContain(
      'dangerouslyGetFullCardDetails',
    );
  });

  /**
   * ⚠️ Et elle serait prise **même commentée hors du JSX** : le dépouillement ne
   * retire que les commentaires, pas le code. Un contre-essai qui ne vérifierait
   * que le dépouillement laisserait passer la vraie prop.
   */
  it("un commentaire qui NOMME la prop ne rougit pas, mais le code OUI", () => {
    const commente = '{/** on ne pose jamais dangerouslyGetFullCardDetails */}\n<CardForm />';
    const nu = commente
      .replace(/\{\s*\/\*\*[\s\S]*?\*\/\s*\}/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    expect(nu).not.toContain('dangerouslyGetFullCardDetails');
    expect(commente).toContain('dangerouslyGetFullCardDetails');
  });

  it("l'ancien composant serait pris s'il revenait", () => {
    expect('<CardField postalCodeEnabled={false} />').toContain('<CardField');
  });
});
