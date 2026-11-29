/**
 * partage-du-suivi.spec.ts — l'Expéditeur partage le suivi DEPUIS l'app (D137).
 * ==============================================================================
 * Ce que ces fiches tiennent :
 *   ① l'hôte ne se devine JAMAIS côté client : l'app lit `url`, servie absolue,
 *     et aucun fichier du mobile ne porte l'adresse du site ;
 *   ② le droit de partager est LU du serveur (`canShareTracking`), jamais déduit
 *     d'un statut — le site le déduisait, plus étroitement que le serveur ;
 *   ③ le geste est NATIF : une feuille de partage, pas les trois boutons du web
 *     (copier le widget de l'autre front au lieu du contrat est la faute D101) ;
 *   ④ le message dit la même chose des deux côtés — mêmes variables, et la
 *     parité se lit avec `readFileSync`, jamais par un import (D93) ;
 *   ⑤ les textes existent dans les deux langues et ne sont pas recopiés ;
 *   ⑥ D137 4A — la consigne du code cesse de se contredire sur CE front aussi,
 *     et aucun des deux ne présume le genre du destinataire.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const MOBILE = resolve(__dirname, '../..');
const DEPOT = resolve(MOBILE, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const lireAuDepot = (chemin: string) => readFileSync(join(DEPOT, chemin), 'utf8');

const dicoMobile = (langue: 'fr' | 'en') =>
  JSON.parse(lire(`messages/${langue}/shipment.json`)) as Record<string, Record<string, string>>;
/** Le dictionnaire du SITE, LU (D93 : un import traverserait une frontière de projet). */
const dicoSite = (langue: 'fr' | 'en') =>
  JSON.parse(lireAuDepot(`apps/user-ui/messages/${langue}/bookingTracker.json`)) as Record<string, any>;

