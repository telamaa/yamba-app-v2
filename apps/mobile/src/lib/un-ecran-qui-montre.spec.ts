import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';


/**
 * un-ecran-qui-montre.spec.ts — L'ÉCRAN DE REMISE MONTRE CE QU'IL VALIDE (D223)
 * ==============================================================================
 * **CETTE FICHE A REMPLACÉ `parcours-de-remise.spec.ts`**, et son histoire est
 * le sujet. En une journée, le même écran a été révisé trois fois :
 *
 *   · **D219** — trois étapes pliées, pilotées par un parcours ;
 *   · **D221** — le pilotage figeait l'ouverture : plus rien ne se dépliait ;
 *   · **D222** — l'ouverture devient manuelle, le pilotage part ;
 *   · **D223** — **les plis partent**, parce qu'un acte irréversible ne valide
 *     pas ce qu'on ne voit pas, et parce que le jumeau `pickup.tsx` n'en a
 *     jamais eu.
 *
 * Ce qui SURVIT à ces trois révisions, et que cette fiche garde :
 *   ① l'ORDRE — voyage, photo, code — qui tient à une règle métier ;
 *   ② rien n'est caché, rien n'est désactivé, rien ne bouge tout seul ;
 *   ③ la parité avec le jumeau ;
 *   ④ D242 — la disparition du résumé du voyage, et de sa fonction.
 *
 * *Une fiche doit épingler ce qui survit à un changement d'avis* — ici, trois
 * fois en un jour.
 */

const MOBILE = resolve(__dirname, '../..');

const nu = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const code = (relatif: string): string => nu(readFileSync(join(MOBILE, relatif), 'utf8'));

const REMISE = 'src/app/deal/[id]/deliver.tsx';
const PRISE = 'src/app/deal/[id]/pickup.tsx';

describe('① l’ordre survit, et il tient à une règle métier', () => {
  it('la photo, puis le code', () => {
    /**
     * Le code vient en DERNIER parce qu'il est irréversible : il confirme la
     * remise, arme la fenêtre de vérification de l'Expéditeur, puis la
     * libération des fonds. *Une photo prise après documente une remise déjà
     * close.*
     *
     * **D242 — le voyage ne figure plus dans cet ordre** : sa ligne de résumé a
     * été retirée. Elle était la seule section non actionnable de l'écran, elle
     * signalait un manque irréparable d'ici, et elle coûtait les 72 pt qui
     * faisaient déborder l'écran (`lib/hauteur-de-la-remise.ts`).
     *
     * ⚠️ Le cadrage du 06/12 liste l'ordre INVERSE (« code → photo ») parmi les
     * exigences validées. L'ordre de D219 est conservé, et la contradiction est
     * nommée dans l'en-tête de l'écran et au registre : *entre deux lectures
     * d'une exigence, on garde celle qui porte une raison écrite.*
     */
    const e = code(REMISE);
    const rangs = [e.indexOf("t('photosTitle')"), e.indexOf("t('codeTitle')")];
    expect(rangs.every((r) => r > -1)).toBe(true);
    expect([...rangs].sort((a, b) => a - b)).toEqual(rangs);
  });

  it('D242 — LE VOYAGE N’EST PLUS LÀ DU TOUT : ni geste, ni résumé', () => {
    // D219 l'avait réduit à une ligne ; D242 la retire. *Une ligne qui rapporte
    // un problème qu'on ne peut pas corriger sur cet écran est pire qu'une
    // ligne absente* — le cul-de-sac poli d'A209, en version informative.
    const e = code(REMISE);
    expect(e).not.toContain('confirmerLeJalon');
    expect(e).not.toMatch(/JALONS\.map/);
    expect(e).not.toContain('resumeDuVoyage');
    expect(e).not.toContain('steps.journey');
  });
});

