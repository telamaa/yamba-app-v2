/**
 * verifier-la-fraicheur.ts — le BRANCHEMENT de la garde (D234).
 * ================================================================
 * La règle est dans `fraicheur-du-client.ts`, **pure** et éprouvée. Ici, il n'y
 * a que ce qui ne peut pas l'être : trouver le schéma sur le disque, lire le
 * DMMF du client chargé, et décider d'arrêter.
 *
 * ── DEUX DÉCISIONS QUI NE SE LISENT PAS ─────────────────────────────────────
 *
 * **① ELLE S'EFFACE QUAND ELLE NE PEUT PAS MESURER.** Le schéma n'est pas
 * toujours lisible à l'exécution : un bundle webpack déployé, un conteneur sans
 * le dépôt. Introuvable, la garde **se tait et laisse démarrer**.
 *
 * *Une garde qui ne peut pas mesurer le dit et s'écarte ; elle ne devine pas,
 * et elle ne bloque pas sur son propre aveuglement.*
 *
 * **② ELLE REFUSE DE DÉMARRER, elle n'avertit pas.** Un service qui démarre
 * avec un client périmé rend des 500 à l'utilisateur, et le message ne nomme
 * jamais la cause — dix-huit fois le 06/12. Un service qui refuse de démarrer
 * rend une ligne au développeur, avec les champs manquants et la commande.
 *
 * *Entre échouer tôt avec la cause et échouer tard sans elle, il n'y a pas
 * d'arbitrage.*
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import {
  champsDuClient,
  champsDuSchema,
  ecartsDeFraicheur,
  messageDeFraicheur,
} from './fraicheur-du-client';

/**
 * Le schéma, cherché EN REMONTANT depuis plusieurs points de départ.
 *
 * Les services ne sont pas lancés depuis le même endroit : `nx serve` part de
 * la racine de l'espace de travail, `scripts/smoke-services.sh` lance
 * `node dist/main.js` depuis `apps/<service>`. On remonte donc depuis le
 * répertoire courant ET depuis celui du module, plutôt que de supposer l'un
 * des deux.
 */
export function trouverLeSchema(departs: readonly string[] = [process.cwd(), __dirname]): string | null {
  for (const depart of departs) {
    let courant = resolve(depart);
    // Au plus quelques niveaux : au-delà on sort de l'espace de travail, et
    // remonter jusqu'à la racine du disque n'a jamais trouvé un schéma.
    for (let i = 0; i < 8; i += 1) {
      const candidat = join(courant, 'prisma', 'schema.prisma');
      if (existsSync(candidat)) return candidat;
      const parent = dirname(courant);
      if (parent === courant) break;
      courant = parent;
    }
  }
  return null;
}

/** Ce que la garde a fait — rendu pour que l'appelant puisse le journaliser. */
export type VerdictDeFraicheur =
  | { verdict: 'a-jour'; blocs: number }
  | { verdict: 'non-mesurable'; raison: string }
  | { verdict: 'perime'; message: string };

export function evaluerLaFraicheur(
  dmmf: Parameters<typeof champsDuClient>[0],
  cheminDuSchema: string | null = trouverLeSchema()
): VerdictDeFraicheur {
  if (cheminDuSchema === null) {
    return { verdict: 'non-mesurable', raison: 'prisma/schema.prisma introuvable' };
  }
  let source: string;
  try {
    source = readFileSync(cheminDuSchema, 'utf8');
  } catch {
    // Illisible vaut introuvable : on ne bloque pas sur ce qu'on ne sait pas lire.
    return { verdict: 'non-mesurable', raison: `${cheminDuSchema} illisible` };
  }

  const schema = champsDuSchema(source);
  const client = champsDuClient(dmmf);
  const ecarts = ecartsDeFraicheur(schema, client);
  if (ecarts.length === 0) return { verdict: 'a-jour', blocs: Object.keys(schema).length };
  return { verdict: 'perime', message: messageDeFraicheur(ecarts) };
}

/**
 * À appeler en TÊTE de `main.ts`, comme `initSentry`.
 *
 * **Pas à l'import du singleton**, qui est lu par des centaines de fiches et
 * par les seeds : *une garde posée sur un chemin partagé devient un obstacle
 * partagé.*
 */
export function verifierLaFraicheurDuClient(service: string): void {
  // L'import est fait ICI, et non en tête de fichier : ce module est lu par sa
  // fiche, qui ne doit pas avoir besoin d'un client généré pour éprouver une
  // règle pure.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { Prisma } = require('@prisma/client') as { Prisma: { dmmf: Parameters<typeof champsDuClient>[0] } };

  const resultat = evaluerLaFraicheur(Prisma.dmmf);
  if (resultat.verdict === 'perime') {
    // eslint-disable-next-line no-console
    console.error(`[${service}] ${resultat.message}`);
    process.exit(1);
  }
  if (resultat.verdict === 'non-mesurable') {
    // Une ligne, pas un avertissement bruyant : c'est le cas NORMAL en
    // production, où le dépôt n'est pas déployé à côté du bundle.
    // eslint-disable-next-line no-console
    console.info(`[${service}] fraîcheur du client Prisma non vérifiée (${resultat.raison})`);
  }
}
