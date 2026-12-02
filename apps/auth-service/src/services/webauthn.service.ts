/**
 * webauthn.service.ts — enregistrer, lister, révoquer et vérifier une clé d'accès
 * ================================================================================
 * **Ce service ne décide de rien** : les décisions sont dans `lib/webauthn.rules.ts`
 * (pures, éprouvées), la cryptographie est dans `@simplewebauthn/server` (14.1.0,
 * bibliothèque de référence du domaine). Il reste ici ce qui ne peut pas être
 * pur : appeler la bibliothèque, écrire en base, poser un défi en Redis.
 *
 * **Toutes les dépendances sont INJECTÉES** — forme de `social-auth.service.ts`
 * et `report.service.ts`. Une fiche peut donc jouer les quatre cérémonies avec
 * une `Map` pour Redis et deux objets pour Prisma, sans Mongo ni navigateur.
 *
 * ── Ce que ce service NE fait pas, et pourquoi ──────────────────────────────
 * · **Il ne stocke aucune donnée biométrique.** C'est structurel, pas un choix :
 *   l'empreinte ou le visage ne quittent jamais l'enclave sécurisée de
 *   l'appareil. Yamba ne reçoit qu'une **clé publique** et une **signature** —
 *   avec lesquelles on vérifie, jamais on n'imite (D153).
 * · **Il ne remplace pas le mot de passe.** Une clé d'accès est un chemin de
 *   PLUS. Le code par e-mail (D96) et le mot de passe (D97) restent ouverts :
 *   c'est l'exigence du cahier, et `restePlusAucuneClef` existe pour le DIRE au
 *   membre plutôt que pour lui refuser la révocation.
 * · **Il ne crée pas de compte.** Une clé se pose sur un compte existant, dans
 *   une fenêtre sudo (D65). Pas de parcours d'inscription par clé d'accès : il
 *   faudrait une adresse e-mail vérifiée, que la cérémonie ne fournit pas.
 */
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import { randomUUID } from "crypto";
import {
  DUREE_DU_DEFI_S,
  cleDuDefi,
  compteurAcceptable,
  nomDeLaClef,
  projeterLaClef,
  type ClefPourLeMembre,
  type HoteDeClef,
} from "../lib/webauthn.rules";

/* ══ Les dépendances, nommées ════════════════════════════════════════════ */

/** Le strict minimum d'ioredis dont ce service a besoin. Une `Map` suffit en fiche. */
export type MagasinDeDefis = {
  set(key: string, value: string, mode: "EX", seconds: number): Promise<unknown>;
  get(key: string): Promise<string | null>;
  del(key: string): Promise<unknown>;
};

/** La ligne telle qu'elle vit en base (modèle `WebAuthnCredential`). */
export type ClefEnBase = {
  id: string;
  userId: string;
  credentialId: string;
  publicKey: string;
  counter: number;
  transports: string[];
  deviceType: string;
  backedUp: boolean;
  name: string;
  aaguid: string | null;
  createdAt: Date;
  lastUsedAt: Date | null;
};

export type DepotDeClefs = {
  findMany(args: { where: { userId: string }; orderBy: { createdAt: "desc" } }): Promise<ClefEnBase[]>;
  findUnique(args: { where: { credentialId: string } }): Promise<ClefEnBase | null>;
  findFirst(args: { where: { id: string; userId: string } }): Promise<ClefEnBase | null>;
  create(args: { data: Omit<ClefEnBase, "id" | "createdAt"> & { lastUsedAt: Date | null } }): Promise<ClefEnBase>;
  update(args: { where: { id: string }; data: { counter?: number; lastUsedAt?: Date; name?: string } }): Promise<ClefEnBase>;
  delete(args: { where: { id: string } }): Promise<unknown>;
  count(args: { where: { userId: string } }): Promise<number>;
};

