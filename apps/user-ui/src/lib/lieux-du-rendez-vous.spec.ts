/**
 * lieux-du-rendez-vous.spec.ts — R41.5 : un rendez-vous se PREND, il ne se devine pas.
 * ====================================================================================
 * **R41.5 était, pour l'essentiel, DÉJÀ FAIT** — et c'est la sixième demande de
 * R41 dans ce cas. Les deux fronts montrent **tous** les lieux de dépôt et de
 * retrait, laissent l'Expéditeur choisir, et gèrent les trois états (plusieurs /
 * un seul / aucun). La **confidentialité** l'était aussi, et depuis plus
 * longtemps : D232 sert le **nom** avant acceptation et la **précision** après,
 * côté serveur.
 *
 * ── CE QUI NE L'ÉTAIT PAS, ET C'EST PRÉCIS ─────────────────────────────────
 * Le site **pré-sélectionnait le premier lieu** quand il y en avait plusieurs,
 * avec son motif écrit (« plusieurs = le premier, modifiable »). Le natif, lui,
 * exigeait le choix. Deux conséquences :
 *
 * ① *Un rendez-vous pré-choisi est un rendez-vous que personne n'a pris* :
 * l'Expéditeur traversait l'étape sans regarder, et le Voyageur attendait à un
 * endroit que personne n'avait considéré.
 *
 * ② **Cela rendait la validation du site inatteignable** : `booking.config.ts`
 * refuse de continuer quand `pickupOptions.length > 1 && !pickupLocationId` —
 * une règle écrite, correcte, **que la pré-sélection empêchait de se
 * déclencher**. *Une validation qui ne peut jamais échouer n'est pas une
 * validation : c'est un commentaire.*
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const lire = (c: string) => readFileSync(resolve(RACINE, c), "utf8");

const SITE_ETAT = "apps/user-ui/src/components/booking/booking.state.ts";
const SITE_VALIDATION = "apps/user-ui/src/components/booking/booking.config.ts";
const SITE_ECRAN = "apps/user-ui/src/components/booking/MeetingPoints.tsx";
const NATIF_ETAT = "apps/mobile/src/lib/booking-draft.ts";
const NATIF_ECRAN = "apps/mobile/src/app/booking/places.tsx";

describe("① un seul lieu est pré-sélectionné, plusieurs ne le sont pas", () => {
  it("le site ne pré-sélectionne QUE s'il y a exactement un lieu", () => {
    const src = sansCommentaires(lire(SITE_ETAT));
    expect(src).toMatch(/pickupOptions\.length === 1 \? trip\.pickupOptions\[0\]\.id : null/);
    expect(src).toMatch(/deliveryOptions\.length === 1 \? trip\.deliveryOptions\[0\]\.id : null/);
  });

  it("le natif fait la même chose, et le faisait déjà", () => {
    const src = sansCommentaires(lire(NATIF_ETAT));
    expect(src).toMatch(/pickupLocations\.length === 1 \? 0 : null/);
    expect(src).toMatch(/deliveryLocations\.length === 1 \? 0 : null/);
  });

  /**
   * **LA FICHE QUI COMPTE** : sans la correction, cette validation ne pouvait
   * jamais se déclencher. Elle existe, et elle doit rester ATTEIGNABLE.
   */
  it("la validation du site exige un choix quand il y a plusieurs lieux", () => {
    const src = sansCommentaires(lire(SITE_VALIDATION));
    expect(src).toMatch(/pickupOptions\.length > 1 && !draft\.pickupLocationId/);
    expect(src).toMatch(/deliveryOptions\.length > 1 && !draft\.deliveryLocationId/);
  });
});

describe("② les deux fronts montrent TOUS les lieux, et les trois états", () => {
  it.each([
    ["le site", SITE_ECRAN],
    ["le natif", NATIF_ECRAN],
  ])("%s parcourt la liste entière, jamais un seul élément", (_nom, chemin) => {
    const src = sansCommentaires(lire(chemin));
    // une itération, pas un `[0]` isolé pour le cas « plusieurs »
    expect(src).toMatch(/\.map\(/);
  });

  /** *Aucun des trois états n'est un écran vide* — y compris « aucun lieu »,
   *  qui existe vraiment : le lieu n'est pas exigé à la publication. */
  it("le site traite le cas « aucun lieu »", () => {
    expect(sansCommentaires(lire(SITE_ECRAN))).toMatch(/LocationMissing/);
  });

  it("le natif aussi", () => {
    expect(lire(NATIF_ECRAN)).toMatch(/aucun lieu|missing/i);
  });
});

describe("③ la confidentialité est au SERVEUR, et les fronts ne la rejouent pas", () => {
  /**
   * D232 : le **nom** du lieu avant acceptation, la **précision** après. La
   * règle vit dans `place-minimisation.ts`, côté serveur — *le front ne décide
   * jamais de ce qu'il a le droit de montrer : il montre ce qu'on lui sert.*
   */
  it("la règle serveur existe et nomme son seuil", () => {
    const src = lire("apps/deal-service/src/lib/place-minimisation.ts");
    expect(src).toMatch(/ACCEPTED/);
    expect(src).toMatch(/details/);
  });

  it.each([
    ["le site", SITE_ECRAN],
    ["le natif", NATIF_ECRAN],
  ])("%s ne filtre aucune précision lui-même", (_nom, chemin) => {
    const src = sansCommentaires(lire(chemin));
    // aucun test de statut pour décider d'afficher une adresse : ce serait
    // rejouer côté client une règle de confidentialité serveur.
    expect(src).not.toMatch(/status === ["']ACCEPTED["']/);
  });
});
