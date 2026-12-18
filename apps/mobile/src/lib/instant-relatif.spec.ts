/**
 * instant-relatif.spec.ts — l'heure d'un message (D173)
 * =====================================================
 * **Ce qui se teste ici n'est pas une soustraction, c'est une BASCULE.** Les
 * cinq formes sont faciles ; ce qui se trompe, ce sont leurs frontières — et
 * surtout celle qui n'est pas une durée mais un changement de JOUR.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { ancienneteDe } from '@/lib/boite';
import {
  cleDuResume,
  etatDeLAccordeon,
  type SignauxDuRendezVous,
  type StatutDuRendezVous,
} from '@/lib/accordeon-du-rendez-vous';
import {
  CADENCE_DE_RAFRAICHISSEMENT_MS,
  HEURE_MS,
  MINUTE_MS,
  cleDeLaForme,
  doitSeRafraichir,
  instantRelatif,
} from '@/lib/instant-relatif';
import { sansCommentaires } from '@packages/source/sans-commentaires';

/** Un repère LOCAL à midi : aucun cas ci-dessous ne se joue près de minuit par
 *  accident, et ceux qui le font le disent. */
const midi = (jour: number): Date => new Date(2026, 11, jour, 12, 0, 0, 0);

describe('① les cinq formes, et leurs frontières', () => {
  const maintenant = midi(10).getTime();
  const ilYa = (ms: number): string => new Date(maintenant - ms).toISOString();

  it('moins d’une minute : « à l’instant »', () => {
    expect(instantRelatif(ilYa(0), maintenant)).toEqual({ forme: 'a-l-instant' });
    expect(instantRelatif(ilYa(MINUTE_MS - 1), maintenant)).toEqual({ forme: 'a-l-instant' });
  });

  it('la minute PILE bascule en minutes', () => {
    expect(instantRelatif(ilYa(MINUTE_MS), maintenant)).toEqual({ forme: 'minutes', valeur: 1 });
  });

  it('les minutes se tronquent, elles ne s’arrondissent pas', () => {
    // « il y a 5 min » pour 5 min 59 s : arrondir ferait dire 6 à un message
    // qui n'a pas six minutes. On ne vieillit pas un message.
    expect(instantRelatif(ilYa(5 * MINUTE_MS + 59_000), maintenant)).toEqual({
      forme: 'minutes',
      valeur: 5,
    });
  });

  it('l’heure PILE bascule en heures', () => {
    expect(instantRelatif(ilYa(HEURE_MS), maintenant)).toEqual({ forme: 'heures', valeur: 1 });
    expect(instantRelatif(ilYa(HEURE_MS - 1), maintenant)).toEqual({
      forme: 'minutes',
      valeur: 59,
    });
  });

  it('la veille rend « hier » avec l’instant à formater', () => {
    const hier = new Date(2026, 11, 9, 14, 32, 0, 0);
    const r = instantRelatif(hier.toISOString(), maintenant);
    expect(r.forme).toBe('hier');
    expect(r).toHaveProperty('instantMs', hier.getTime());
  });

  it('avant-hier rend une date', () => {
    const r = instantRelatif(new Date(2026, 11, 8, 14, 0).toISOString(), maintenant);
    expect(r.forme).toBe('date');
  });
});