export type DepsWebAuthn = {
  clefs: DepotDeClefs;
  defis: MagasinDeDefis;
  /** Résolu UNE fois au démarrage par `resoudreLHote` — jamais relu ici. */
  hote: HoteDeClef;
  /** Le nom que l'appareil affiche dans sa propre liste de clés. */
  rpName: string;
  /** Injecté pour que les fiches n'aient pas à attendre l'horloge. */
  maintenant?: () => Date;
};

const horloge = (deps: DepsWebAuthn) => (deps.maintenant ?? (() => new Date()))();

/* ══ Les refus, typés pour le client (A146) ══════════════════════════════ */

/**
 * Le service ne construit pas d'`AppError` : il rend un **refus nommé**, et le
 * contrôleur le traduit en HTTP. C'est ce qui permet aux fiches de lire la
 * raison sans monter Express — et au contrôleur de rester le seul endroit qui
 * connaisse les codes de statut.
 */
export type RefusWebAuthn =
  | "CHALLENGE_EXPIRED"
  | "PASSKEY_VERIFICATION_FAILED"
  | "PASSKEY_UNKNOWN"
  | "PASSKEY_COUNTER_REGRESSION"
  | "PASSKEY_ALREADY_REGISTERED";

export class ErreurWebAuthn extends Error {
  constructor(readonly code: RefusWebAuthn, message: string) {
    super(message);
    this.name = "ErreurWebAuthn";
  }
}

/* ══ ① Enregistrer une clé : les options ═════════════════════════════════ */

export async function optionsDEnregistrement(
  deps: DepsWebAuthn,
  membre: { id: string; email: string; firstName: string; lastName: string }
) {
  const existantes = await deps.clefs.findMany({ where: { userId: membre.id }, orderBy: { createdAt: "desc" } });

  const options = await generateRegistrationOptions({
    rpName: deps.rpName,
    rpID: deps.hote.rpID,
    // Ce que l'appareil affichera dans SA liste de clés : le membre doit s'y
    // reconnaître sans deviner. L'adresse e-mail est ce qu'il connaît de Yamba.
    userName: membre.email,
    userDisplayName: `${membre.firstName} ${membre.lastName}`.trim() || membre.email,
    // L'identifiant de compte côté appareil. **Jamais l'adresse e-mail** : un
    // changement d'adresse (D65) ne doit pas casser les clés déjà posées.
    userID: isoBase64URL.toBuffer(isoBase64URL.fromUTF8String(membre.id)),
    attestationType: "none", // Yamba n'a aucun besoin de savoir QUI fabrique la clé.
    // **Ne pas proposer un appareil déjà enregistré** : sans cette liste, le
    // membre pose une deuxième clé sur le même téléphone et croit avoir ajouté
    // un appareil. Le navigateur refuse alors proprement.
    excludeCredentials: existantes.map((c) => ({ id: c.credentialId, transports: c.transports })),
    authenticatorSelection: {
      // `required` des deux côtés, et c'est l'exigence du cahier :
      // · `residentKey` — la clé vit DANS l'appareil, donc la reconnexion peut
      //   se faire sans saisir d'adresse (c'est tout l'intérêt sur le site) ;
      // · `userVerification` — **un geste biométrique ou un code d'appareil
      //   RÉUSSI est obligatoire**. Sans cela, une clé s'enregistrerait par
      //   simple présence, et « activer Face ID » n'aurait rien vérifié.
      residentKey: "required",
      userVerification: "required",
    },
  });

  await deps.defis.set(cleDuDefi(membre.id, "registration"), options.challenge, "EX", DUREE_DU_DEFI_S);
  return options;
}

/* ══ ② Enregistrer une clé : la vérification ═════════════════════════════ */

