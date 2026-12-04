#!/usr/bin/env node
/**
 * verifier-la-configuration.mjs — un build sans sa configuration ne part pas (D194)
 * ==================================================================================
 * Branché sur `eas-build-pre-install`, le point d'accroche documenté d'EAS, qui
 * s'exécute **avant `npm install`** sur le serveur de build.
 *
 * **POURQUOI ICI ET PAS AU DÉMARRAGE DE L'APP.** Un défaut de configuration
 * découvert par un membre est une panne ; découvert par le build, c'est une
 * ligne de journal. Faire échouer l'app au démarrage punirait le membre d'une
 * faute d'exploitation — et D144 a tranché l'inverse : un fournisseur non
 * configuré se DÉCLARE indisponible, il ne casse pas l'écran.
 *
 * **IL NE DÉCIDE RIEN.** Le recensement vit dans `src/lib/configuration-du-build.ts`
 * et la liste des profils dans `eas.json` : ce fichier les lit. *Une liste qui
 * vit dans le script qui la vérifie ne protège que ce script.*
 *
 * **IL N'AFFICHE AUCUNE VALEUR**, seulement des noms : un journal de build se lit
 * à plusieurs.
 *
 * Hors d'EAS (`EAS_BUILD_PROFILE` absent) il ne fait rien : un `npm install`
 * local n'a aucune raison d'exiger une configuration de production.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const MOBILE = join(ICI, '..');

/**
 * Le recensement, lu depuis sa source TypeScript.
 *
 * Pas d'`import` : ce script tourne avant `npm install`, donc sans
 * transpilateur. On extrait les deux choses dont on a besoin — les noms et leur
 * exigence — et **on vérifie qu'on a extrait quelque chose** : un recensement
 * lu à vide ferait passer n'importe quel build.
 */
function recensement() {
  const source = readFileSync(join(MOBILE, 'src/lib/configuration-du-build.ts'), 'utf8');
  const entrees = [...source.matchAll(/nom:\s*'([A-Z0-9_]+)',\s*\n\s*exigence:\s*'(requise|optionnelle)'/g)]
    .map((m) => ({ nom: m[1], exigence: m[2] }));
  if (entrees.length === 0) {
    throw new Error(
      'configuration-du-build.ts : aucune variable lue. Le format du recensement a changé — ' +
        "c'est ce script qu'il faut relire, pas le recensement."
    );
  }
  return entrees;
}

/** Le profil courant, tel qu'`eas.json` le décrit (jamais recopié ici). */
function profilCourant(nom) {
  const eas = JSON.parse(readFileSync(join(MOBILE, 'eas.json'), 'utf8'));
  const profil = eas.build?.[nom];
  if (!profil) return undefined;
  // `extends` : un profil hérite de son parent (development-simulator, par ex.)
  const parent = profil.extends ? eas.build?.[profil.extends] : undefined;
  return { ...parent, ...profil };
}

function principal() {
  const nomDuProfil = process.env.EAS_BUILD_PROFILE;
  if (!nomDuProfil) {
    // Installation locale : rien à exiger.
    return 0;
  }

  const profil = profilCourant(nomDuProfil);
  if (!profil) {
    console.error(
      `[configuration] profil « ${nomDuProfil} » introuvable dans eas.json — ` +
        'le build continue, mais personne ne peut dire ce qu’il embarque.'
    );
    return 0;
  }

  // Un client de développement prend son JavaScript du Metro LOCAL : ses
  // variables viennent de la machine du développeur, pas d'EAS.
  if (profil.developmentClient === true) {
    console.log(`[configuration] profil « ${nomDuProfil} » : client de développement, rien à exiger.`);
    return 0;
  }

  const requises = recensement().filter((v) => v.exigence === 'requise');
  const manquantes = requises.filter(({ nom }) => {
    const valeur = process.env[nom];
    return valeur === undefined || valeur.trim() === '';
  });

  if (manquantes.length === 0) {
    console.log(
      `[configuration] profil « ${nomDuProfil} » : les ${requises.length} variables requises sont présentes.`
    );
    return 0;
  }

  console.error('');
  console.error('╭─ BUILD REFUSÉ — configuration incomplète ────────────────────────────');
  console.error(`│ Profil : ${nomDuProfil} (build autonome : il EMBARQUE son JavaScript)`);
  console.error('│');
  for (const { nom } of manquantes) {
    console.error(`│   ✗ ${nom}`);
  }
  console.error('│');
  console.error('│ Sans elles, l’app part et échoue chez le membre en erreur réseau muette :');
  console.error('│ `base-url.ts` retombe sur http://localhost:8080/api, c’est-à-dire sur le');
  console.error('│ téléphone lui-même. Mieux vaut refuser le build que livrer cela.');
  console.error('│');
  console.error('│ À faire : EAS → Environment variables → environnement du profil,');
  console.error(`│ ou \`eas env:create --environment ${profil.environment ?? nomDuProfil}\`.`);
  console.error('╰──────────────────────────────────────────────────────────────────────');
  console.error('');
  return 1;
}

process.exit(principal());
