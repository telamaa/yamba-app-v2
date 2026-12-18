#!/usr/bin/env node
/**
 * vues-decisionnelles.mjs — DES VUES EN LECTURE SEULE POUR LE DÉCISIONNEL (R75.2).
 * ================================================================================
 * Usage :
 *   node scripts/vues-decisionnelles.mjs --montrer        (n'écrit RIEN : imprime les définitions)
 *   node scripts/vues-decisionnelles.mjs --creer --je-confirme
 *
 * ── POURQUOI DES VUES, ET PAS UN ACCÈS DIRECT ───────────────────────────────
 * R75 demande de pouvoir « poser une question nouvelle sans attendre une PR »,
 * et la réponse retenue (D357) est **Metabase auto-hébergé, en lecture seule**.
 * Mais lire MongoDB en direct **contourne trois gardes** que ce dépôt a payées :
 * les DTO en liste blanche, la permission `exports.personal` (**PRIVACY ou
 * SUPER_ADMIN**, motif **≥ 20 caractères**) et la ligne de journal `EXPORTED`.
 * *Un outil en lecture seule n'est pas un outil sans conséquence* : sans
 * barrière, un opérateur lirait e-mails, téléphones et instantanés de
 * destinataire **sans permission et sans trace**.
 *
 * Le mécanisme est vérifié sur la documentation officielle de MongoDB
 * (18/12/2026) : *« To query a view, you must have the `find` privilege on the
 * view namespace. **You don't need the `find` privilege on the source
 * collection** or any namespaces referenced in the view pipeline. »* Une vue
 * est donc une **vraie frontière**, pas une convention.
 *
 * ── ⛔ LA DÉCISION QUI PORTE TOUT : LISTE BLANCHE, JAMAIS LISTE NOIRE ────────
 * L'exemple de la documentation exclut les champs sensibles
 * (`$project: { ssn: 0 }`). **C'est l'inverse qu'il faut ici.** Mesuré sur
 * `prisma/schema.prisma` : **35 modèles, dont 28 portent au moins un champ de
 * contact, d'identité ou de destinataire** — et le schéma grossit à chaque lot.
 *
 *   · une **exclusion** échoue **OUVERTE** : le champ personnel ajouté demain
 *     n'est pas dans la liste, donc il **coule dans la vue** ;
 *   · une **inclusion** échoue **FERMÉE** : le champ ajouté demain est
 *     simplement absent, et quelqu'un doit le demander.
 *
 * *Une barrière de confidentialité doit échouer du côté où l'erreur ne coûte
 * rien.* C'est la même doctrine que les DTO en liste blanche stricte, règle non
 * négociable du dépôt — ici appliquée à la base plutôt qu'à l'API.
 *
 * ⚠️ **Ce script n'écrit rien sans `--je-confirme`**, et la création de
 * l'utilisateur Atlas restreint reste un geste du propriétaire : elle se fait
 * sur la console Atlas, avec `find` sur **les vues seules**.
 */

/* ⛔ PAS D'`import` STATIQUE DE `mongodb` ICI, ET LA RAISON EST MESURÉE.
 *
 * Le job `Fiches des scripts (node --test)` tourne **délibérément sans
 * `npm ci`** (modèle d'`i18n-messages`, R66) : il n'a **aucun `node_modules`**.
 * Un `import { MongoClient } from "mongodb"` en tête de fichier empêche donc le
 * module de se CHARGER, et les fiches échouent avant d'avoir rien éprouvé —
 * mesuré sur la PR #803 : `ERR_MODULE_NOT_FOUND: Cannot find package 'mongodb'`,
 * **90 fiches vertes sur ce poste et rouges en CI**.
 *
 * *Une fiche verte sur mon poste n'est pas une fiche verte en CI* — frère de la
 * leçon « un build vert n'est pas un service démarré », et de D351, où 10 211
 * fiches étaient vertes parce que jest charge sa propre copie de `minimatch`.
 *
 * Le pilote est donc chargé **à l'intérieur de la fonction qui en a besoin** :
 * les RÈGLES restent importables sans aucune dépendance, ce qui est tout
 * l'intérêt de ce contrôle. */

/* ════════════════════ LES CHAMPS QU'UNE VUE NE DOIT JAMAIS PORTER ══════════
 * Motifs de NOM, pas liste de champs : un nouveau champ nommé `recipientEmail`
 * doit être refusé sans que personne ait pensé à l'ajouter ici. *On vise un
 * usage, jamais une orthographe* — mais ici l'orthographe EST l'usage, parce
 * que ce dépôt nomme ses champs en anglais et avec constance.
 */
export const MOTIFS_PERSONNELS = [
  /email/i, /phone/i, /address/i, /recipient/i, /\bip\b/i, /useragent/i,
  /firstname/i, /lastname/i, /\bname\b/i, /\bbio\b/i, /avatar/i,
  /token/i, /secret/i, /hash/i, /passkey/i, /credential/i,
  /deliverycode/i, /birthdate/i, /\bgender\b/i, /slug/i, /reason/i,
];

/** Un champ est-il refusé par son nom ? */
export function champEstPersonnel(nom) {
  if (typeof nom !== "string" || nom === "") return true; // le doute profite à la fermeture
  return MOTIFS_PERSONNELS.some((m) => m.test(nom));
}

/* ═══════════════════════ LES VUES, EN LISTE BLANCHE ════════════════════════
 * Elles répondent aux questions que `/pilotage` répond déjà — inscriptions,
 * trajets, deals, litiges, argent — et **à rien d'autre**. Une question
 * nouvelle ajoute un champ ICI, explicitement, et la fiche le relit.
 */
