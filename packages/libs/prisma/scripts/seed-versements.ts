import prisma from "../index";

/**
 * seed-versements.ts — DE QUOI VOIR L'ÉCRAN « MES VERSEMENTS » (R77.28)
 * ======================================================================
 * **Pourquoi ce script existe.** Le compte de recette n'a que trois
 * réservations, toutes dans le même état : l'écran refondu n'y montrait ni
 * virement actif, ni frise, ni historique à deux mois. *On ne juge pas un écran
 * sur l'état le plus pauvre de ses données.*
 *
 * ── CE QU'IL FAIT, ET CE QU'IL NE FAIT PAS ────────────────────────────────
 * ✅ Il **CLONE** une réservation réelle du compte et n'invente aucun format :
 *    les instantanés (`trip`, `pricing`, `parcel`, `recipient`) sont repris
 *    tels quels. *Un jeu d'essai qui invente sa forme teste sa propre forme.*
 * ✅ Il est **idempotent** : chaque ligne porte `payoutIdempotencyKey`
 *    commençant par `seed-versements-`, et une seconde exécution les remplace.
 * ⛔ Il ne touche **à rien d'autre** — aucun utilisateur, aucun trajet, aucune
 *    réservation existante. Contrairement à `seed-deals.ts`, qui est une
 *    remise à zéro, celui-ci **ajoute et retire les siennes**.
 * ⛔ **Aucun argent réel n'est en jeu** : ces lignes ne portent ni
 *    `paymentIntentId` ni `transferId` du fournisseur ; elles décrivent des
 *    versements déjà faits ou à faire, telles que l'écran les lit.
 *
 * Usage :
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/seed-versements.ts
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/seed-versements.ts --retirer
 */
const COURRIEL = process.env.SEED_EMAIL ?? "egoiomab@gmail.com";
const MARQUE = "seed-versements-";
const jours = (n: number) => new Date(Date.now() + n * 86_400_000);

/** Les cinq lignes, choisies pour montrer CHAQUE état que l'écran sait rendre. */
const LIGNES = [
  // ① « À venir » — livré, le délai de vérification court encore.
  { cle: "upcoming", cents: 6_000, status: "DELIVERED", payoutStatus: null, du: jours(3), envoye: null, livre: jours(-1) },
  // ② « En cours » — c'est le « Virement bancaire » de la maquette 02.
  { cle: "pending", cents: 12_500, status: "COMPLETED", payoutStatus: "PENDING", du: jours(-1), envoye: null, livre: jours(-6) },
  // ③ et ④ « Envoyé » — l'historique, sur DEUX mois civils.
  { cle: "sent-1", cents: 22_000, status: "COMPLETED", payoutStatus: "SENT", du: jours(-9), envoye: jours(-5), livre: jours(-13) },
  { cle: "sent-2", cents: 12_000, status: "COMPLETED", payoutStatus: "SENT", du: jours(-40), envoye: jours(-38), livre: jours(-44) },
  // ⑤ « Repris » — la ligne rouge de la maquette 03.
  { cle: "reversed", cents: 4_500, status: "COMPLETED", payoutStatus: "REVERSED", du: jours(-25), envoye: jours(-24), livre: jours(-29) },
] as const;

async function main() {
  const retirer = process.argv.includes("--retirer");
  const u = await prisma.user.findUnique({
    where: { emailNormalized: COURRIEL.toLowerCase() },
    select: { id: true, firstName: true },
  });
  if (!u) throw new Error(`Aucun compte pour ${COURRIEL}`);

  const anciennes = await prisma.booking.findMany({
    where: { carrierId: u.id, payoutIdempotencyKey: { startsWith: MARQUE } },
    select: { id: true },
  });
  if (anciennes.length > 0) {
    await prisma.booking.deleteMany({ where: { id: { in: anciennes.map((b) => b.id) } } });
    console.log(`🧹 ${anciennes.length} ligne(s) de test retirée(s)`);
  }
  if (retirer) return;

  /**
   * ⛔ **LE GABARIT EST UNE VRAIE RÉSERVATION DU COMPTE**, et on écarte celles
   * que ce script a créées : se cloner soi-même ferait dériver le jeu d'essai
   * à chaque exécution.
   */
  /**
   * ⛔ **`payoutIdempotencyKey: null` NE TROUVE RIEN** — et le script a échoué
   * dessus au premier essai, sur un compte qui a pourtant trois réservations.
   *
   * C'est le piège numéro un de ce dépôt, écrit dans `CLAUDE.md` et payé six
   * fois : *sur Mongo, `champ: null` ne matche PAS un champ **absent***. Ces
   * réservations sont antérieures au champ ; il n'y est donc pas écrit, et
   * seul `isSet: false` les voit.
   */
  const gabarit = await prisma.booking.findFirst({
    where: {
      carrierId: u.id,
      OR: [{ payoutIdempotencyKey: null }, { payoutIdempotencyKey: { isSet: false } }],
    },
    orderBy: { requestedAt: "desc" },
  });
  if (!gabarit) throw new Error(`Aucune réservation à cloner pour ${COURRIEL}`);

  const { id: _id, ...modele } = gabarit;
  for (const ligne of LIGNES) {
    await prisma.booking.create({
      data: {
        ...modele,
        status: ligne.status,
        // Le montant du Voyageur, et le prix de l'Expéditeur qui va avec.
        pricing: { ...modele.pricing, transportCents: ligne.cents, totalShipperCents: Math.round(ligne.cents * 1.12) },
        deliveredAt: ligne.livre,
        payoutDueAt: ligne.du,
        completedAt: ligne.status === "COMPLETED" ? ligne.du : null,
        payoutStatus: ligne.payoutStatus,
        payoutAmountCents: ligne.payoutStatus === null ? null : ligne.cents,
        payoutSentAt: ligne.envoye,
        payoutFailureReason: null,
        // La marque : c'est elle qui rend le script idempotent et réversible.
        payoutIdempotencyKey: `${MARQUE}${ligne.cle}`,
        // ⛔ Jamais de référence fournisseur sur une ligne d'essai : un
        // rapprochement admin ne doit pas croire qu'un transfert a eu lieu.
        transferId: null,
        paymentIntentId: null,
        chargeId: null,
        updatedAt: ligne.envoye ?? ligne.du,
      },
    });
  }
  console.log(`✅ ${LIGNES.length} lignes de versement créées pour ${u.firstName} (${COURRIEL})`);
  console.log("   à venir 60,00 € · en cours 125,00 € · envoyés 220,00 € et 120,00 € · repris 45,00 €");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