describe('② LA BASCULE EST UN CHANGEMENT DE JOUR, PAS 24 HEURES', () => {
  it('23h50 lu à 00h30 reste « il y a 40 min », et non « hier »', () => {
    /**
     * **La fiche qui justifie tout le module.** Un calcul en heures dirait
     * « hier » dès que le jour calendaire change — c'est-à-dire quarante minutes
     * après le message. L'écart commande tant qu'il est sous l'heure.
     */
    const minuitTrente = new Date(2026, 11, 10, 0, 30).getTime();
    const avantMinuit = new Date(2026, 11, 9, 23, 50).toISOString();
    expect(instantRelatif(avantMinuit, minuitTrente)).toEqual({ forme: 'minutes', valeur: 40 });
  });

  it('hier 14h00 lu ce matin 10h00 rend « hier », et non « il y a 20 h »', () => {
    // Vingt heures serait exact et illisible. C'est le JOUR qui commande dès que
    // l'écart dépasse l'heure.
    const ceMatin = new Date(2026, 11, 10, 10, 0).getTime();
    const hier = new Date(2026, 11, 9, 14, 0).toISOString();
    expect(instantRelatif(hier, ceMatin).forme).toBe('hier');
  });

  it('2h du matin lu à 23h le MÊME jour rend « il y a 21 h »', () => {
    // Même jour calendaire : les heures peuvent dépasser douze sans gêne.
    const tard = new Date(2026, 11, 10, 23, 0).getTime();
    const tot = new Date(2026, 11, 10, 2, 0).toISOString();
    expect(instantRelatif(tot, tard)).toEqual({ forme: 'heures', valeur: 21 });
  });

  it('un même écart de 25 h donne « hier » OU une « date » selon l’heure', () => {
    /**
     * **Le cas qui montre que 24 h ne veut rien dire** — et dont le premier jet
     * se trompait de calcul. J'attendais une « date » pour 25 h avant 02h00 : or
     * 25 h avant 02h00 le 10 vaut 01h00 le 9, c'est-à-dire bien la VEILLE. Pour
     * qu'un écart de 25 h remonte à deux jours, il faut que l'heure courante
     * soit antérieure à 01h00.
     *
     * *La fiche avait tort et le module raison* : l'écart seul ne permet pas de
     * prédire la forme, ce qui est exactement ce que cette fiche démontre.
     */
    const soir = new Date(2026, 11, 10, 23, 0).getTime();
    expect(instantRelatif(new Date(soir - 25 * HEURE_MS).toISOString(), soir).forme).toBe('hier');

    // 00h30 le 10, moins 25 h → 23h30 le 8 : deux jours en arrière.
    const apresMinuit = new Date(2026, 11, 10, 0, 30).getTime();
    expect(
      instantRelatif(new Date(apresMinuit - 25 * HEURE_MS).toISOString(), apresMinuit).forme
    ).toBe('date');
  });

  it('un changement de MOIS ne casse pas « hier »', () => {
    // Le jour local est comparé comme un nombre AAAAMMJJ : le 1er décembre lu
    // le 2 doit rester « hier », pas devenir une date parce que le mois change.
    const deuxDecembre = new Date(2026, 11, 2, 12, 0).getTime();
    const premierDecembre = new Date(2026, 11, 1, 14, 0).toISOString();
    expect(instantRelatif(premierDecembre, deuxDecembre).forme).toBe('hier');
  });

  it('un changement d’ANNÉE non plus', () => {
    const premierJanvier = new Date(2027, 0, 1, 12, 0).getTime();
    const trenteUnDecembre = new Date(2026, 11, 31, 14, 0).toISOString();
    expect(instantRelatif(trenteUnDecembre, premierJanvier).forme).toBe('hier');
  });
});

describe('③ ce qui ne doit JAMAIS s’afficher', () => {
  const maintenant = midi(10).getTime();

  it('un instant FUTUR rend « à l’instant », jamais un écart négatif', () => {
    /**
     * L'horloge de l'appareil peut être en avance sur le serveur de quelques
     * secondes. « il y a -3 min » serait la seule chose impossible à lire.
     * *Dans le doute, la forme qui reste vraie si l'écart est nul.*
     */
    const dansLeFutur = new Date(maintenant + 3 * MINUTE_MS).toISOString();
    expect(instantRelatif(dansLeFutur, maintenant)).toEqual({ forme: 'a-l-instant' });
  });

  it('une date ILLISIBLE rend « à l’instant », jamais NaN', () => {
    /**
     * Toute comparaison avec NaN est fausse : sans cette garde, le flot tombe
     * dans le dernier cas de la cascade sans qu'aucune condition ne l'ait
     * choisi — « il y a NaN min ». C'est le défaut trouvé TROIS fois par A224
     * (lots 3 et 4), et il est ici traité en entrée.
     */
    for (const illisible of ['', 'pas une date', '2026-13-45', 'null']) {
      expect(instantRelatif(illisible, maintenant)).toEqual({ forme: 'a-l-instant' });
    }
  });

  it('aucune forme ne rend une valeur négative ni NaN', () => {
    const cas = [0, 1, MINUTE_MS, HEURE_MS, 25 * HEURE_MS, 400 * 24 * HEURE_MS];
    for (const ecart of cas) {
      const r = instantRelatif(new Date(maintenant - ecart).toISOString(), maintenant);
      if ('valeur' in r) {
        expect(r.valeur).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(r.valeur)).toBe(true);
      }
      if ('instantMs' in r) expect(Number.isFinite(r.instantMs)).toBe(true);
    }
  });
});

