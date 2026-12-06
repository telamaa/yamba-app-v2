/**
 * block.service.spec.ts — « ne plus faire affaire avec cette personne » (D244, BLO-01…05)
 * ========================================================================================
 * Les cinq règles du blocage, et surtout les trois qui le distinguent d'un
 * signalement : il est IDEMPOTENT (un état, pas un événement), SILENCIEUX
 * (personne n'apprend qu'il est bloqué) et ORIENTÉ à la lecture (on liste ce
 * qu'on a posé, jamais ce qu'on subit).
 *
 * Les règles pures de `@packages/libs/blocage` sont éprouvées ici aussi : ce
 * paquet n'a pas de harnais propre, et c'est le motif du dépôt
 * (`@packages/libs/trust` est éprouvé depuis deal-service).
 */
import { affaireRefusee, aEcarterPour, ouPourLaPaire, ouPourLeMembre, peutBloquer } from "@packages/libs/blocage";
import { affaireBloquee, membresEcartesPour, type BlocageDb } from "@packages/libs/blocage/load";
import { makeBlockService, type BlockDb } from "./block.service";

const MOI = "aaaaaaaaaaaaaaaaaaaaaaaa";
const AUTRE = "bbbbbbbbbbbbbbbbbbbbbbbb";
const TIERS = "cccccccccccccccccccccccc";

const LE_15 = new Date("2026-12-15T10:00:00.000Z");

function membre(id: string, slug: string, prenom = "Awa", nom = "de la Fontaine") {
  return { id, publicSlug: slug, firstName: prenom, lastName: nom, avatar: { url: "https://ik/x.jpg" } };
}

/** Une base en mémoire : aucune des fiches ci-dessous ne touche Mongo. */
function faireBase(initial: { blockerUserId: string; blockedUserId: string; createdAt: Date }[] = [], membres = [membre(AUTRE, "awa-f")]) {
  const lignes = [...initial];
  const db = {
    user: {
      async findFirst({ where, select }: any) {
        const m = membres.find((x) => x.publicSlug === where.publicSlug);
        void select;
        // `isDeleted: false` et `profilePublic: true` sont dans le `where` réel :
        // les fiches qui testent l'invisibilité passent une liste vide.
        return m ?? null;
      },
      async findMany({ where }: any) {
        return membres.filter((m) => where.id.in.includes(m.id));
      },
    },
    userBlock: {
      async findFirst({ where }: any) {
        return lignes.find((l) => l.blockerUserId === where.blockerUserId && l.blockedUserId === where.blockedUserId) ?? null;
      },
      async findMany({ where }: any) {
        if (where.blockerUserId && !where.OR) return lignes.filter((l) => l.blockerUserId === where.blockerUserId);
        return lignes.filter((l) => (where.OR as any[]).some((o) => Object.entries(o).every(([k, v]) => (l as any)[k] === v)));
      },
      async create({ data }: any) {
        const ligne = { ...data, createdAt: LE_15 };
        lignes.push(ligne);
        return ligne;
      },
      async deleteMany({ where }: any) {
        const avant = lignes.length;
        for (let i = lignes.length - 1; i >= 0; i--) {
          if (lignes[i].blockerUserId === where.blockerUserId && lignes[i].blockedUserId === where.blockedUserId) lignes.splice(i, 1);
        }
        return { count: avant - lignes.length };
      },
    },
  };
  return { db: db as unknown as BlockDb & BlocageDb, lignes };
}

describe("BLO-01 — qui peut bloquer qui", () => {
  it("on ne se bloque pas soi-même", () => {
    expect(peutBloquer({ blockerUserId: MOI, blockedUserId: MOI })).toEqual({ allowed: false, reason: "OWN_TARGET" });
  });

  it("un identifiant vide est refusé comme un auto-blocage", () => {
    // Deux chaînes vides sont ÉGALES : sans cette garde, `"" === ""` passerait
    // par la branche « cibles différentes » et poserait un blocage fantôme.
    expect(peutBloquer({ blockerUserId: "", blockedUserId: "" }).allowed).toBe(false);
    expect(peutBloquer({ blockerUserId: MOI, blockedUserId: "" }).allowed).toBe(false);
  });

  it("et bloquer quelqu'un d'autre est permis, deal en cours ou non", () => {
    // *Refuser le blocage parce qu'un deal est vivant le refuserait exactement
    // quand il compte* : on bloque après une mauvaise expérience, pas avant.
    // La règle pure ne reçoit donc AUCUN état de deal — elle ne peut pas en
    // dépendre, et c'est la garantie la plus solide qu'on puisse écrire.
    expect(peutBloquer({ blockerUserId: MOI, blockedUserId: AUTRE })).toEqual({ allowed: true, reason: null });
  });
});

