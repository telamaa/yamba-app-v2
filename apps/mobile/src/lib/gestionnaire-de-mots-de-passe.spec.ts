/**
 * gestionnaire-de-mots-de-passe.spec.ts — le trousseau reconnaît l'identifiant (D167 lot 2)
 * ============================================================================================
 * **CETTE FICHE GARDE CE QU'AUCUN REGARD NE PEUT VOIR.** Un `textContentType` absent ne
 * dessine rien, ne casse rien, ne rougit nulle part : l'écran est parfait, et le trousseau
 * iCloud ne propose simplement jamais le mot de passe enregistré. Le membre le retape à la
 * main en se disant que Yamba « ne marche pas bien avec le trousseau », et personne ne saura
 * jamais pourquoi.
 *
 * *Un défaut qui ne se voit pas à l'écran demande un instrument, pas un regard* (D128).
 * Mesuré avant ce lot : `grep -rn textContentType apps/mobile/src` rendait **une** ligne sur
 * toute l'application — et c'était `oneTimeCode`, sur la saisie du code.
 *
 * ── LES DEUX MOTS QUI DÉCIDENT, ET POURQUOI ILS NE SONT PAS INTERCHANGEABLES ──────────────
 * `email` annonce « une adresse à saisir » — bon pour un formulaire de contact.
 * `username` annonce « l'IDENTIFIANT d'un compte », et c'est **ce mot seul** qui fait
 * APPARIER l'adresse au mot de passe : sans lui, pas de remplissage automatique du couple,
 * et pas de proposition d'enregistrement. Le lot 1 avait posé `emailAddress` sur l'écran de
 * connexion : juste en apparence, inopérant en pratique.
 *
 * Même distinction côté mot de passe : `password` demande celui qu'on a déjà,
 * `newPassword` fait PROPOSER un mot de passe fort. À l'inscription, `password` serait
 * l'inverse du geste.
 *
 * ── CE QUE LA FICHE NE PEUT PAS FAIRE ────────────────────────────────────────────────────
 * Elle ne vérifie pas qu'iOS remplit vraiment le champ : cela demande un appareil. Elle
 * vérifie que **les indices sont posés et cohérents**, c'est-à-dire la seule partie qui
 * dépend de nous — et la seule qui a manqué.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const ECRANS = resolve(__dirname, '..', 'app', '(auth)');
const lire = (nom: string) => readFileSync(join(ECRANS, nom), 'utf8');

/** La source SANS ses commentaires : ils citent tous `username` et `password`. */

describe("l'identifiant est annoncé comme tel, pas comme une adresse", () => {
  it.each([
    ['login.tsx', 'écran 1 de la connexion'],
    ['login-password.tsx', 'écran du mot de passe'],
    ['register.tsx', "écran d'inscription"],
  ])('%s (%s) porte username et non email', (fichier) => {
    const s = sansCommentaires(lire(fichier));
    expect(s).toContain('autoComplete="username"');
    expect(s).toContain('textContentType="username"');
    // `email` sur un champ d'identifiant est le défaut que ce lot corrige.
    expect(s).not.toContain('autoComplete="email"');
    expect(s).not.toContain('textContentType="emailAddress"');
  });
});

describe('un mot de passe à SAISIR et un mot de passe à CRÉER ne portent pas le même indice', () => {
  it('la connexion demande celui qu’on a', () => {
    const s = sansCommentaires(lire('login-password.tsx'));
    expect(s).toContain('autoComplete="current-password"');
    expect(s).toContain('textContentType="password"');
    expect(s).not.toContain('textContentType="newPassword"');
  });

  it.each([['register.tsx'], ['password-reset.tsx']])('%s fait PROPOSER un mot de passe fort', (fichier) => {
    const s = sansCommentaires(lire(fichier));
    expect(s).toContain('autoComplete="new-password"');
    expect(s).toContain('textContentType="newPassword"');
    expect(s).not.toContain('textContentType="password"');
  });
});

describe("l'adresse de l'écran mot de passe est un CHAMP, et non un texte", () => {
  /**
   * **Le défaut que ce lot corrige, et il est invisible.** L'adresse arrivant de l'écran
   * précédent était rendue dans une puce (`<Text>` + lien « Modifier »). Lisible — et
   * **inutilisable** : le trousseau a besoin d'un CHAMP identifiant dans le même
   * formulaire pour apparier le couple. *Une adresse affichée n'est pas une adresse
   * saisie.*
   */
  const s = sansCommentaires(lire('login-password.tsx'));

  it('plus de puce, plus de « Modifier » : le champ est modifiable sur place', () => {
    expect(s).not.toContain('emailChip');
    expect(s).not.toContain("t('login.changeEmail')");
    expect(s).toContain("<FieldLabel>{t('login.emailLabel')}</FieldLabel>");
    expect(s).toContain('<AuthTextField');
  });

  it('le champ est pré-rempli, et le curseur va au mot de passe', () => {
    // L'adresse est connue : le membre n'a rien à y faire, mais tout à corriger s'il veut.
    expect(s).toMatch(/useState\(lockedEmail \?\? ''\)/);
    expect(s).toContain('autoFocus={lockedEmail !== null}');
  });

  it('et la clé i18n morte a quitté les quatre dictionnaires', () => {
    for (const front of ['../..', '../../../user-ui']) {
      for (const locale of ['fr', 'en']) {
        const dico = JSON.parse(
          readFileSync(resolve(__dirname, front, 'messages', locale, 'auth.json'), 'utf8')
        ) as { login: Record<string, unknown>; otp: Record<string, unknown> };
        expect(Object.keys(dico.login)).not.toContain('changeEmail');
        // Mais `otp.changeEmail` SURVIT : c'est une autre clé, sur les écrans de code,
        // et c'est elle qui porte le garde-fou déplacé par le lot 1.
        expect(Object.keys(dico.otp)).toContain('changeEmail');
      }
    }
  });
});

describe('le balayage couvre TOUS les écrans d’auth, pas ceux qu’on a pensé à citer', () => {
  /**
   * *Une fiche qui nomme ses fichiers garde ceux qu'elle nomme.* Celle-ci va lire le
   * dossier : un septième écran d'auth qui porterait un champ de mot de passe sans indice
   * la ferait rougir, même si personne ne pense à l'ajouter ici.
   */
  const ecrans = readdirSync(ECRANS).filter((f) => f.endsWith('.tsx') && f !== '_layout.tsx');

  it('le dossier a bien été lu', () => {
    expect(ecrans.length).toBeGreaterThanOrEqual(8);
  });

  it.each(ecrans.map((f) => [f] as const))('%s : tout champ de mot de passe porte son indice iOS', (fichier) => {
    const s = sansCommentaires(lire(fichier));
    if (!s.includes('<PasswordInput')) return;
    expect(s).toMatch(/textContentType="(password|newPassword)"/);
  });
});