const variables = (gabarit: string) => [...gabarit.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const API = () => lire('src/lib/api/tracking-link.api.ts');
const ECRAN = () => lire('src/app/shipment/[id]/index.tsx');
/**
 * La TRANCHE du bloc de partage du suivi, et elle seule. L'écran fait 1 500
 * lignes et porte d'autres URL (photos ImageKit) : viser le fichier entier
 * donnerait des faux positifs, et un faux positif dans un balayage coûte
 * autant qu'un trou parce qu'on finit par le désactiver (D110, dixième fois ce
 * mois-ci).
 */
const BLOC = () => {
  const code = ECRAN();
  const debut = code.indexOf('trackingLink.title');
  const fin = code.indexOf('trackingLink.failed');
  expect(debut).toBeGreaterThan(0);
  expect(fin).toBeGreaterThan(debut); // sinon la tranche est vide et tout passe (D98)
  return code.slice(debut, fin);
};

describe('D137 ① — l’hôte est un fait du serveur, pas une devinette du client', () => {
  it('l’app lit `url`, absolue', () => {
    expect(API()).toContain('url: string');
    expect(API()).toContain('url: reponse.url');
  });

  it('elle ne recompose JAMAIS le lien depuis `path`', () => {
    // C'est la seule façon de se tromper ici : prendre le chemin et y coller
    // un hôte. Le site le faisait avec `window.location.origin` — juste par
    // accident, et faux dès qu'il tourne en local.
    const api = API();
    expect(api).not.toMatch(/\$\{[^}]*\}\$\{?reponse\.path/);
    expect(api).not.toContain('+ reponse.path');
  });

  it('aucun fichier du mobile ne porte l’adresse du site', () => {
    // Graver l'hôte dans le binaire serait une seconde source de vérité, figée
    // à la compilation : incorrigible sans une nouvelle version sur les stores.
    for (const fichier of ['src/lib/api/tracking-link.api.ts', 'src/app/shipment/[id]/index.tsx']) {
      const code = lire(fichier);
      expect(code).not.toMatch(/EXPO_PUBLIC_(SITE|WEB|APP)_URL/);
      expect(code).not.toMatch(/https?:\/\/[^\s'"`]*yamba\.(com|app)/);
    }
  });

  it('et le chemin public reste au serveur : l’app ne connaît pas `/track/`', () => {
    expect(API()).not.toContain("'/track/");
    expect(BLOC()).not.toContain('/track/');
  });
});

describe('D137 ② — le droit de partager est servi, jamais déduit', () => {
  it('le DTO le déclare', () => {
    expect(lire('src/lib/api/shipment.api.ts')).toContain('canShareTracking?: boolean');
  });

  it('l’écran LIT le drapeau, il ne lit pas le statut pour décider', () => {
    expect(BLOC() || ECRAN()).toBeTruthy();
    expect(ECRAN()).toContain('shipment.canShareTracking ?');
  });

  it('aucune liste de statuts partageables n’a été recopiée dans l’app', () => {
    // La règle vit dans deal-service (`TRACKING_ISSUABLE_STATUSES`) et garde
    // l'endpoint. Une copie cliente serait la troisième réponse à une question
    // qui n'en a qu'une.
    const code = ECRAN();
    expect(code).not.toContain('TRACKING_ISSUABLE');
    expect(code).not.toMatch(/canShareTracking\s*=\s*\[/);
  });

  it('et la règle serveur est bien celle que le drapeau suit', () => {
    const regle = lireAuDepot('apps/deal-service/src/lib/tracking-link.rules.ts');
    expect(regle).toContain('TRACKING_ISSUABLE_STATUSES');
    const mapper = lireAuDepot('apps/deal-service/src/services/booking-view.mapper.ts');
    expect(mapper).toContain('canShareTracking: canIssueTrackingLink(booking.status)');
  });
});

describe('D137 ③ — un seul geste, et il est natif', () => {
  it('la feuille de partage du système, comme pour le code juste au-dessus', () => {
    const code = ECRAN();
    expect(code).toContain('Share.share');
    expect(code).toContain("t('trackingLink.message'");
  });

  it('les trois boutons du site ne sont PAS recopiés', () => {
    const bloc = BLOC();
    for (const widget of ['wa.me', 'whatsapp', 'sms:', 'Clipboard', 'setStringAsync']) {
      expect(bloc.toLowerCase()).not.toContain(widget.toLowerCase());
    }
  });

  it('le numéro du destinataire est servi et volontairement NON lu', () => {
    // Non-usage assumé (D137 3A) : viser WhatsApp demanderait de déclarer un
    // schéma tiers dans le binaire et échouerait pour qui ne l'a pas installé.
    // Après six lots sur des champs qui meurent avant l'écran, un champ servi
    // et non utilisé se DIT, il ne se tait pas.
    const api = API();
    expect(api).toContain('recipientPhoneE164');
    expect(api).toContain('volontairement non lu');
    expect(api).not.toContain('phone: reponse.recipientPhoneE164');
  });

  it('l’échec de création se dit sous le geste', () => {
    // Un geste muet laisse croire que le partage a eu lieu.
    const code = ECRAN();
    expect(code).toContain('setTrackingError(true)');
    expect(code).toContain("t('trackingLink.failed')");
  });
});

describe('D137 ④ — le message dit la même chose des deux côtés', () => {
  const langues: ('fr' | 'en')[] = ['fr', 'en'];

  it.each(langues)('%s : mêmes variables que le gabarit du site', (langue) => {
    const natif = dicoMobile(langue).trackingLink.message;
    const web = dicoSite(langue).trackingLink.messageTemplate as string;
    expect(variables(natif)).toEqual(variables(web));
    expect(variables(natif)).toEqual(['carrierFirstName', 'recipientFirstName', 'url']);
  });

  it.each(langues)('%s : le titre et le sous-titre sont ceux du site', (langue) => {
    // Régime ① des fiches (D126) : ces phrases ont une source unique côté
    // produit, les deux fronts doivent les porter à l'identique.
    const natif = dicoMobile(langue).trackingLink;
    const web = dicoSite(langue).trackingLink;
    expect(natif.title).toBe(web.title);
    expect(natif.subtitle).toBe(web.subtitle);
  });

  it('le sous-titre promet exactement ce que la page publique montre', () => {
    // D69 : jamais l'adresse, le numéro, le code, les photos ni les montants.
    expect(dicoMobile('fr').trackingLink.subtitle).toMatch(/sans ton adresse ni le code/);
    expect(dicoMobile('en').trackingLink.subtitle).toMatch(/without your address or the code/);
  });

  it('les deux langues ne sont pas la même chaîne', () => {
    // Le contrôle i18n de la CI compare FR et EN ENTRE EUX : une chaîne
    // française recopiée en anglais lui est invisible.
    const fr = dicoMobile('fr').trackingLink;
    const en = dicoMobile('en').trackingLink;
    for (const cle of ['title', 'subtitle', 'action', 'message', 'failed']) {
      expect(en[cle]).not.toBe(fr[cle]);
    }
  });
});

describe('D137 ⑥ — la consigne du code cesse de se contredire, sur ce front aussi', () => {
  it('elle ne dit plus « garde-le confidentiel » au-dessus d’un geste qui l’envoie', () => {
    // D135 2B l'a corrigée sur le site ; le téléphone portait encore la phrase
    // d'origine, mot pour mot. Quatrième fois ce mois-ci qu'une correction
    // d'écran oublie sa copie (D97, A224 lots 3 et 4).
    for (const langue of ['fr', 'en'] as const) {
      const hint = dicoMobile(langue).code.hint;
      expect(hint).not.toMatch(/confidentiel|confidential/i);
      expect(hint).toMatch(/\{recipientFirstName\}/);
      expect(hint).toMatch(/\{carrierFirstName\}/);
    }
  });

  it('elle dit le risque RÉEL : au destinataire, jamais au Voyageur', () => {
    expect(dicoMobile('fr').code.hint).toMatch(/jamais à \{carrierFirstName\}/);
    expect(dicoMobile('en').code.hint).toMatch(/never to \{carrierFirstName\}/);
  });

  it('et c’est la phrase du site, mot pour mot', () => {
    for (const langue of ['fr', 'en'] as const) {
      expect(dicoMobile(langue).code.hint).toBe(dicoSite(langue).pickedUp.code.confidentialHint);
    }
  });

  it('aucun des deux fronts ne présume le genre du destinataire', () => {
    // La phrase du site disait « c'est ELLE qui le lui remettra ». On ne
    // propage pas une présomption à un second front : elle devient neutre des
    // deux côtés.
    for (const langue of ['fr', 'en'] as const) {
      const phrase = dicoSite(langue).pickedUp.code.confidentialHint as string;
      expect(phrase).not.toMatch(/\bc'est elle\b|\bshe is\b|\bhe is\b|\bc'est lui\b/i);
    }
  });
});