describe('② l’écran montre ce qu’il valide', () => {
  it('aucun contenu n’est replié : plus un seul accordéon', () => {
    /**
     * **L'OBJECTION DE RECETTE, ÉPINGLÉE.** « Valider la remise » confirme la
     * remise et libère les fonds. Avec des plis fermés, il validait un code
     * que l'on ne voit pas — et le bouton du bas se retrouvait orphelin.
     */
    const e = code(REMISE);
    expect(e).not.toContain('Accordeon');
    expect(e).not.toContain('etapeOuverte');
    expect(e).not.toContain('photoPassee');
  });

  it('le composant d’accordéon n’a plus de mode piloté — il n’avait plus d’appelant', () => {
    // *Une fonctionnalité qui survit à sa raison est une dette qui a l'air
    // d'un acquis* — la règle de D217, retournée contre notre propre code.
    const a = code('src/components/ui/accordeon.tsx');
    expect(a).not.toContain('onBasculerAction');
    expect(a).not.toContain('pilote');
  });

  it('et le module de parcours a disparu plutôt que de laisser une coquille', () => {
    expect(() => readFileSync(join(MOBILE, 'src/lib/parcours-de-remise.ts'), 'utf8')).toThrow();
  });

  it('aucun bouton désactivé (A209), et la photo reste facultative (A76)', () => {
    const e = code(REMISE);
    expect(e).not.toMatch(/desactive=\{(?!false)/);
    // La liste des manques ne connaît ni photo obligatoire ni jalon.
    const regles = code('src/lib/remise.ts');
    expect(regles).not.toContain('jalon');
    expect(regles).not.toContain('parcours');
  });

  it('le manque AMÈNE à la cause, et c’est un défilement (D211, D223)', () => {
    /**
     * D219 avait remplacé ce geste par un pli, D221 l'avait rendu à un geste,
     * D223 lui rend sa nature : sur un écran où tout est visible, amener à la
     * cause est un défilement — ce qu'il a toujours été.
     */
    const e = code(REMISE);
    expect(e).toMatch(/setMontrerLesManques\(true\);[\s\S]{0,300}amenerAuManque\(\)/);
    expect(e).toContain("mesurer('code')");
    expect(e).toContain("mesurer('photos')");
  });
});

describe('③ la parité avec le jumeau, et c’est elle qui a tranché', () => {
  it('les deux écrans de transport emploient les MÊMES briques', () => {
    /**
     * `pickup.tsx` — même famille, même barre basse — n'a jamais eu
     * d'accordéon. *Quand on dit « c'est différent des autres », on ne corrige
     * pas l'écran montré, on COMPTE les autres* (D105).
     */
    for (const ecran of [REMISE, PRISE]) {
      const e = code(ecran);
      expect(e).toContain('<Section title=');
      expect(e).toContain('PhotoShelf');
      expect(e).not.toContain('Accordeon');
    }
  });

  it('et tous deux portent l’unique action dans la barre du bas', () => {
    for (const ecran of [REMISE, PRISE]) {
      const e = code(ecran);
      expect(e).toMatch(/styles\.barre/);
      expect(e).toMatch(/label=\{t\('submit'\)\}[\s\S]{0,120}tone="primary"/);
    }
  });
});

describe('④ D242 — le résumé du voyage a disparu, et sa fonction avec', () => {
  it('`resumeDuVoyage` n’est plus exporté — il n’avait qu’un appelant', () => {
    /**
     * *Une fonctionnalité qui survit à sa raison est une dette qui a l'air d'un
     * acquis* (D223). La fonction servait la seule ligne retirée par D242 :
     * la garder aurait laissé un module qui promet un écran qui ne l'appelle
     * plus.
     *
     * Et le refus d'origine redevient vrai : *« un compteur à côté de trois
     * lignes visibles compte ce qu'on voit déjà »* — D219 l'avait levé en
     * nommant ce qui avait changé, D242 remet la circonstance d'avant.
     */
    const module = code('src/lib/jalons.ts');
    expect(module).not.toMatch(/export function resumeDuVoyage/);
  });

  it('et aucun écran ne l’appelle plus', () => {
    for (const ecran of [REMISE, PRISE, 'src/app/deal/[id]/index.tsx']) {
      expect(code(ecran)).not.toContain('resumeDuVoyage');
    }
  });
});
