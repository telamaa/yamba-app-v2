/**
 * dictionnaire-anglais.spec.ts — aucune phrase française dans le dictionnaire anglais
 * =====================================================================================
 * **Né d'un défaut trouvé en passant, et qui vivait depuis des mois.** Le dictionnaire
 * ANGLAIS portait deux valeurs en FRANÇAIS :
 *
 *     publish.title = "Publie ton trajet"
 *     publish.body  = "Tes kilos libres rapportent."
 *
 * ── POURQUOI AUCUN CONTRÔLE NE POUVAIT LE VOIR ──────────────────────────────────────
 * Le contrôle i18n de la CI compare les deux dictionnaires **entre eux** : il vérifie
 * que FR et EN ont les mêmes CLÉS. Deux clés présentes dans les deux fichiers sont un
 * miroir parfait, quel que soit le contenu. *Un miroir vérifie la forme, jamais la
 * langue.* Et `tsc` voit deux chaînes.
 *
 * Il ne restait que l'œil d'un anglophone sur un écran précis — autrement dit personne.
 *
 * ── CE QUE CETTE FICHE PEUT, ET CE QU'ELLE NE PEUT PAS ──────────────────────────────
 * Elle ne détecte pas « une mauvaise traduction » : cela demande un traducteur. Elle
 * détecte **du français resté dans le fichier anglais**, par des marqueurs qui
 * n'existent pas en anglais — et c'est exactement la forme que prend l'oubli : *on ne
 * traduit pas à moitié, on oublie de traduire.*
 *
 * Les marqueurs sont choisis pour ne produire AUCUN faux positif sur de l'anglais :
 * les lettres accentuées françaises, et une liste de mots courts sans homographe
 * anglais. *Un faux positif dans un balayage coûte autant qu'un trou, parce qu'on
 * finit par le désactiver* (D110).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * **Les DEUX fronts, et c'est là que le balayage paie.** Le site porte trente
 * namespaces contre huit pour le téléphone : si un oubli de traduction existe quelque
 * part, c'est statistiquement là. Lu avec `readFileSync` et jamais par un `import` —
 * un `import` à travers une frontière de projet est une dépendance de BUILD (D93).
 */
const FRONTS = [
  { nom: 'mobile', dossier: resolve(__dirname, '..', '..', 'messages', 'en') },
  { nom: 'user-ui', dossier: resolve(__dirname, '..', '..', '..', 'user-ui', 'messages', 'en') },
] as const;

/** Les accents qui n'existent pas dans un mot anglais courant. */
const ACCENTS = /[àâäéèêëîïôöùûüÿçœ]/i;

/**
 * Des mots français sans homographe anglais. `nous`, `pour`, `avec`… sont volontairement
 * ABSENTS de cette liste quand un doute existe : on préfère rater un oubli que rougir
 * sur une phrase anglaise correcte.
 */
const MOTS = /(?:^|[\s"'(])(?:ton|tes|votre|vos|tu |nous |avec |pour |dans |une |des |les |est |sont |déjà|ici|aucun|aucune|réessaie|c'est|n'est|qu'un|d'un)(?=[\s,.;:!?)'"]|$)/i;

type Trouvaille = { fichier: string; cle: string; valeur: string };

/**
 * **Les phrases anglaises que le détecteur accuse à tort, et leur raison.**
 *
 * Premier passage : **un seul faux positif**, et il est instructif —
 * `« For example: Joséphine's iPhone »` est de l'anglais parfait, et l'accent est dans
 * un **nom propre**. La tentation est d'affaiblir le détecteur (ignorer les mots
 * capitalisés) ; ce serait rater « Réessaie plus tard ».
 *
 * *On nomme l'exception plutôt que d'émousser l'outil* — patron du recensement d'A224
 * lot 5 : la raison est obligatoire, et **une exception qui nomme une clé devenue
 * innocente rougit** (sinon elle survit à son objet).
 */
const EXCEPTIONS: Record<string, string> = {
  'user-ui/auth.json › passkeys.namePlaceholder':
    "Un prénom français en exemple dans une phrase anglaise : l'accent est dans un NOM PROPRE, pas dans du texte oublié.",
  // Deuxième exception, trouvée par R72 ③ le 18/12/2026, et de la MÊME famille :
  // « café » est un emprunt entré dans l'anglais courant AVEC son accent (Oxford,
  // Merriam-Webster), pas du français resté dans le fichier. La phrase migrée est
  // « Details (e.g. T2E departures hall, café at the station…) », identique mot
  // pour mot au ternaire `isFr` qu'elle remplace : le détecteur ne la voit que
  // parce qu'elle a changé de FICHIER, pas parce qu'elle a changé de langue.
  'user-ui/createTrip.json › locationDetailsPlaceholder':
    "« café » est un emprunt lexicalisé en anglais, qui s'écrit avec son accent : l'accent n'est pas du français oublié.",
};

