/**
 * retrait-de-souhait.spec.ts — la fenêtre d'annulation côté SITE (D175)
 * ======================================================================
 * Le harnais du site est `testEnvironment: node` et ne rend aucun composant
 * (A224, même frontière que le mobile) : ces fiches LISENT le code. C'est une
 * limite assumée, et elle est nommée ici parce qu'elle décide de ce qu'on peut
 * épingler — *une fiche qui lit du texte vérifie qu'on a écrit ce qu'on voulait
 * écrire, jamais que cela fonctionne.*
 *
 * Ce qui FONCTIONNE est éprouvé par le comportement de l'autre côté, dans
 * `apps/mobile/src/lib/retraits-en-attente.spec.ts` : même règle, même durée,
 * même sens de l'échec. Ce qui est vérifié ICI est que le site applique la même
 * décision, et surtout **qu'il n'a pas gardé les deux mécanismes à la fois** —
 * c'est le défaut qu'une page garde le plus volontiers.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { FENETRE_DANNULATION_MS } from "./retrait-annulable";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SITE = resolve(__dirname, "../..");
const brut = (c: string): string => readFileSync(join(SITE, c), "utf8");
/** Le code sans commentaires : on vise l'USAGE, jamais le mot. */
const code = (c: string): string =>
  sansCommentaires(brut(c));

const HOOK = "src/hooks/useRetraitDeSouhait.ts";
const CARTE = "src/components/saved-routes/SavedRouteCard.tsx";
const LISTE = "src/components/saved-routes/SavedRoutesList.tsx";
const MUTATIONS = "src/hooks/useSavedRouteMutations.ts";

describe("① la confirmation en deux clics a disparu, et rien n’en reste", () => {
  it("la carte ne confirme plus, et ne tient plus d’horloge", () => {
    const c = code(CARTE);
    expect(c).not.toContain("confirmingDelete");
    expect(c).not.toContain("confirmDelete");
    // Les trois secondes d'auto-annulation du bouton « Confirmer ».
    expect(c).not.toContain("setTimeout");
  });

  it("le libellé « Confirmer » a quitté les DEUX dictionnaires", () => {
    for (const langue of ["fr", "en"]) {
      const d = JSON.parse(brut(`messages/${langue}/savedRoutes.json`));
      expect(d.card.confirmDelete).toBeUndefined();
      // … et le libellé d'annulation existe, dans les deux langues.
      expect(typeof d.card.undo).toBe("string");
      expect(d.card.undo.length).toBeGreaterThan(1);
    }
  });

  it("l’ancien hook de suppression a été SUPPRIMÉ, pas laissé mort", () => {
    /**
     * Il couplait dans le temps le retrait du cache et l'envoi du `DELETE`, que
     * la fenêtre doit séparer. *Un hook mort vers le même endpoint est un second
     * chemin que quelqu'un rebranchera dans six mois.*
     */
    expect(code(MUTATIONS)).not.toContain("useDeleteSavedRoute");
    expect(code(CARTE)).not.toContain("useDeleteSavedRoute");
    // Et la raison de sa suppression est écrite à sa place.
    expect(brut(MUTATIONS)).toContain("useDeleteSavedRoute");
  });
});

