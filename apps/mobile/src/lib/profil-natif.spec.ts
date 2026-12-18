/**
 * profil-natif.spec.ts — l'écran Profil du téléphone (D178 lot 2b)
 * =================================================================
 * Deux régimes dans ce fichier, et la distinction compte :
 *
 * ① **Le COMPORTEMENT de `envoiDuLieu` et du brouillon** — des règles pures,
 *    éprouvées en les exécutant. C'est là que vit la décision « le lieu est un
 *    tout », côté client, et c'est elle qui évite d'envoyer au serveur une
 *    question dont on connaît la réponse.
 *
 * ② **La LECTURE de l'écran** — le harnais ne rend aucun composant (A223), donc
 *    ce qui concerne le branchement se lit dans le source. Ce n'est pas un pis
 *    aller : *ce qu'on garde ainsi est l'exhaustivité d'un câblage*, qui ne vit
 *    nulle part ailleurs.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  deposerLaVille,
  deposerLePays,
  envoiDuLieu,
  oublierLeBrouillonDuProfil,
  ramasserLeLieu,
} from '@/lib/profil-brouillon';
import { modulesInscrits } from '@/lib/nettoyage-de-session';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const brut = (c: string): string => readFileSync(join(MOBILE, c), 'utf8');
const code = (c: string): string =>
  sansCommentaires(brut(c));

const ECRAN = 'src/app/profil/index.tsx';
const CHOIX = 'src/app/profil/lieu.tsx';

beforeEach(() => oublierLeBrouillonDuProfil());

describe('① le lieu est un TOUT, et le client le dit avant le serveur', () => {
  const serveurVide = { countryCode: null, city: null };
  const forme = (codePays: string, ville: string) => ({
    codePays,
    pays: 'France',
    ville,
    placeId: 'p1',
  });

  it('un pays et une ville partent ensemble', () => {
    expect(envoiDuLieu(forme('FR', 'Paris'), serveurVide)).toEqual({
      countryCode: 'FR',
      country: 'France',
      city: 'Paris',
      cityPlaceId: 'p1',
    });
  });

  it('un pays SANS ville est « incomplet » — on ne le poste pas pour se faire refuser', () => {
    expect(envoiDuLieu(forme('FR', ''), serveurVide)).toBe('incomplet');
  });

  it('une ville SANS pays aussi', () => {
    expect(envoiDuLieu(forme('', 'Paris'), serveurVide)).toBe('incomplet');
  });

  it('les deux vides EFFACENT le lieu, quand le serveur en avait un', () => {
    expect(envoiDuLieu(forme('', ''), { countryCode: 'FR', city: 'Paris' })).toEqual({
      countryCode: null,
    });
  });

  it('rien n’a changé → rien n’est envoyé, et c’est le piège inverse', () => {
    /**
     * Enregistrer son prénom ne doit pas effacer un lieu qu'on n'a pas touché.
     * C'est le défaut symétrique de l'oubli, et le plus silencieux des deux.
     */
    expect(envoiDuLieu(forme('FR', 'Paris'), { countryCode: 'FR', city: 'Paris' })).toBeNull();
  });

  it('la casse et les espaces ne font pas un changement', () => {
    expect(envoiDuLieu(forme('fr', '  Paris '), { countryCode: 'FR', city: 'Paris' })).toBeNull();
  });

  it('le code est normalisé en MAJUSCULES, comme le reste du dépôt', () => {
    const envoi = envoiDuLieu(forme('cg', 'Pointe-Noire'), serveurVide);
    expect(envoi).toMatchObject({ countryCode: 'CG' });
  });

  it('un nom de pays vide devient `null`, pas une chaîne vide', () => {
    // Le nom du pays est un REPLI d'affichage : `countryName(code)` sait le
    // retraduire. Une chaîne vide stockée mentirait sur sa présence.
    const envoi = envoiDuLieu({ codePays: 'PT', pays: '  ', ville: 'Lisboa', placeId: '' }, serveurVide);
    expect(envoi).toMatchObject({ country: null, cityPlaceId: null });
  });
});

