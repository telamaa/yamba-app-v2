/**
 * vues-decisionnelles.test.mjs — LA BARRIÈRE DOIT ÉCHOUER FERMÉE (R75.2).
 * =======================================================================
 * `node --test scripts/*.test.mjs`. **Zéro dépendance.**
 *
 * Ces fiches ne créent **aucune** vue et ne touchent **aucune** base : elles
 * relisent les **listes blanches**, et les confrontent au **schéma Prisma
 * réel**. C'est là qu'une barrière de confidentialité se casse — pas à
 * l'exécution, mais le jour où quelqu'un ajoute une ligne à une liste.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

import {
  champEstPersonnel,
  champsRefuses,
  pipelineDeLaVue,
  VUES,
} from "./vues-decisionnelles.mjs";

const RACINE = resolve(import.meta.dirname, "..");
const SCHEMA = readFileSync(resolve(RACINE, "prisma/schema.prisma"), "utf8");

/** Les champs déclarés d'un modèle Prisma, par lecture du schéma. */
function champsDuModele(modele) {
  const debut = SCHEMA.indexOf(`model ${modele} {`);
  if (debut < 0) return null;
  const fin = SCHEMA.indexOf("\n}", debut);
  const corps = SCHEMA.slice(debut, fin);
  return corps
    .split("\n")
    .slice(1)
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("//") && !l.startsWith("@@"))
    .map((l) => l.split(/\s+/)[0])
    .filter((n) => /^[a-zA-Z][a-zA-Z0-9]*$/.test(n));
}

describe("⛔ la projection est une INCLUSION, jamais une exclusion", () => {
  it("chaque vue ne projette QUE des 1", () => {
    // Une exclusion échoue OUVERTE : le champ personnel ajouté demain n'est pas
    // dans la liste noire, donc il coule dans la vue. L'inclusion échoue FERMÉE.
    for (const vue of VUES) {
      const [etape] = pipelineDeLaVue(vue);
      const valeurs = [...new Set(Object.values(etape.$project))];
      assert.deepEqual(valeurs, [1], `${vue.nom} ne doit projeter que des 1`);
    }
  });

  it("le pipeline n'a qu'une étape — rien ne doit se cacher après la projection", () => {
    for (const vue of VUES) {
      assert.equal(pipelineDeLaVue(vue).length, 1, `${vue.nom}`);
    }
  });
});

describe("⛔ aucun champ personnel dans une liste blanche", () => {
  it("le contrôle du script ne trouve RIEN", () => {
    assert.deepEqual(champsRefuses(), []);
  });

  it("et il saurait trouver — contre-essai sur des noms réels du schéma", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    for (const nom of ["email", "phoneE164", "firstName", "recipientName", "passwordHash",
                       "totpSecretEncrypted", "deliveryCodeEncrypted", "ip", "userAgent",
                       "avatar", "publicSlug", "suspensionReason", "birthDate"]) {
      assert.equal(champEstPersonnel(nom), true, `« ${nom} » aurait dû être refusé`);
    }
  });

  it("laisse passer ce qui n'est PAS personnel", () => {
    for (const nom of ["createdAt", "status", "currency", "countryCode", "roles",
                       "parcelsSentCount", "shipperRatingsAvg", "isDeleted"]) {
      assert.equal(champEstPersonnel(nom), false, `« ${nom} » n'aurait pas dû être refusé`);
    }
  });

  it("⛔ échoue FERMÉE sur une entrée douteuse — le doute profite à la fermeture", () => {
    for (const x of ["", null, undefined, 42, {}]) {
      assert.equal(champEstPersonnel(x), true);
    }
  });
});

describe("⛔ les listes blanches sont confrontées au SCHÉMA PRISMA RÉEL", () => {
  it("chaque modèle source existe", () => {
    for (const vue of VUES) {
      assert.notEqual(champsDuModele(vue.source), null, `modèle « ${vue.source} » introuvable`);
    }
  });

  it("la lecture du schéma fonctionne — sinon tout le reste est vert pour rien", () => {
    const user = champsDuModele("User");
    assert.ok(user.length > 40, `User devrait porter plus de 40 champs, lu ${user.length}`);
    assert.ok(user.includes("email"));
    assert.ok(user.includes("createdAt"));
  });

  it("⛔ chaque champ d'une liste blanche EXISTE dans son modèle", () => {
    // Un champ mal orthographié ne lève rien : la vue le projette simplement
    // vide, et le tableau de bord affiche une colonne de néant qu'on croit
    // juste. *Une projection silencieuse est pire qu'une erreur.*
    const inconnus = [];
    for (const vue of VUES) {
      const champs = champsDuModele(vue.source);
      for (const champ of vue.champs) {
        if (champ === "_id") continue; // Prisma le déclare `id … @map("_id")`
        if (!champs.includes(champ)) inconnus.push(`${vue.nom}.${champ} (absent de ${vue.source})`);
      }
    }
    assert.deepEqual(inconnus, []);
  });

  it("⛔ et AUCUN champ personnel du modèle n'a été laissé dans la vue", () => {
    // La garde croisée : on part du SCHÉMA, pas de la liste. Un champ personnel
    // que la liste blanche contiendrait serait attrapé deux fois.
    const fuites = [];
    for (const vue of VUES) {
      for (const champ of champsDuModele(vue.source)) {
        if (champ === "id") continue;
        if (champEstPersonnel(champ) && vue.champs.includes(champ)) {
          fuites.push(`${vue.nom} expose ${vue.source}.${champ}`);
        }
      }
    }
    assert.deepEqual(fuites, []);
  });
});

describe("chaque vue dit POURQUOI elle existe", () => {
  it("la raison est obligatoire et dépasse vingt caractères", () => {
    // *Une exception sans raison est une omission déguisée* (A224 lot 5) —
    // ici : une vue sans raison est un accès qu'on ne saura plus justifier.
    for (const vue of VUES) {
      assert.equal(typeof vue.pourquoi, "string");
      assert.ok(vue.pourquoi.length > 20, `${vue.nom} : raison trop courte`);
    }
  });

  it("les noms de vues sont distincts et préfixés `vue_`", () => {
    const noms = VUES.map((v) => v.nom);
    assert.equal(new Set(noms).size, noms.length, "deux vues portent le même nom");
    for (const n of noms) assert.match(n, /^vue_/, `${n} doit être préfixé vue_`);
  });
});

describe("⚠️ ce que le script refuse de faire tout seul", () => {
  const source = readFileSync(resolve(RACINE, "scripts/vues-decisionnelles.mjs"), "utf8");

  it("n'écrit rien sans `--je-confirme`", () => {
    assert.match(source, /--je-confirme est obligatoire/);
  });

  it("⛔ dit que l'utilisateur Atlas restreint reste un geste du PROPRIÉTAIRE", () => {
    // Le script ne peut pas créer cet utilisateur, et surtout il ne doit pas
    // laisser croire qu'il l'a fait : une barrière à moitié posée est une
    // barrière absente, avec la tranquillité en plus.
    assert.match(source, /À CRÉER PAR LE PROPRIÉTAIRE/);
    assert.match(source, /find` sur les VUES seules/);
  });

  it("nomme les trois gardes qu'un accès direct contournerait", () => {
    assert.match(source, /exports\.personal/);
    assert.match(source, /EXPORTED/);
    assert.match(source, /liste blanche/);
  });
});
