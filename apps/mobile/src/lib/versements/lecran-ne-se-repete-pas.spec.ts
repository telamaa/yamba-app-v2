import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { sansCommentaires } from '@packages/source/sans-commentaires';

/**
 * lecran-ne-se-repete-pas.spec.ts — CE QUE 4 838 FICHES N'AVAIENT PAS VU (R77.7).
 * ================================================================================
 * **Née d'une capture, et c'est tout son sujet.** Le 19/12 à 03:20, l'écran
 * refondu a été ouvert pour la première fois. Trois défauts y sautaient aux
 * yeux — et **la batterie était verte** :
 *
 *   ① le paragraphe juridique s'affichait **DEUX fois** (accordéon + pied) ;
 *   ② deux pavés de quatre lignes repoussaient le montant « À recevoir » en
 *      troisième position, **sous la ligne de flottaison** ;
 *   ③ « Voir mon compte et mes virements » doublait « Modifier chez Stripe ».
 *
 * **Les trois sont de la même famille : j'ai AJOUTÉ sans RETIRER.** Une refonte
 * qui superpose n'est pas une refonte, c'est un empilement — et *le harnais ne
 * rend aucun composant* (A223), donc rien ne pouvait le dire. *Un écran se
 * regarde ; une fiche ne remplace pas un œil* (D98, D107).
 *
 * ── CE QUE CETTE FICHE PEUT, ET CE QU'ELLE NE PEUT PAS ─────────────────────
 * Elle ne juge **ni la hiérarchie ni la densité** : cela se voit. Elle attrape
 * la seule chose qu'un texte peut dire — **une répétition** : un même message
 * rendu deux fois, deux gestes identiques, un pavé que rien ne conditionne.
 * *Ce qu'une garde peut attraper, elle doit l'attraper* (D126) — et le reste
 * reste une affaire de recette.
 */

const ECRAN = resolve(__dirname, '../../app/versements.tsx');
const code = () => sansCommentaires(readFileSync(ECRAN, 'utf8'));

/** Combien de fois l'écran RÉCLAME un message donné. */
function appels(cle: string): number {
  // `t('x')` et `t("x")` — on compte l'APPEL, pas la mention.
  const motif = new RegExp(`t\\(\\s*['"\`]${cle.replace('.', '\\.')}['"\`]`, 'g');
  return (code().match(motif) ?? []).length;
}

describe('⛔ l’écran ne dit pas deux fois la même chose', () => {
  it('le balayage lit bien l’écran — sinon tout le reste est vert pour rien', () => {
    expect(code().length).toBeGreaterThan(5_000);
    expect(code()).toContain('compteBancaire.titre');
  });

  it('⛔ le paragraphe juridique est rendu UNE SEULE fois', () => {
    // Vu à l'écran : deux fois. *Je l'avais déplacé sans retirer l'original.*
    expect(appels('aQuoiCaSert')).toBe(1);
    expect(appels('sousTitre')).toBe(1);
  });

  it('⛔ le tableau de bord hébergé n’a qu’UN point d’entrée', () => {
    // Vu à l'écran : « Modifier chez Stripe » dans la carte bancaire, ET
    // « Voir mon compte et mes virements » tout en bas. *Deux portes vers le
    // même geste, à deux écrans de distance l'une de l'autre.*
    const entrees = appels('gestes.tableauDeBord') + appels('compteBancaire.ouvrirChezStripe');
    expect(entrees).toBe(1);
  });

  it('⛔ le pavé d’état est CONDITIONNÉ — il ne s’affiche pas quand tout va bien', () => {
    /**
     * *Un état qui n'appelle aucun geste n'a pas besoin d'un pavé de quatre
     * lignes en haut de l'écran.* La spécification le demandait mot pour mot :
     * « éviter les gros bandeaux de statut ».
     */
    const net = code();
    const avant = net.indexOf('{!actif ? (');
    const carte = net.indexOf('etats.${cle}.titre');
    expect(avant).toBeGreaterThan(0);
    expect(avant).toBeLessThan(carte);
  });

  it('⛔ le rythme des virements n’a QU’UN domicile, et c’est le bon', () => {
    /**
     * Il occupait un pavé permanent en haut (R77.7), puis l'accordéon du
     * calendrier. **R77.26 le déménage une dernière fois** : il répond à la
     * question que pose « aucun virement en cours » — *« alors quand ? »* —
     * et vit donc dans l'accordéon « Virement bancaire ».
     *
     * ⛔ **Ce qui compte n'est pas OÙ il est, c'est qu'il n'y soit qu'UNE
     * fois.** Le laisser aussi dans le calendrier ne se verrait pas tant que
     * celui-ci est masqué (R77.18), et se verrait le jour où il revient :
     * *une duplication qu'un drapeau cache n'est pas évitée, elle est
     * différée.*
     */
    const net = code();
    expect((net.match(/t\('calendrier\.battement'/g) ?? []).length).toBe(1);
    // Et il est dans le bloc « Virement bancaire », pas dans le calendrier.
    const bloc = net.indexOf("actifs.length === 0 ? (");
    const calendrier = net.indexOf('calendrierDesVirements.titre');
    const rythme = net.indexOf("t('calendrier.battement'");
    expect(bloc).toBeGreaterThan(0);
    expect(rythme).toBeGreaterThan(bloc);
    expect(rythme).toBeLessThan(calendrier);
  });

  it('⛔ la carte bancaire n’utilise PLUS une rangée à une seule ligne', () => {
    /**
     * `RangeeDeReglage` pose `numberOfLines={1}` des DEUX côtés ; les phrases
     * de `banque.json` font 40 à 90 caractères. C'est la cause du « Aucun… »
     * de la capture du 18/12 — et du « I.. » de celle du 19, après que j'eus
     * **échangé les deux fentes** au lieu de changer de composant. *Changer de
     * côté ne répare pas une fente trop courte.*
     */
    const net = code();
    const carte = net.slice(net.indexOf("compteBancaire.titre"), net.indexOf("infos.titre"));
    expect(carte).not.toContain('RangeeDeReglage');
    expect(carte).toContain('compteBancaire.masque');
  });
});