export async function verifierLEnregistrement(
  deps: DepsWebAuthn,
  membre: { id: string },
  entree: { response: RegistrationResponseJSON; name?: string | null; nomParDefaut: string }
): Promise<{ clef: ClefPourLeMembre }> {
  const cle = cleDuDefi(membre.id, "registration");
  const defi = await deps.defis.get(cle);
  if (!defi) throw new ErreurWebAuthn("CHALLENGE_EXPIRED", "The passkey challenge has expired. Start again.");

  // **Le défi est consommé AVANT la vérification, et quoi qu'elle dise.** Un
  // défi qui survit à un échec est rejouable : c'est exactement ce que la
  // spécification interdit. *Un usage unique qui n'est unique qu'en cas de
  // succès n'est pas un usage unique.*
  await deps.defis.del(cle);

  let verifie: Awaited<ReturnType<typeof verifyRegistrationResponse>>;
  try {
    verifie = await verifyRegistrationResponse({
      response: entree.response,
      expectedChallenge: defi,
      expectedOrigin: deps.hote.origin,
      expectedRPID: deps.hote.rpID,
      requireUserVerification: true, // le geste biométrique, exigé ici AUSSI
    });
  } catch (e) {
    // Le motif exact (signature, origine, format d'attestation) reste SERVEUR :
    // il n'apprend rien au membre et renseigne un attaquant.
    throw new ErreurWebAuthn("PASSKEY_VERIFICATION_FAILED", (e as Error).message);
  }

  if (!verifie.verified) throw new ErreurWebAuthn("PASSKEY_VERIFICATION_FAILED", "Passkey registration could not be verified.");

  const info = verifie.registrationInfo;
  const deja = await deps.clefs.findUnique({ where: { credentialId: info.credential.id } });
  if (deja) throw new ErreurWebAuthn("PASSKEY_ALREADY_REGISTERED", "This device already holds a passkey for this account.");

  const creee = await deps.clefs.create({
    data: {
      userId: membre.id,
      credentialId: info.credential.id,
      publicKey: isoBase64URL.fromBuffer(info.credential.publicKey),
      counter: info.credential.counter,
      transports: info.credential.transports ?? [],
      deviceType: info.credentialDeviceType,
      backedUp: info.credentialBackedUp,
      name: nomDeLaClef(entree.name, entree.nomParDefaut),
      aaguid: info.aaguid || null,
      // **Écrit explicitement à `null`** : un champ ABSENT n'est filtrable par
      // aucune requête Prisma+Mongo — piège payé sept fois dans ce dépôt.
      lastUsedAt: null,
    },
  });

  return { clef: projeterLaClef(creee) };
}

/* ══ ③ Lister et révoquer ════════════════════════════════════════════════ */

export async function listerLesClefs(deps: DepsWebAuthn, userId: string): Promise<ClefPourLeMembre[]> {
  const clefs = await deps.clefs.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  return clefs.map(projeterLaClef);
}

/**
 * Révoquer. **404 si la clé n'est pas la sienne** et non 403 : répondre 403
 * confirmerait qu'elle existe chez quelqu'un d'autre (règle du dépôt sur la
 * sémantique 403/404).
 */
export async function revoquerUneClef(
  deps: DepsWebAuthn,
  userId: string,
  id: string
): Promise<{ plusAucuneClef: boolean }> {
  const clef = await deps.clefs.findFirst({ where: { id, userId } });
  if (!clef) throw new ErreurWebAuthn("PASSKEY_UNKNOWN", "Passkey not found.");

  const avant = await deps.clefs.count({ where: { userId } });
  await deps.clefs.delete({ where: { id } });
  return { plusAucuneClef: avant <= 1 };
}

/** Renommer : le membre est le seul à écrire ce texte, et le seul à le lire. */
export async function renommerUneClef(
  deps: DepsWebAuthn,
  userId: string,
  id: string,
  nom: string
): Promise<ClefPourLeMembre> {
  const clef = await deps.clefs.findFirst({ where: { id, userId } });
  if (!clef) throw new ErreurWebAuthn("PASSKEY_UNKNOWN", "Passkey not found.");
  const mise = await deps.clefs.update({ where: { id }, data: { name: nomDeLaClef(nom, clef.name) } });
  return projeterLaClef(mise);
}