describe('② le brouillon transporte un choix, UNE fois', () => {
  it('le dépôt se ramasse puis disparaît', () => {
    deposerLePays('France', 'FR');
    expect(ramasserLeLieu()).toMatchObject({ pays: 'France', codePays: 'FR' });
    // Deuxième lecture : plus rien. Sinon l'écran réappliquerait le même choix
    // à chaque reprise de focus.
    expect(ramasserLeLieu()).toBeNull();
  });

  it('choisir un PAYS invalide la ville', () => {
    deposerLaVille('Paris', 'p1');
    deposerLePays('Portugal', 'PT');
    expect(ramasserLeLieu()).toMatchObject({ codePays: 'PT', ville: '', placeId: '' });
  });

  it('choisir une ville garde le pays déjà déposé', () => {
    deposerLePays('Congo-Brazzaville', 'CG');
    deposerLaVille('Pointe-Noire', 'p9');
    expect(ramasserLeLieu()).toMatchObject({ codePays: 'CG', ville: 'Pointe-Noire', placeId: 'p9' });
  });

  it('un pays SANS code (saisie libre) se dépose quand même, et l’écran dira « incomplet »', () => {
    /**
     * Une saisie libre n'a pas de `placeId`, donc pas de code ISO — et le code
     * est la SOURCE du lieu. On ne jette pas la saisie : on la laisse remonter,
     * et la règle d'envoi refuse. *Un refus expliqué vaut mieux qu'une frappe
     * avalée.*
     */
    deposerLePays('Wakanda', '');
    expect(ramasserLeLieu()).toMatchObject({ pays: 'Wakanda', codePays: '' });
  });

  it('et il part avec la session : un lieu de vie est une donnée personnelle', () => {
    expect(modulesInscrits()).toContain('profil-brouillon');
    deposerLePays('France', 'FR');
    oublierLeBrouillonDuProfil();
    expect(ramasserLeLieu()).toBeNull();
  });
});

