/**
 * seed-paliers-du-jour.ts — un fil qui couvre les CINQ paliers de date (R74).
 * ===========================================================================
 * Usage : `npx tsx --env-file=.env packages/libs/prisma/scripts/seed-paliers-du-jour.ts`
 *         `… --conversation <id>`  pour viser un fil précis
 *         `… --nettoyer`           pour retirer les messages du jeu d'essai
 *
 * ── POURQUOI CE JEU D'ESSAI EXISTE ──────────────────────────────────────────
 * R74 pose **cinq** paliers de séparateur de journée. Quatre d'entre eux ne se
 * voient **que sur un fil qui enjambe plusieurs semaines** — et `seed-deals.ts`
 * date ses messages à J−1 et J−2 : il ne montre donc jamais que « Hier » et, au
 * mieux, un jour de la semaine. *Une règle qu'on ne peut pas VOIR est une règle
 * qu'on croit sur parole.*
 *
 * ── ⚠️ ET DEUX JOURS PAR SEMAINE, LE PALIER 3 EST INATTEIGNABLE ─────────────
 * « Un jour de la semaine en cours » exige un jour **strictement avant hier** et
 * **à partir du lundi**. Lu un **lundi**, cet intervalle est vide ; lu un
 * **mardi**, il ne contient que lundi — qui est « Hier ». Le palier n'existe donc
 * pas ces deux jours-là, **par construction et non par défaut du jeu d'essai**.
 *
 * Le script le DIT au lieu de livrer quatre messages en silence : *un jeu d'essai
 * qui ne couvre pas tout doit nommer ce qui manque, sinon on croit avoir vu.*
 *
 * ── ⚠️ LES DATES SONT LOCALES, ET L'AFFICHAGE AUSSI ─────────────────────────
 * Les paliers se comparent en **jour civil local**. Un `toISOString()` dans les
 * traces afficherait la VEILLE sous UTC+1 (minuit local = 23 h la veille en UTC)
 * et ferait douter d'un calcul juste — mesuré pendant l'écriture de ce script.
 * Les dates imprimées sont donc locales.
 */
import prisma from "../index";

/** Le marqueur qui rend ce jeu d'essai idempotent ET retirable. */
const MARQUEUR = "[paliers]";

type Palier =
  | "aujourdhui"
  | "hier"
  | "jour-de-la-semaine"
  | "jour-et-date"
  | "jour-date-et-annee";

/** Midi local du jour « maintenant − n jours » — midi, pour ne jamais frôler minuit. */
function midiLocal(reculJours: number, maintenant = new Date()): Date {
  return new Date(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    maintenant.getDate() - reculJours,
    12,
    0,
    0,
  );
}

/** Le lundi de la semaine de `date`, à minuit local (dimanche = fin de semaine). */
function lundiDeLaSemaine(date: Date): Date {
  const recul = date.getDay() === 0 ? 6 : date.getDay() - 1;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - recul);
}