/* ══ ④ Se connecter avec une clé : les options ═══════════════════════════ */

/**
 * **Aucune adresse n'est demandée, et aucune n'est révélée.** On ne passe pas
 * d'`allowCredentials` : la clé est « découvrable » (`residentKey: required` à
 * l'enregistrement), donc c'est l'APPAREIL qui propose les comptes qu'il
 * connaît. Demander l'adresse d'abord serait un oracle d'existence de compte —
 * le défaut ANO-API-18, transposé.
 *
 * Le membre étant inconnu à cet instant, le défi est porté par un
 * **identifiant de cérémonie** tiré au hasard, rendu au client qui le renvoie.
 * Il n'est pas un secret : le secret, c'est la signature.
 */
export async function optionsDAuthentification(deps: DepsWebAuthn) {
  const options = await generateAuthenticationOptions({
    rpID: deps.hote.rpID,
    userVerification: "required",
  });
  const ceremonie = randomUUID();
  await deps.defis.set(cleDuDefi(ceremonie, "authentication"), options.challenge, "EX", DUREE_DU_DEFI_S);
  return { ceremonyId: ceremonie, options };
}

/* ══ ⑤ Se connecter avec une clé : la vérification ═══════════════════════ */

export async function verifierLAuthentification(
  deps: DepsWebAuthn,
  entree: { ceremonyId: string; response: AuthenticationResponseJSON }
): Promise<{ userId: string; clefId: string }> {
  const cle = cleDuDefi(entree.ceremonyId, "authentication");
  const defi = await deps.defis.get(cle);
  if (!defi) throw new ErreurWebAuthn("CHALLENGE_EXPIRED", "The passkey challenge has expired. Start again.");
  await deps.defis.del(cle); // usage unique, succès ou échec

  const clef = await deps.clefs.findUnique({ where: { credentialId: entree.response.id } });
  // Message volontairement identique à un échec de signature : une clé inconnue
  // et une signature fausse ne se distinguent pas depuis l'extérieur.
  if (!clef) throw new ErreurWebAuthn("PASSKEY_VERIFICATION_FAILED", "Passkey not recognised.");

  let verifie: Awaited<ReturnType<typeof verifyAuthenticationResponse>>;
  try {
    verifie = await verifyAuthenticationResponse({
      response: entree.response,
      expectedChallenge: defi,
      expectedOrigin: deps.hote.origin,
      expectedRPID: deps.hote.rpID,
      credential: {
        id: clef.credentialId,
        publicKey: isoBase64URL.toBuffer(clef.publicKey),
        counter: clef.counter,
        transports: clef.transports,
      },
      requireUserVerification: true,
    });
  } catch (e) {
    throw new ErreurWebAuthn("PASSKEY_VERIFICATION_FAILED", (e as Error).message);
  }

  if (!verifie.verified) throw new ErreurWebAuthn("PASSKEY_VERIFICATION_FAILED", "Passkey could not be verified.");

  // La bibliothèque a déjà refusé un compteur en recul (mesuré :
  // `verifyAuthenticationResponse.js` 177-183). On REFUSE AUSSI ici, avant
  // d'écrire : c'est la règle sous sa forme éprouvée, et c'est elle qui parlera
  // le jour où la bibliothèque changera d'avis.
  const nouveau = verifie.authenticationInfo.newCounter;
  if (!compteurAcceptable(clef.counter, nouveau)) {
    throw new ErreurWebAuthn("PASSKEY_COUNTER_REGRESSION", "Passkey counter went backwards.");
  }

  // **Un garde-fou qu'on ne persiste pas ne garde rien** : sans cette écriture,
  // le compteur resterait à sa valeur d'enregistrement et le rejeu passerait.
  await deps.clefs.update({ where: { id: clef.id }, data: { counter: nouveau, lastUsedAt: horloge(deps) } });

  return { userId: clef.userId, clefId: clef.id };
}