describe("② la fenêtre est tenue par la LISTE, jamais par la carte", () => {
  it("la carte reçoit le geste et ne le traite pas", () => {
    /**
     * La carte est démontée au geste (retrait optimiste du cache) : une fenêtre
     * tenue par elle mourrait avant de s'être refermée, et le `DELETE` ne
     * partirait jamais. C'est le défaut ② de D175, transposé au site.
     */
    const c = code(CARTE);
    expect(c).toContain("onRetirerAction");
    expect(c).not.toContain("useRetraitDeSouhait");
  });

  it("et la liste, elle, tient le hook et lui passe les libellés", () => {
    const l = code(LISTE);
    expect(l).toContain("useRetraitDeSouhait({");
    expect(l).toContain("onRetirerAction={retirer}");
  });

  it("le nom du rappel porte le suffixe exigé par Next 16", () => {
    // TS71007 : une fonction passée à un composant client se nomme `*Action`.
    expect(code(CARTE)).toMatch(/onRetirerAction: \(/);
  });

  it("le hook ne lit AUCUN dictionnaire", () => {
    /**
     * Un hook qui appellerait `useTranslations` imposerait son espace de noms à
     * tous ses appelants. *L'appelant connaît sa langue, le hook connaît son
     * mécanisme* (D174).
     */
    expect(code(HOOK)).not.toContain("useTranslations");
  });
});

describe("③ l’écriture part à la fermeture de la fenêtre, et survit au contexte", () => {
  it("la durée vient de la règle partagée, pas d’un littéral", () => {
    const h = code(HOOK);
    expect(h).toContain("FENETRE_DANNULATION_MS");
    expect(h).not.toMatch(/setTimeout\([^,]+,\s*\d{3,}\)/);
    // La règle elle-même : la même valeur des deux côtés, par construction.
    expect(FENETRE_DANNULATION_MS).toBe(8_000);
  });

  it("chaque envoi porte `keepalive`, et il n’y a qu’UN chemin d’écriture", () => {
    /**
     * `keepalive` autorise une requête à survivre au document qui l'a émise :
     * c'est ce qui rend le vidage possible à la fermeture de l'onglet. Posé sur
     * TOUS les envois et pas seulement celui-là — *un seul chemin d'écriture,
     * donc un seul comportement à comprendre.*
     */
    const h = code(HOOK);
    const envois = h.match(/method: "DELETE"/g) ?? [];
    expect(envois).toHaveLength(1);
    expect(h).toMatch(/method: "DELETE", keepalive: true/);
  });

  it("les deux morts du contexte VIDENT la file au lieu de l’abandonner", () => {
    const h = code(HOOK);
    // Démontage (quitter la page) : l'effet rend la fonction de vidage elle-même.
    expect(h).toContain("useEffect(() => vider, [vider])");
    // Fermeture de l'onglet.
    expect(h).toContain('window.addEventListener("beforeunload", vider)');
    expect(h).toContain('window.removeEventListener("beforeunload", vider)');
    // Et le vidage CONFIRME — il n'y a aucun `clearTimeout` isolé qui jetterait
    // l'attente sans écrire (c'est exactement le défaut qu'on répare).
    expect(h).toContain("void confirmer(id)");
  });
});

describe("④ l’annulation remet la ligne OÙ ELLE ÉTAIT", () => {
  it("elle réinsère à son rang, et ne restaure pas la liste entière", () => {
    /**
     * Remettre le tableau d'avant ressusciterait aussi un retrait plus ancien
     * encore ouvert. *Une annulation qui en défait deux n'est pas une
     * annulation.*
     */
    const h = code(HOOK);
    expect(h).toContain("rang");
    expect(h).toMatch(/splice\(/);
    expect(h).toContain("clearTimeout");
  });

  it("le bandeau part AVEC l’écriture", () => {
    // On ne laisse pas une annulation proposée pour un geste qu'on vient de
    // rendre définitif : `toast.dismiss` au moment de confirmer.
    expect(code(HOOK)).toContain("toast.dismiss(attente.toastId)");
  });

  it("un refus laisse le SERVEUR trancher, il ne remet rien à la main", () => {
    const h = code(HOOK);
    expect(h).toContain("invalidateQueries");
    expect(h).toContain("libelles.echec");
  });

  it("et un double clic n’ouvre pas deux fenêtres", () => {
    expect(code(HOOK)).toContain("attentes.current.has(route.id)");
  });
});

describe("⑤ la clé du cache est la même que celle de la liste affichée", () => {
  it("elle n’est pas réécrite au hasard : includeInactive à false", () => {
    /**
     * Une clé qui diverge d'un caractère patche un cache que personne ne lit :
     * la carte ne disparaîtrait pas, et le défaut ressemblerait à une lenteur
     * réseau. *Deux copies d'une clé divergent* (D110).
     */
    const h = code(HOOK);
    expect(h).toContain('["saved-routes", { includeInactive: false }]');
    expect(code("src/hooks/useSavedRoutes.ts")).toContain("includeInactive");
  });
});