describe("BLO-02 — le blocage mord dans les DEUX sens", () => {
  const dansUnSens = [{ blockerUserId: MOI, blockedUserId: AUTRE }];

  it("peu importe qui a bloqué qui", () => {
    expect(affaireRefusee(MOI, AUTRE, dansUnSens)).toBe(true);
    expect(affaireRefusee(AUTRE, MOI, dansUnSens)).toBe(true);
  });

  it("et un tiers n'est pas concerné", () => {
    expect(affaireRefusee(MOI, TIERS, dansUnSens)).toBe(false);
    expect(affaireRefusee(AUTRE, TIERS, dansUnSens)).toBe(false);
  });

  it("le `where` de la paire couvre les deux orientations", () => {
    // Une lecture écrite dans un seul sens rendrait la règle ci-dessus
    // inatteignable : la fiche garde les DEUX moitiés du mécanisme, pas la
    // moitié qui rassure (leçon D235 0C).
    expect(ouPourLaPaire(MOI, AUTRE).OR).toEqual([
      { blockerUserId: MOI, blockedUserId: AUTRE },
      { blockerUserId: AUTRE, blockedUserId: MOI },
    ]);
  });

  it("la lecture rend vrai dans les deux sens, et faux pour soi-même", async () => {
    const { db } = faireBase([{ blockerUserId: AUTRE, blockedUserId: MOI, createdAt: LE_15 }]);
    await expect(affaireBloquee(db, MOI, AUTRE)).resolves.toBe(true);
    await expect(affaireBloquee(db, AUTRE, MOI)).resolves.toBe(true);
    await expect(affaireBloquee(db, MOI, TIERS)).resolves.toBe(false);
    // Un membre n'est pas bloqué avec lui-même — et on ne va pas le demander à Mongo.
    await expect(affaireBloquee(db, MOI, MOI)).resolves.toBe(false);
    await expect(affaireBloquee(db, "", AUTRE)).resolves.toBe(false);
  });
});

describe("BLO-03 — un blocage est un ÉTAT, pas un événement", () => {
  it("bloquer deux fois rend le même état sans échouer", async () => {
    const { db, lignes } = faireBase();
    const service = makeBlockService({ db });
    const un = await service.createBlock(MOI, "awa-f");
    expect(un.alreadyBlocked).toBe(false);
    const deux = await service.createBlock(MOI, "awa-f");
    expect(deux.alreadyBlocked).toBe(true);
    // *Un geste que l'interface peut rejouer après une coupure réseau ne doit
    // pas rendre 409* — et il ne doit pas non plus créer une seconde ligne.
    expect(lignes).toHaveLength(1);
    // La date servie est celle du blocage EXISTANT, pas celle de la demande.
    expect(deux.block.createdAt).toBe(un.block.createdAt);
  });

  it("débloquer ce qui n'est pas bloqué ne refuse pas", async () => {
    const { db, lignes } = faireBase();
    const service = makeBlockService({ db });
    await expect(service.removeBlock(MOI, "awa-f")).resolves.toEqual({ items: [], total: 0 });
    expect(lignes).toHaveLength(0);
  });

  it("et le cycle bloquer → débloquer → bloquer repart proprement", async () => {
    const { db, lignes } = faireBase();
    const service = makeBlockService({ db });
    await service.createBlock(MOI, "awa-f");
    await service.removeBlock(MOI, "awa-f");
    expect(lignes).toHaveLength(0);
    const encore = await service.createBlock(MOI, "awa-f");
    expect(encore.alreadyBlocked).toBe(false);
  });
});

describe("BLO-04 — silencieux : aucun e-mail, aucun événement sortant", () => {
  it("le service ne connaît ni mailer ni publieur", () => {
    // Le signalement, lui, envoie un accusé de réception. La différence est
    // délibérée : *dire à quelqu'un qu'il a été bloqué transforme une mise à
    // distance en motif de représailles* (doctrine SIG-04).
    //
    // On épingle l'ABSENCE par la forme de la dépendance : le service ne prend
    // qu'une base. Un jour où quelqu'un ajoutera un envoi, il devra ajouter un
    // paramètre, et cette fiche rougira.
    const service = makeBlockService({ db: faireBase().db });
    expect(Object.keys(service).sort()).toEqual(["createBlock", "listBlocks", "removeBlock"]);
  });
});