describe('③ l’écran est branché, et il l’est par le bon bout', () => {
  it('la ville ne s’ouvre qu’avec un pays, et elle le DIT', () => {
    // A209 : un contrôle fermé que rien n'explique est un cul-de-sac.
    const s = code(ECRAN);
    expect(s).toContain("t('champs.paysDabord')");
    expect(s).toMatch(/forme\.codePays\.length === 2[\s\S]{0,400}champ: 'ville'/);
  });

  it('le pays choisi RESTREINT la ville, en traversant la route', () => {
    expect(code(ECRAN)).toContain('pays: forme.codePays');
    expect(code(CHOIX)).toContain("pays={cible === 'ville' ? (pays ?? null) : null}");
  });

  it('et un lieu de vie n’est jamais un aéroport', () => {
    expect(code(CHOIX)).toContain("genre={cible === 'ville' ? 'villes' : 'pays'}");
  });

  it('l’écran relit AU FOCUS, parce que le choix du lieu est poussé par-dessus', () => {
    /**
     * Un écran poussé par-dessus celui-ci ne provoque pas de montage au retour :
     * `useEffect` ne suffirait pas. C'est la leçon de la recette du 03/12
     * (`favorites.tsx`), et c'est aussi ce qui ramasse le dépôt.
     */
    const s = code(ECRAN);
    expect(s).toContain('useFocusEffect');
    expect(s).toContain('ramasserLeLieu()');
  });

  it('un dépôt n’est JAMAIS écrasé par une relecture du serveur', () => {
    /**
     * Le défaut qu'il faut éviter : revenir du choix de ville, et voir l'écran
     * recharger le profil — donc perdre le choix qu'on vient de faire. Le
     * `return` après l'application du dépôt est la garantie, et il est
     * vérifiable : la lecture serveur vient APRÈS lui.
     */
    const s = code(ECRAN);
    const effet = s.slice(s.indexOf('useFocusEffect'), s.indexOf('const enregistrer'));
    const posDepot = effet.indexOf('ramasserLeLieu()');
    const posRetour = effet.indexOf('return;', posDepot);
    const posLecture = effet.indexOf('lireMonProfil()');
    expect(posDepot).toBeGreaterThan(-1);
    expect(posRetour).toBeGreaterThan(posDepot);
    expect(posLecture).toBeGreaterThan(posRetour);
  });

  it('le libellé des champs reste VISIBLE pendant la frappe', () => {
    /**
     * Un indice (`placeholder`) disparaît au premier caractère : le membre qui
     * relit son formulaire ne sait plus ce qu'il a tapé. Le libellé est donc un
     * texte à part, et il sert aussi de nom accessible.
     *
     * **D274 — LA RÈGLE A DÉMÉNAGÉ, ET LA FICHE SUIT.** Le champ vivait dans cet
     * écran ; le parcours « Devenir Voyageur » en avait besoin du même, donc il
     * est devenu `components/reglages/champ-de-saisie.tsx`. *Une fiche qui
     * continue de chercher la règle à son ancienne adresse devient verte pour la
     * pire des raisons* — ici elle est devenue ROUGE, ce qui est le bon sens de
     * l'échec, et c'est elle qui a rappelé que l'extraction n'était pas finie.
     */
    const champ = code('src/components/reglages/champ-de-saisie.tsx');
    // Le libellé est annoncé, et la FAUTE s'y ajoute quand il y en a une : un
    // lecteur d'écran qui dit « Bio » sans dire qu'elle est trop courte laisse
    // son lecteur deviner.
    expect(champ).toContain('accessibilityLabel={faute === undefined ? libelle :');
    // Et il est rendu comme un TEXTE à part, pas comme un `placeholder`.
    expect(champ).toMatch(/<ThemedText[\s\S]{0,120}\{libelle\}/);

    // L'écran, lui, ne redéclare plus de champ : il consomme le composant.
    const s = code(ECRAN);
    expect(s).toContain("from '@/components/reglages/champ-de-saisie'");
    expect(s).toContain('<ChampDeSaisie');
    expect(s).not.toMatch(/function ChampTexte\(/);
  });

  it('retirer sa photo DEMANDE confirmation, et c’est cohérent avec D175', () => {
    // Un geste réversible s'annule, un geste irréversible se confirme : le
    // fichier part de chez le prestataire, aucune fenêtre ne le défait.
    const s = code(ECRAN);
    expect(s).toContain("t('photo.retirerTitre')");
    expect(s).toContain("style: 'destructive'");
  });

  it('l’écran n’invente AUCUNE couleur hors du design system', () => {
    /**
     * Le thème du mobile n'a pas de couleur de danger. En ajouter une ici en
     * ferait la septième, hors du système — et un message d'erreur qui ne se lit
     * qu'à sa couleur est déjà un défaut d'accessibilité.
     */
    const s = code(ECRAN);
    expect(s).not.toMatch(/#[0-9a-fA-F]{6}/);
    expect(s).toContain('accessibilityLiveRegion');
  });

  it('et le plafond de la photo est celui du SITE, lu depuis sa constante', () => {
    const s = code(ECRAN);
    expect(s).toContain('AVATAR_MAX_MB');
    expect(s).not.toMatch(/\b2 ?Mo\b/);
  });
});

describe('④ l’en-tête des Réglages mène au Profil, plus à la fiche publique', () => {
  it('la carte pousse `/profil`, et sans condition de slug', () => {
    /**
     * Elle menait à `/user/{slug}` *et n'était même pas tapable sans slug* —
     * donc muette pour un membre sans profil public. L'écran Profil est
     * atteignable dans tous les cas.
     */
    const s = code('src/app/parametres.tsx');
    expect(s).toContain("router.push('/profil')");
    expect(s).not.toContain('router.push(`/user/${slug}`)');
  });

  it('et c’est le Profil qui offre « voir ce que les autres voient »', () => {
    expect(code(ECRAN)).toContain("router.push(`/user/${profil.publicSlug}`)");
  });

  it('la route est DÉCLARÉE dans la pile', () => {
    // D149 : une route absente de cette liste n'hérite d'aucune option, et
    // Metro ne le dit qu'en avertissement — que personne ne lit.
    expect(code('src/app/_layout.tsx')).toContain('<Stack.Screen name="profil" />');
  });
});