export const VUES = [
  {
    nom: "vue_membres",
    source: "User",
    pourquoi: "cohortes d'inscription, répartition par pays, niveaux de réputation — jamais une identité",
    champs: [
      "_id", "createdAt", "updatedAt", "roles", "preferredLocale", "countryCode",
      "accountStatus", "carrierStatus", "isDeleted", "profilePublic", "analyticsOptIn",
      "shipperRatingsAvg", "shipperRatingsCount", "shipperReputationLevel",
      "shipperCompletedDealsCount", "shipperLateCancellationsCount",
      "shipperDisputesLostCount", "parcelsSentCount",
    ],
  },
  {
    nom: "vue_trajets",
    source: "Trip",
    pourquoi: "offre publiée par corridor et par période — le PAYS, jamais l'adresse, le document ni la référence de voyage",
    champs: [
      "_id", "createdAt", "updatedAt", "status", "transportMode", "tripType",
      "departureAt", "arrivalAt", "publishedAt", "cancelledAt", "archivedAt",
      "originCountryCode", "destinationCountryCode",
      "pricePerKgCents", "minPriceCents", "comparablePriceCents", "currencyCode",
      "capacityKg", "reservedKg", "instantBooking", "isDeleted",
    ],
  },
  {
    nom: "vue_deals",
    source: "Booking",
    pourquoi: "l'entonnoir dans le temps et l'argent en centimes — jamais le destinataire, le colis ni le code de livraison",
    champs: [
      "_id", "createdAt", "updatedAt", "status",
      "requestedAt", "expiresAt", "acceptedAt", "pickedUpAt", "deliveredAt",
      "completedAt", "closedAt", "disputedAt",
      "payoutStatus", "payoutAmountCents", "payoutSentAt", "payoutAttempts",
      "refundAmountCents", "refundedAt", "manualRefundCents", "retentionCents",
      "capturedAt", "paymentProvider", "isDeleted",
    ],
  },
  {
    nom: "vue_litiges",
    source: "Dispute",
    pourquoi: "volume, catégorie et issue des litiges — jamais la description ni la déclaration, qui sont du texte libre saisi par un membre",
    champs: [
      "_id", "createdAt", "updatedAt", "status", "category",
      "carrierRespondedAt", "responseDueAt",
      "resolutionOutcome", "resolutionRefundCents", "resolutionCarrierPayoutCents", "resolvedAt",
    ],
  },
];

/** Le pipeline d'une vue : une inclusion, jamais une exclusion. */
export function pipelineDeLaVue(vue) {
  const projection = {};
  for (const champ of vue.champs) projection[champ] = 1;
  return [{ $project: projection }];
}

/**
 * ⛔ LE CONTRÔLE QUI DOIT ÊTRE JOUÉ AVANT TOUTE CRÉATION.
 *
 * Il relit **les listes blanches elles-mêmes** : un champ personnel glissé par
 * inadvertance dans `VUES` ouvrirait la barrière que ce fichier existe pour
 * poser. *Une liste blanche n'est sûre que si quelqu'un la relit à chaque fois.*
 */
export function champsRefuses() {
  const refuses = [];
  for (const vue of VUES) {
    for (const champ of vue.champs) {
      if (champ === "_id") continue; // l'identifiant technique, jamais une donnée
      if (champEstPersonnel(champ)) refuses.push(`${vue.nom}.${champ}`);
    }
  }
  return refuses;
}

/* ═══════════════════════════════ LES EFFETS ════════════════════════════════ */

async function main() {
  const montrer = process.argv.includes("--montrer");
  const creer = process.argv.includes("--creer");

  const refuses = champsRefuses();
  if (refuses.length > 0) {
    throw new Error(`⛔ champs personnels dans une liste blanche : ${refuses.join(", ")}`);
  }

  if (montrer || !creer) {
    for (const vue of VUES) {
      console.log(`\n── ${vue.nom}  ←  ${vue.source}`);
      console.log(`   ${vue.pourquoi}`);
      console.log(`   ${vue.champs.length} champ(s) : ${vue.champs.join(", ")}`);
    }
    console.log("\n⚠️ Rien n'a été écrit. Pour créer : --creer --je-confirme");
    console.log("⛔ Et l'utilisateur Atlas restreint reste À CRÉER PAR LE PROPRIÉTAIRE :");
    console.log("   un rôle en LECTURE SEULE portant `find` sur les VUES seules,");
    console.log("   jamais sur les collections sources, jamais le compte applicatif.");
    return;
  }

  if (!process.argv.includes("--je-confirme")) {
    throw new Error("⛔ --je-confirme est obligatoire : --creer écrit dans la base");
  }
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error("DATABASE_URL absent");
  // Chargé ICI, jamais en tête de fichier : voir l'explication plus haut.
  const { MongoClient } = await import("mongodb");
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db();
    const existantes = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
    for (const vue of VUES) {
      if (existantes.has(vue.nom)) {
        // Une vue se REMPLACE, jamais ne se modifie : `collMod` existe, mais la
        // suppression suivie d'une création rend l'état final indépendant de
        // l'état précédent. *Un geste idempotent se relit sans inquiétude.*
        await db.dropCollection(vue.nom);
      }
      await db.createCollection(vue.nom, { viewOn: vue.source, pipeline: pipelineDeLaVue(vue) });
      console.log(`✅ ${vue.nom} ← ${vue.source} (${vue.champs.length} champs)`);
    }
  } finally {
    await client.close();
  }
}

if (process.argv[1] && process.argv[1].endsWith("vues-decisionnelles.mjs")) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