describe("BLO-05 — la lecture est ORIENTÉE : on liste ce qu'on a posé", () => {
  it("la liste rend les membres bloqués PAR moi, avec leur nom public", async () => {
    const { db } = faireBase(
      [
        { blockerUserId: MOI, blockedUserId: AUTRE, createdAt: LE_15 },
        { blockerUserId: TIERS, blockedUserId: MOI, createdAt: LE_15 }, // subi : jamais servi
      ],
      [membre(AUTRE, "awa-f", "awa", "de la fontaine"), membre(TIERS, "zed", "Zed", "Zed")]
    );
    const liste = await makeBlockService({ db }).listBlocks(MOI);
    expect(liste.total).toBe(1);
    expect(liste.items[0].userSlug).toBe("awa-f");
    // Le nom PUBLIC, mis en forme par `@packages/noms` : une initiale qui n'est
    // pas une particule (« Awa F. », jamais « Awa d. »).
    expect(liste.items[0].displayName).toBe("Awa F.");
  });

  it("servir les blocages SUBIS apprendrait au membre qu'il est bloqué", async () => {
    const { db } = faireBase([{ blockerUserId: TIERS, blockedUserId: MOI, createdAt: LE_15 }], [membre(TIERS, "zed")]);
    const liste = await makeBlockService({ db }).listBlocks(MOI);
    expect(liste.items).toEqual([]);
  });

  it("un membre supprimé depuis sort de la liste sans la casser", async () => {
    // D63 — après effacement, le compte est anonymisé et sa page publique
    // n'existe plus : le blocage perd son objet. La ligne reste en base (on
    // n'écrit rien que personne n'a demandé) mais elle ne s'affiche plus.
    const { db } = faireBase([{ blockerUserId: MOI, blockedUserId: AUTRE, createdAt: LE_15 }], []);
    const liste = await makeBlockService({ db }).listBlocks(MOI);
    expect(liste).toEqual({ items: [], total: 0 });
  });
});

describe("la cible se résout par son SLUG, et une cible invisible est un 404", () => {
  it("un slug inconnu refuse par 404 USER_NOT_FOUND", async () => {
    const { db } = faireBase([], []);
    await expect(makeBlockService({ db }).createBlock(MOI, "fantome")).rejects.toMatchObject({
      statusCode: 404,
      details: { code: "USER_NOT_FOUND" },
    });
  });

  it("se bloquer soi-même refuse par OWN_TARGET", async () => {
    const { db } = faireBase([], [membre(MOI, "moi-meme")]);
    await expect(makeBlockService({ db }).createBlock(MOI, "moi-meme")).rejects.toMatchObject({
      details: { code: "OWN_TARGET" },
    });
  });
});

describe("D244 2A — ce que la RECHERCHE doit écarter", () => {
  it("les deux sens, dédoublonnés, et jamais soi-même", () => {
    const blocages = [
      { blockerUserId: MOI, blockedUserId: AUTRE },
      { blockerUserId: TIERS, blockedUserId: MOI },
      { blockerUserId: AUTRE, blockedUserId: MOI }, // doublon de sens inverse
      { blockerUserId: MOI, blockedUserId: MOI }, // donnée abîmée
    ];
    const hors = aEcarterPour(MOI, blocages).sort();
    expect(hors).toEqual([AUTRE, TIERS].sort());
    // *Une donnée abîmée ne doit pas vider une recherche* : un auto-blocage en
    // base ferait disparaître les propres trajets du lecteur de sa recherche.
    expect(hors).not.toContain(MOI);
  });

  it("le `where` du membre couvre ses deux rôles", () => {
    expect(ouPourLeMembre(MOI).OR).toEqual([{ blockerUserId: MOI }, { blockedUserId: MOI }]);
  });

  it("un visiteur NON connecté n'est pas filtré — et la base n'est pas lue", async () => {
    let lectures = 0;
    const db = { userBlock: { async findMany() { lectures++; return []; } } } as unknown as BlocageDb;
    await expect(membresEcartesPour(db, null)).resolves.toEqual([]);
    await expect(membresEcartesPour(db, undefined)).resolves.toEqual([]);
    await expect(membresEcartesPour(db, "")).resolves.toEqual([]);
    // La recherche anonyme est le cas NOMINAL : lui faire payer une requête
    // Mongo par appel serait une régression de performance invisible.
    expect(lectures).toBe(0);
  });

  it("et un lecteur connecté sans aucun blocage rend une liste vide", async () => {
    const { db } = faireBase();
    await expect(membresEcartesPour(db, MOI)).resolves.toEqual([]);
  });
});