describe('④ les seuils sont ceux de `ancienneteDe`, pas de nouveaux', () => {
  it('la minute et l’heure valent la même chose dans les deux modules', () => {
    /**
     * `boite.ts` sert déjà les notifications et les clés d'accès. **Inventer
     * d'autres seuils ferait écrire deux âges différents pour un même écart** —
     * le défaut de D110, payé le même jour sur les tons de versement.
     */
    expect(MINUTE_MS).toBe(60_000);
    expect(HEURE_MS).toBe(3_600_000);
    const t = new Date(2026, 11, 10, 12, 0).getTime();
    // Sur la plage commune, les deux modules comptent pareil.
    for (const minutes of [1, 5, 59]) {
      const iso = new Date(t - minutes * MINUTE_MS).toISOString();
      expect(ancienneteDe(iso, t)).toEqual({ unite: 'minute', valeur: minutes });
      expect(instantRelatif(iso, t)).toEqual({ forme: 'minutes', valeur: minutes });
    }
    for (const heures of [1, 5, 11]) {
      const iso = new Date(t - heures * HEURE_MS).toISOString();
      expect(ancienneteDe(iso, t)).toEqual({ unite: 'heure', valeur: heures });
      expect(instantRelatif(iso, t)).toEqual({ forme: 'heures', valeur: heures });
    }
  });

  it('et ce que ce module ajoute, l’autre ne sait PAS le faire', () => {
    // La raison d'être du nouveau module : « à l'instant », le calendrier, la
    // date. `ancienneteDe` rendrait « 0 minute » et « 1 jour ».
    const t = new Date(2026, 11, 10, 12, 0).getTime();
    expect(ancienneteDe(new Date(t).toISOString(), t)).toEqual({ unite: 'minute', valeur: 0 });
    expect(instantRelatif(new Date(t).toISOString(), t)).toEqual({ forme: 'a-l-instant' });
  });
});

describe('⑤ le rafraîchissement ne tourne que là où il change quelque chose', () => {
  it('les formes relatives se rafraîchissent', () => {
    expect(doitSeRafraichir('a-l-instant')).toBe(true);
    expect(doitSeRafraichir('minutes')).toBe(true);
    expect(doitSeRafraichir('heures')).toBe(true);
  });

  it('« hier » et une date ne se rafraîchissent PAS', () => {
    /**
     * Les laisser dans la boucle ferait re-rendre un fil entier de messages
     * anciens toutes les trente secondes pour rien. *Un rafraîchissement qui ne
     * change jamais rien est une dépense, pas une précaution.*
     */
    expect(doitSeRafraichir('hier')).toBe(false);
    expect(doitSeRafraichir('date')).toBe(false);
  });

  it('la cadence garde l’affichage à moins d’une minute de la vérité', () => {
    // « il y a N min » devient faux au bout d'une minute : une cadence
    // supérieure à la minute laisserait un écart visible.
    expect(CADENCE_DE_RAFRAICHISSEMENT_MS).toBeLessThanOrEqual(MINUTE_MS);
    // Et pas la seconde : soixante fois plus de rendus pour une exactitude que
    // personne ne mesure.
    expect(CADENCE_DE_RAFRAICHISSEMENT_MS).toBeGreaterThanOrEqual(10_000);
  });
});

