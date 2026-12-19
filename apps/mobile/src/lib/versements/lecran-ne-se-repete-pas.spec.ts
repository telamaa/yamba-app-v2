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

  it('⛔ le rythme des virements vit DANS l’accordéon du calendrier', () => {
    // Il occupait un pavé permanent en haut. *Un bloc qui répond à une question
    // qu'on se pose une fois ne reste pas affiché à chaque visite.*
    const net = code();
    const accordeon = net.indexOf("calendrierDesVirements.titre");
    const rythme = net.indexOf("t('calendrier.battement'");
    expect(accordeon).toBeGreaterThan(0);
    expect(rythme).toBeGreaterThan(accordeon);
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