const enLocal = (d: Date) =>
  `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

/**
 * Les messages à poser, un par palier — et ceux qui sont inatteignables
 * aujourd'hui sont rendus avec leur raison, jamais omis en silence.
 */
function plan(maintenant = new Date()): Array<{
  palier: Palier;
  quand: Date | null;
  pourquoi: string;
  corps: string;
}> {
  const lundi = lundiDeLaSemaine(maintenant);
  const avantHier = midiLocal(2, maintenant);
  // Un jour de la semaine en cours : avant-hier s'il est encore dans la semaine.
  const jourDeLaSemaine =
    new Date(avantHier.getFullYear(), avantHier.getMonth(), avantHier.getDate()) >= lundi
      ? avantHier
      : null;

  // Avant ce lundi, MAIS dans l'année civile en cours. On recule de huit jours
  // depuis le lundi — et si cela sort de l'année, on vise le 15 janvier.
  const huitAvantLundi = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() - 8, 12);
  const memeAnnee =
    huitAvantLundi.getFullYear() === maintenant.getFullYear()
      ? huitAvantLundi
      : new Date(maintenant.getFullYear(), 0, 15, 12);
  // Si le 15 janvier est lui-même dans la semaine en cours (début janvier), le
  // palier « jour et date » de l'année en cours n'existe pas non plus.
  const jourEtDate =
    new Date(memeAnnee.getFullYear(), memeAnnee.getMonth(), memeAnnee.getDate()) < lundi
      ? memeAnnee
      : null;

  return [
    {
      palier: "aujourdhui",
      quand: midiLocal(0, maintenant),
      pourquoi: "",
      corps: `${MARQUEUR} Ce message est d'aujourd'hui — le separateur doit dire « Aujourd'hui ».`,
    },
    {
      palier: "hier",
      quand: midiLocal(1, maintenant),
      pourquoi: "",
      corps: `${MARQUEUR} Celui-ci est d'hier — le separateur doit dire « Hier ».`,
    },
    {
      palier: "jour-de-la-semaine",
      quand: jourDeLaSemaine,
      pourquoi:
        "inatteignable : lu un lundi ou un mardi, il n'existe aucun jour entre le lundi de la semaine et avant-hier",
      corps: `${MARQUEUR} Celui-ci est de cette semaine — le separateur doit dire le JOUR seul (« Mercredi »), sans date.`,
    },
    {
      palier: "jour-et-date",
      quand: jourEtDate,
      pourquoi:
        "inatteignable : la semaine en cours commence avant le 15 janvier, il n'y a pas de jour de l'annee en cours anterieur",
      corps: `${MARQUEUR} Celui-ci est d'avant cette semaine — le separateur doit dire le jour ET la date, sans annee.`,
    },
    {
      palier: "jour-date-et-annee",
      quand: new Date(maintenant.getFullYear() - 1, maintenant.getMonth(), 15, 12),
      pourquoi: "",
      corps: `${MARQUEUR} Celui-ci est de l'an dernier — le separateur doit AJOUTER l'annee.`,
    },
  ];
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const nettoyer = args.includes("--nettoyer");
  const vise = args[args.indexOf("--conversation") + 1];
  const conversationId = args.includes("--conversation") ? vise : undefined;

  const conversation = conversationId
    ? await prisma.conversation.findUnique({ where: { id: conversationId } })
    : await prisma.conversation.findFirst({ orderBy: { lastMessageAt: "desc" } });

  if (!conversation) {
    console.error("Aucune conversation en base. Lance d'abord `seed-deals.ts`.");
    process.exit(1);
  }

  // Idempotence : on retire d'abord NOS messages, jamais ceux du fil.
  const retires = await prisma.message.deleteMany({
    where: { conversationId: conversation.id, body: { startsWith: MARQUEUR } },
  });
  console.log(`Fil ${conversation.id} — ${retires.count} message(s) du jeu d'essai retire(s).`);
  if (nettoyer) return;

  const aPoser = plan();
  const poses: Array<{ palier: Palier; quand: Date }> = [];
  for (const { palier, quand, pourquoi, corps } of aPoser) {
    if (quand === null) {
      console.log(`  ⛔ ${palier.padEnd(20)} ${pourquoi}`);
      continue;
    }
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        kind: "TEXT",
        authorId: conversation.shipperId,
        authorRole: "SHIPPER",
        body: corps,
        photoUrls: [],
        createdAt: quand,
      },
    });
    poses.push({ palier, quand });
  }

  // `lastMessageAt` suit, sinon la LISTE des fils montre une fraicheur fausse.
  const dernier = poses.reduce<Date | null>(
    (max, p) => (max === null || p.quand > max ? p.quand : max),
    null,
  );
  if (dernier && (!conversation.lastMessageAt || dernier > conversation.lastMessageAt)) {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: dernier, lastMessageAuthorRole: "SHIPPER" },
    });
  }

  console.log(`\n${poses.length} message(s) pose(s) — dates LOCALES, et le palier attendu :\n`);
  for (const { palier, quand } of poses) {
    console.log(`  ${enLocal(quand).padEnd(12)} ${palier}`);
  }
  if (poses.length < aPoser.length) {
    console.log(
      `\n⚠️  ${aPoser.length - poses.length} palier(s) inatteignable(s) AUJOURD'HUI, pour la raison ecrite ci-dessus.`,
    );
    console.log("    Ce n'est pas un defaut du jeu d'essai : le palier n'existe pas ce jour-la.");
  }
  console.log(`\nPour retirer : … seed-paliers-du-jour.ts --nettoyer`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