const clefDe = (t: Trouvaille) => `${t.fichier} › ${t.cle}`;

function phrasesSuspectes(dossier: string, front: string): Trouvaille[] {
  const trouvees: Trouvaille[] = [];
  for (const fichier of readdirSync(dossier).filter((f) => f.endsWith('.json'))) {
    const racine = JSON.parse(readFileSync(join(dossier, fichier), 'utf8')) as unknown;
    const marche = (noeud: unknown, cle: string) => {
      if (noeud !== null && typeof noeud === 'object') {
        for (const [k, v] of Object.entries(noeud as Record<string, unknown>)) {
          marche(v, cle === '' ? k : `${cle}.${k}`);
        }
        return;
      }
      if (typeof noeud !== 'string') return;
      // Un gabarit ICU (`{count, plural, …}`) porte des mots-clés qui ne sont ni
      // français ni anglais : on ne cherche que dans le texte, pas dans la syntaxe.
      const texte = noeud.replace(/\{[^}]*\}/g, ' ');
      if (ACCENTS.test(texte) || MOTS.test(texte)) {
        trouvees.push({ fichier: `${front}/${fichier}`, cle, valeur: noeud });
      }
    };
    marche(racine, '');
  }
  return trouvees;
}

describe('le dictionnaire ANGLAIS ne contient pas de français', () => {
  it.each(FRONTS.map((f) => [f.nom, f.dossier] as const))(
    '%s — le balayage a bien lu les dictionnaires',
    (_nom, dossier) => {
      // Une fiche qui compte doit prouver qu'elle a compté : un chemin cassé la
      // rendrait verte en ne lisant rien.
      expect(readdirSync(dossier).filter((f) => f.endsWith('.json')).length).toBeGreaterThanOrEqual(5);
    }
  );

  it.each(FRONTS.map((f) => [f.nom, f.dossier] as const))(
    '%s — aucune valeur ne porte de marqueur français',
    (nom, dossier) => {
      const suspectes = phrasesSuspectes(dossier, nom).filter((t) => !(clefDe(t) in EXCEPTIONS));
      // Le message d'échec NOMME les clés : *un balayage dont l'échec ne dit pas où
      // chercher se relance à l'aveugle.*
      expect(suspectes.map((t) => `${clefDe(t)} = « ${t.valeur.slice(0, 70)} »`)).toEqual([]);
    }
  );

  it('chaque exception porte une raison, et une raison est une phrase', () => {
    for (const raison of Object.values(EXCEPTIONS)) {
      expect(raison.length).toBeGreaterThan(20);
    }
  });

  it('aucune exception ne survit à son objet', () => {
    /**
     * Si la phrase est corrigée ou la clé supprimée, l'exception devient un mensonge
     * silencieux : elle continue d'excuser quelque chose qui n'existe plus.
     */
    const toutes = FRONTS.flatMap((f) => phrasesSuspectes(f.dossier, f.nom)).map(clefDe);
    expect(Object.keys(EXCEPTIONS).filter((c) => !toutes.includes(c))).toEqual([]);
  });

  it('et le détecteur détecte VRAIMENT — contre-épreuve intégrée', () => {
    /**
     * **Un détecteur qu'on n'éprouve pas est un détecteur qu'on croit.** Celui-ci est
     * confronté aux deux chaînes réellement trouvées (elles vivaient dans
     * `tabs.json`), plus trois phrases anglaises qui ne doivent PAS le déclencher.
     */
    expect(ACCENTS.test('Publie ton trajet')).toBe(false); // pas d'accent…
    expect(MOTS.test('Publie ton trajet')).toBe(true); // …mais « ton » le trahit
    expect(ACCENTS.test('Tes kilos libres rapportent.')).toBe(false);
    expect(MOTS.test('Tes kilos libres rapportent.')).toBe(true); // « Tes »

    for (const anglais of [
      'Publish your trip',
      'Your spare kilos earn.',
      'Nothing to do. You are up to date.',
      'Requests received',
      'No unread messages',
    ]) {
      expect(ACCENTS.test(anglais)).toBe(false);
      expect(MOTS.test(anglais)).toBe(false);
    }
  });
});