describe('⑥ la clé i18n est calculée, donc épinglée', () => {
  it('les cinq formes ont leur clé', () => {
    const formes = ['a-l-instant', 'minutes', 'heures', 'hier', 'date'] as const;
    for (const f of formes) expect(cleDeLaForme(f)).toBe(`heure.${f}`);
    expect(new Set(formes.map(cleDeLaForme)).size).toBe(formes.length);
  });
});

describe('⑦ l’accordéon « Rendez-vous » — la décision, pas l’animation', () => {
  const faire = (
    statut: StatutDuRendezVous,
    proposePar: string,
    debut: string | null = '2026-12-12T14:00:00.000Z'
  ): SignauxDuRendezVous => ({ statut, proposePar, debutA: debut });

  it('replié quand il n’y a AUCUN rendez-vous', () => {
    const e = etatDeLAccordeon(null, 'SHIPPER', true);
    expect(e.deplieParDefaut).toBe(false);
    expect(e.resume).toBeNull();
  });

  it('replié quand le rendez-vous est déjà accepté — il n’y a rien à décider', () => {
    const e = etatDeLAccordeon(faire('ACCEPTED', 'CARRIER'), 'SHIPPER', true);
    expect(e.deplieParDefaut).toBe(false);
    expect(e.signale).toBe(false);
    // Mais le titre le RÉSUME : « Rendez-vous · confirmé · 12 déc., 14:00 ».
    expect(e.resume).toEqual({ statut: 'ACCEPTED', debutMs: new Date('2026-12-12T14:00:00.000Z').getTime() });
  });

  it('DÉPLIÉ et SIGNALÉ quand une proposition attend ma réponse', () => {
    /**
     * **La fiche qui justifie l'accordéon.** Un accordéon toujours replié
     * cacherait une proposition à accepter, et le membre ne saurait pas qu'on
     * l'attend. *Ce qui décide n'est pas l'existence d'un rendez-vous, c'est la
     * présence d'une ACTION.*
     */
    const e = etatDeLAccordeon(faire('PROPOSED', 'CARRIER'), 'SHIPPER', true);
    expect(e.deplieParDefaut).toBe(true);
    expect(e.signale).toBe(true);
  });

  it('mais PAS quand c’est MOI qui ai proposé — j’attends l’autre', () => {
    // `peutAccepter` le sait déjà : on la réutilise au lieu de recomposer la
    // condition. Une règle écrite deux fois divergera (D110).
    const e = etatDeLAccordeon(faire('PROPOSED', 'SHIPPER'), 'SHIPPER', true);
    expect(e.deplieParDefaut).toBe(false);
  });

  it('ni quand je ne peux plus écrire — un fil clos n’attend rien', () => {
    const e = etatDeLAccordeon(faire('PROPOSED', 'CARRIER'), 'SHIPPER', false);
    expect(e.deplieParDefaut).toBe(false);
  });

  it('un rendez-vous ANNULÉ ne se résume pas', () => {
    /**
     * Son titre dirait « annulé » à côté d'une date qui n'aura pas lieu : c'est
     * du bruit, pas un résumé.
     */
    expect(etatDeLAccordeon(faire('CANCELLED', 'CARRIER'), 'SHIPPER', true).resume).toBeNull();
  });

  it('une date ILLISIBLE ne met pas « NaN » dans un titre', () => {
    // A224 lot 4, trois fois : « undefined NaN » et « il y a NaN mois ».
    expect(etatDeLAccordeon(faire('ACCEPTED', 'CARRIER', 'pas une date'), 'SHIPPER', true).resume)
      .toBeNull();
  });

  it('le signal SURVIT au repli manuel', () => {
    /**
     * `signale` vaut le même que `deplieParDefaut`, et c'est une décision : le
     * membre peut replier d'un geste, et le signal doit rester — sinon replier
     * ferait disparaître l'information qu'on l'attend.
     */
    const e = etatDeLAccordeon(faire('PROPOSED', 'CARRIER'), 'SHIPPER', true);
    expect(e.signale).toBe(e.deplieParDefaut);
  });

  it('la clé du résumé est calculée, donc épinglée', () => {
    for (const s of ['PROPOSED', 'ACCEPTED', 'CANCELLED'] as const) {
      expect(cleDuResume(s)).toBe(`meetup.resume.${s}`);
    }
  });
});

