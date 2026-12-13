/**
 * web-cib.spec.ts — cahier 01-WEB, chapitre « La cible d'un doigt » (R40.5, D316)
 * ===============================================================================
 * **CE QUE CE CHAPITRE MESURE, ET POURQUOI IL VIT ICI.** `WCAG 2.5.8 Target Size
 * (Minimum)`, niveau AA, porte sur une **géométrie rendue** : aucun harnais
 * `node` ne peut la voir. La garde de structure vit dans
 * `apps/user-ui/src/lib/boutons/cible-tactile.spec.ts` ; la mesure vit ici.
 *
 * ── LE CRITÈRE, CITÉ (w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
 * > « The size of the target for pointer inputs is at least **24 by 24 CSS
 * > pixels**, except when: **Spacing** — undersized targets are positioned so
 * > that if a 24 CSS pixel diameter circle is centered on the bounding box of
 * > each, the circles do not intersect another target; **Equivalent**;
 * > **Inline** — the target is in a sentence…; **User agent control**;
 * > **Essential**. »
 *
 * ── DOUZE CORRECTIONS DE L'INSTRUMENT, ET ELLES SONT LE VRAI LIVRABLE ───────
 * Cette sonde s'est trompée douze fois avant de converger. Chacune est écrite
 * là où elle s'applique, pour que la prochaine mesure parte d'ici :
 *
 *  ① le libellé est porté par un **nœud de texte**, pas par le bouton — lire
 *    `fontSize` sur le bouton donnait la taille de l'ENVELOPPE (99 « boutons à
 *    15 px » étaient des cases de calendrier) ;
 *  ② « la taille du libellé suit la hauteur » : **57 % de conformité**, donc une
 *    règle inventée, pas relevée ;
 *  ③ une cible **imbriquée** dans une autre n'est pas deux cibles voisines ;
 *  ④ un sous-arbre **`inert`** n'est pas une cible (la feuille de filtres reste
 *    montée pour glisser) ;
 *  ⑤ à ⑫ : voir le module de règle — résolution des variables, `style` en
 *    ligne, commentaires masqués, icône trop petite pour exempter, résolution
 *    transitive, hauteur portée par le contenu, identifiants JSX lus comme du
 *    texte, et `inline-flex` pris pour une hauteur.
 *
 * *Un détecteur qui rassure à tort est pire qu'un détecteur absent* : les sept
 * premiers défauts produisaient des faux POSITIFS, le huitième et le douzième
 * des faux NÉGATIFS — et c'est le douzième qui cachait les deux seuls vrais
 * défauts du site, deux boutons rendus à 16 px sur la fiche de trajet.
 */
import { test, expect } from "../fixtures/yamba";

const ECRANS: Array<[string, string]> = [
  ["accueil", "/fr"],
  ["recherche", "/fr/search?from=Paris&to=Dakar"],
  ["tous les trajets", "/fr/search"],
  ["connexion", "/fr/login"],
  ["inscription", "/fr/register"],
  ["tableau de bord", "/fr/dashboard"],
  ["mes trajets", "/fr/dashboard/trips"],
  ["messages", "/fr/dashboard/messages"],
  ["profil", "/fr/dashboard/profile"],
  ["securite", "/fr/dashboard/security"],
  ["finances", "/fr/dashboard/finances"],
  ["aide", "/fr/dashboard/help"],
];

test("WEB-CIB-1 — aucune cible ne manque le critère 2.5.8 @390", async ({ navigateurConnecte }) => {
  const { page } = await navigateurConnecte("thomas", { mobile: true });
  await page.setViewportSize({ width: 390, height: 900 });
  const echecs: string[] = [];
  let cibles = 0;
  let sousLeSeuil = 0;

  for (const [nom, route] of ECRANS) {
    await page.goto(`http://localhost:3000${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(3500);
    const r = await page.evaluate(() => {
      const interactifs = Array.from(
        document.querySelectorAll(
          "button, a[href], a[role='button'], input, select, textarea, [tabindex]:not([tabindex='-1'])"
        )
      ).filter((el) => {
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) return false;
        if (getComputedStyle(el).visibility === "hidden") return false;
        // ④ un sous-arbre `inert` n'est ni cliquable ni focalisable
        return !el.closest("[inert]");
      });
      const boites = interactifs.map((el) => ({ el, r: el.getBoundingClientRect() }));
      const centre = (b: DOMRect) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });
      const petites: string[] = [];
      const manques: string[] = [];
      for (const { el, r } of boites) {
        if (r.height >= 24 && r.width >= 24) continue;
        petites.push("1");
        // exception « Spacing » : deux cercles de rayon 12 se croisent si la
        // distance de leurs centres est inférieure à 24
        const c = centre(r);
        const voisine = boites.find((autre) => {
          if (autre.el === el) return false;
          // ③ une cible imbriquée dans une autre n'est pas une voisine
          if (el.contains(autre.el) || autre.el.contains(el)) return false;
          const d = Math.hypot(c.x - centre(autre.r).x, c.y - centre(autre.r).y);
          return d < 24;
        });
        if (voisine) {
          const t = (el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 30);
          manques.push(`${Math.round(r.height)}×${Math.round(r.width)} « ${t} »`);
        }
      }
      return { n: boites.length, petites: petites.length, manques };
    });
    cibles += r.n;
    sousLeSeuil += r.petites;
    for (const m of r.manques) echecs.push(`${nom} — ${m}`);
  }

  console.log(`WEB-CIB-1 : ${cibles} cibles · ${sousLeSeuil} sous 24 px · ${echecs.length} hors critère`);
  // *Un balayage qui ne balaye rien est vert pour la pire des raisons.*
  expect(cibles).toBeGreaterThan(200);
  expect(echecs).toEqual([]);
});

test("WEB-CIB-2 — aucun bouton sous 24 px, et le standard de la maison est 44 @390", async ({
  navigateurConnecte,
}) => {
  const { page } = await navigateurConnecte("thomas", { mobile: true });
  await page.setViewportSize({ width: 390, height: 900 });
  const sous24: string[] = [];
  let boutons = 0;
  let sous44 = 0;

  for (const [nom, route] of [...ECRANS, ["fiche de trajet", "/fr/trips/6b14c89fe85ba36a9d44456f"]] as Array<
    [string, string]
  >) {
    await page.goto(`http://localhost:3000${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => {
      const out: Array<{ h: number; t: string }> = [];
      for (const el of Array.from(document.querySelectorAll("button"))) {
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        if (getComputedStyle(el).visibility === "hidden") continue;
        if (el.closest("[inert]")) continue;
        out.push({ h: Math.round(b.height), t: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28) });
      }
      return out;
    });
    boutons += r.length;
    for (const b of r) {
      if (b.h < 24) sous24.push(`${nom} — ${b.h} px « ${b.t} »`);
      if (b.h < 44) sous44 += 1;
    }
  }

  console.log(`WEB-CIB-2 : ${boutons} boutons · ${sous44} sous 44 px (dette nommée) · ${sous24.length} sous 24 px`);
  expect(boutons).toBeGreaterThan(80);
  // **Le plancher opposable, tenu.** Les 44 px de la maison restent une dette
  // NOMMÉE : ces boutons-là DÉCLARENT une hauteur, donc c'est un choix, et la
  // ramener au standard est un arbitrage du propriétaire du produit (D316 1G).
  expect(sous24).toEqual([]);
});