describe('⑧ les deux fronts disent la MÊME chose, et le site utilise le NATIF', () => {
  const MOBILE = resolve(__dirname, '../..');
  const WEB = resolve(MOBILE, '../user-ui');
  const brut = (racine: string, c: string): string => readFileSync(join(racine, c), 'utf8');
  /** Le code sans ses commentaires — dixième fois que la leçon se paie. */
  const code = (racine: string, c: string): string =>
    sansCommentaires(brut(racine, c));

  it('les deux règles pures sont identiques, octet pour octet', () => {
    // Septième et huitième fichiers purs dupliqués du dépôt.
    expect(brut(WEB, 'src/lib/instant-relatif.ts')).toBe(
      brut(MOBILE, 'src/lib/instant-relatif.ts')
    );
    expect(brut(WEB, 'src/lib/accordeon-du-rendez-vous.ts')).toBe(
      brut(MOBILE, 'src/lib/accordeon-du-rendez-vous.ts')
    );
  });

  it('aucune des deux n’a d’import', () => {
    for (const f of ['src/lib/instant-relatif.ts', 'src/lib/accordeon-du-rendez-vous.ts']) {
      expect(code(MOBILE, f)).not.toMatch(/^\s*import /m);
    }
  });

  it('les deux fronts ont UNE horloge par fil, pas une par bulle', () => {
    /**
     * Cinquante bulles avec leur propre `setInterval` se réveilleraient à
     * cinquante instants différents, chacune provoquant son rendu. L'horloge
     * est posée sur l'ÉCRAN et descendue en propriété — la même raison qui a
     * fait choisir `useVersionDesFavoris` plutôt qu'un hook par trajet.
     */
    const mob = code(MOBILE, 'src/app/conversation/[id].tsx');
    expect(mob).toContain('useHorloge()');
    expect(mob).toContain('maintenant={maintenant}');
    // UN seul appel : si une bulle avait le sien, il y en aurait deux.
    expect(mob.match(/useHorloge\(\)/g)?.length).toBe(1);

    const web = code(WEB, 'src/components/dashboard/messages/ConversationThread.tsx');
    expect(web.match(/useHorloge\(\)/g)?.length).toBe(1);
  });

  it('l’intervalle est NETTOYÉ au démontage, des deux côtés', () => {
    // Un fil quitté ne doit pas continuer à réveiller l'application.
    for (const [racine, f] of [
      [MOBILE, 'src/hooks/use-horloge.ts'],
      [WEB, 'src/hooks/useHorloge.ts'],
    ] as const) {
      expect(code(racine, f)).toContain('clearInterval(minuteur)');
    }
  });

  it('la cadence vient de la RÈGLE, pas d’un littéral', () => {
    for (const [racine, f] of [
      [MOBILE, 'src/hooks/use-horloge.ts'],
      [WEB, 'src/hooks/useHorloge.ts'],
    ] as const) {
      const c = code(racine, f);
      expect(c).toContain('CADENCE_DE_RAFRAICHISSEMENT_MS');
      expect(c).not.toMatch(/setInterval\([^,]+,\s*\d+\)/);
    }
  });

  it('l’heure EXACTE reste accessible : appui long sur le téléphone, survol sur le site', () => {
    /**
     * **D189 — CETTE FICHE ÉPINGLAIT LA FORME DU JSX, PAS LA PROPRIÉTÉ.** Elle
     * cherchait `title={t("heure.exacte"` et a rougi quand l'infobulle du site
     * a gagné deux lignes (« Distribué à … », « Lu à … ») : la valeur devient un
     * tableau joint, donc `title={[ t("heure.exacte", …), … ]`.
     *
     * La propriété à tenir n'a pas bougé : **le survol porte l'heure exacte**.
     * On vise donc l'attribut ET la clé, sans exiger qu'ils soient collés —
     * *on vise un USAGE, jamais une orthographe*, et c'est la cinquième fois de
     * la journée que cette leçon se présente.
     */
    /**
     * **ET LA LIGNE SOUS CE COMMENTAIRE LE VIOLAIT AUSSI (D206).** Elle visait
     * le NOM du gestionnaire ; le renommer — ce qu'a fait D206 en y ajoutant le
     * signalement — l'a fait rougir sans qu'aucune propriété ait bougé.
     * Sixième fois ce mois-ci. On vise donc le geste, et le fait qu'il porte
     * l'heure exacte.
     */
    const bulleMobile = code(MOBILE, 'src/app/conversation/[id].tsx');
    const nomDuGeste = /onLongPress=\{(\w+)\}/.exec(bulleMobile)?.[1];
    expect(nomDuGeste).toBeDefined();
    const debut = bulleMobile.indexOf(`const ${nomDuGeste}`);
    expect(debut).toBeGreaterThan(-1);
    expect(bulleMobile.slice(debut, bulleMobile.indexOf('return (', debut))).toContain(
      "t('heure.exacte'"
    );
    const bulleWeb = code(WEB, 'src/components/dashboard/messages/ConversationThread.tsx');
    expect(bulleWeb).toMatch(/title=\{[\s\S]{0,200}t\("heure\.exacte"/);
  });

  it('⛔ R74 — la bulle porte désormais l’heure EXACTE, et les DEUX fronts la même', () => {
    /**
     * ⛔ **CETTE FICHE GARDAIT L'INVERSE, ET ELLE A EU RAISON DE ROUGIR.**
     *
     * Elle s'intitulait *« plus aucune heure ABSOLUE n'est affichée dans une
     * bulle »* et exigeait que les deux bulles traversent `libelleDeLInstant`.
     * C'était D173, et son argument tenait : *« 14:32 obligeait à faire la
     * soustraction soi-même »*.
     *
     * **R74 le renverse, sur décision du propriétaire, après l'avoir regardé à
     * l'écran** — iPhone physique et web le 18/12/2026. Dans un fil, on lit une
     * CHRONOLOGIE, pas une fraîcheur : c'est ce que font WhatsApp, iMessage,
     * Signal et Telegram. *Un effet d'interface ne se raisonne pas, il se
     * REGARDE* (D98).
     *
     * *Quand une règle est renversée, on retourne sa garde ; la supprimer ou la
     * laisser rougir sont les deux mauvaises réponses* — la parité des deux
     * fronts, qui est l'intérêt durable de cette fiche, est conservée.
     */
    for (const bulle of ['src/app/conversation/[id].tsx', 'src/app/direct/[id].tsx']) {
      const source = code(MOBILE, bulle);
      // L'heure exacte, en permanence, et la MÊME forme des deux côtés.
      expect(source).toMatch(/toLocaleTimeString\(tag, \{\s*hour: '2-digit',\s*minute: '2-digit',?\s*\}\)/);
      // Et plus aucune des deux ne compose un relatif dans la bulle.
      expect(source).not.toContain('libelleDeLInstant(message.creeA, maintenant');
      expect(source).not.toContain('instantRelatif(');
    }

    // Le SITE affiche la même chose, par son domicile unique.
    const bulleWeb = code(WEB, 'src/components/dashboard/messages/ConversationThread.tsx');
    const filDirectWeb = code(WEB, 'src/components/dashboard/messages/DirectThreadView.tsx');
    for (const source of [bulleWeb, filDirectWeb]) {
      expect(source).toContain('heureDuMessage(m.createdAt, locale)');
    }
    // …et il ne recompose plus le relatif dans le fil.
    expect(bulleWeb).not.toContain('libelleRelatif(');
  });

  it('le RELATIF survit là où sa question est posée : la LISTE des conversations', () => {
    /**
     * Le renversement de R74 ne supprime pas le relatif du produit : il le remet
     * à sa place. Dans une LISTE, « il y a 5 min » répond vraiment à la question
     * qu'on se pose — *lequel de ces fils vient de bouger ?* — là où dans un fil
     * elle ne se pose pas.
     *
     * *Une règle retirée d'un écran n'est pas une règle abandonnée : on dit où
     * elle vit encore, sinon le prochain lot la croira morte.*
     */
    const liste = code(WEB, 'src/components/dashboard/messages/ConversationsList.tsx');
    expect(liste).toContain('RelativeTimeFormat');
  });

  it('le SITE utilise `<details>`, l’accordéon NATIF du navigateur', () => {
    /**
     * **Et c'est tout l'intérêt** : il porte son état d'expansion aux lecteurs
     * d'écran, répond au clavier et à la recherche dans la page sans une ligne
     * de JavaScript. *Un contrôle que la plateforme fournit est utilisé, pas
     * redessiné* (D143) — et ici la plateforme en fournit un.
     */
    const web = code(WEB, 'src/components/dashboard/messages/MeetupPanel.tsx');
    expect(web).toContain('<details');
    expect(web).toContain('<summary');
    expect(web).toContain('open={accordeon.deplieParDefaut}');
  });

  it('le TÉLÉPHONE le redessine, et porte sa raison (D143)', () => {
    // iOS et Android n'ont aucun équivalent système d'un bloc repliable inline.
    const comp = brut(MOBILE, 'src/components/ui/accordeon.tsx');
    expect(comp).toMatch(/D143/);
    expect(comp).toMatch(/details/);
    // Ce qui compte pour l'accessibilité : l'état d'expansion annoncé.
    expect(comp).toContain('accessibilityState={{ expanded: deplie }}');
  });

  it('et il MASQUE son contenu sans le démonter', () => {
    /**
     * Le bloc Rendez-vous porte un formulaire : le démonter perdrait une saisie
     * en cours à chaque repli. *Un accordéon qui démonte son contenu est un
     * accordéon qui oublie.*
     */
    const comp = code(MOBILE, 'src/components/ui/accordeon.tsx');
    expect(comp).toContain("replie: { display: 'none' }");
    expect(comp).not.toMatch(/\{deplie \?\s*children\s*:\s*null\}/);
  });

  it('le site ne RECOMPOSE plus la condition d’acceptation', () => {
    // Deux copies d'une condition divergent au premier changement (D110).
    const web = code(WEB, 'src/components/dashboard/messages/MeetupPanel.tsx');
    expect(web).toContain('attendMaReponse(signaux, role, canWrite)');
    expect(web).not.toContain('current.status === "PROPOSED" && current.proposedByRole !== role');
  });

  it('les clés calculées existent dans les QUATRE dictionnaires', () => {
    /**
     * `heure.${forme}` et `meetup.resume.${statut}` sont calculées : invisibles
     * à `tsc` comme au contrôle i18n de la CI, qui compare FR et EN entre eux
     * et jamais aux usages. C'est l'angle mort de D83.
     */
    for (const racine of [MOBILE, WEB]) {
      for (const langue of ['fr', 'en']) {
        const d = JSON.parse(brut(racine, `messages/${langue}/messaging.json`)) as {
          heure: Record<string, string>;
          meetup: { resume: Record<string, string>; resumeComplet: string };
        };
        for (const f of ['a-l-instant', 'minutes', 'heures', 'hier', 'date', 'exacte']) {
          expect(d.heure[f]?.length ?? 0).toBeGreaterThan(0);
        }
        for (const s of ['PROPOSED', 'ACCEPTED', 'CANCELLED']) {
          expect(d.meetup.resume[s]?.length ?? 0).toBeGreaterThan(2);
        }
        expect(d.meetup.resumeComplet).toContain('{statut}');
        expect(d.meetup.resumeComplet).toContain('{quand}');
      }
    }
  });

  it('les gabarits portent bien leurs variables', () => {
    // Une clé `minutes` sans `{valeur}` afficherait « il y a min ».
    for (const racine of [MOBILE, WEB]) {
      const fr = JSON.parse(brut(racine, 'messages/fr/messaging.json')) as {
        heure: Record<string, string>;
      };
      expect(fr.heure.minutes).toContain('{valeur}');
      expect(fr.heure.heures).toContain('{valeur}');
      expect(fr.heure.hier).toContain('{heure}');
      expect(fr.heure.date).toContain('{date}');
      expect(fr.heure.exacte).toContain('{date}');
      expect(fr.heure.exacte).toContain('{heure}');
    }
  });
});
