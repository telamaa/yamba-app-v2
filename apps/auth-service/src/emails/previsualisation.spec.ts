/**
 * previsualisation.spec.ts — on peut VOIR les e-mails, sans en envoyer un seul (R19.14, D268)
 * ================================================================================
 * **POURQUOI CE SCRIPT EXISTE, ET POURQUOI IL EST GARDÉ.**
 *
 * Douze gabarits hérités doivent migrer vers la mise en page commune (R19.5).
 * C'est un changement de **rendu** : *un effet d'interface ne se raisonne pas,
 * il se regarde* (D98). Or rien, dans ce dépôt, ne permettait de voir un e-mail
 * sans en envoyer un.
 *
 * *Une migration de rendu sans moyen de la regarder est une hypothèse
 * déployée.* L'outil vient donc AVANT la migration.
 *
 * ── CE QUE CETTE FICHE GARDE, ET C'EST LA SÉCURITÉ ──────────────────────────
 * **Aucun e-mail ne peut partir d'une prévisualisation.** Ce n'est pas une
 * consigne — c'est une propriété du code, et elle est vérifiée : le script
 * n'appelle aucun fournisseur, n'instancie aucun transport, ne lit aucun
 * secret.
 *
 * La contrainte est écrite noir sur blanc dans R19 : *aucun e-mail réel vers de
 * vrais membres pendant les essais*. Un outil de prévisualisation qui enverrait
 * « juste pour voir » serait le moyen le plus direct de la violer.
 *
 * ── ET LA SORTIE NE POLLUE PAS LE DÉPÔT ─────────────────────────────────────
 * Elle va dans `tmp/`, déjà ignoré. *Des fichiers non suivis qui traînent sont
 * l'endroit où un vrai changement va se cacher* — mesuré le 29/11, où
 * 70 dossiers de résultats ont masqué une ligne modifiée pendant toute une
 * session.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const SCRIPT = join(RACINE, "scripts/previsualiser-emails.ts");

const lire = (chemin: string): string => readFileSync(chemin, "utf-8");
/** Le texte SANS ses commentaires : ils CITENT les noms qu'on interdit. */

describe("la prévisualisation ne peut envoyer aucun e-mail", () => {
  it("le script existe et fait quelque chose", () => {
    expect(lire(SCRIPT).length).toBeGreaterThan(1000);
  });

  it("il n'appelle AUCUN chemin d'envoi", () => {
    // *On vise un usage, jamais une orthographe* : on dépouille les
    // commentaires d'abord, parce qu'ils citent `getEmailProvider()` pour
    // expliquer précisément qu'il n'est jamais appelé.
    const code = sansCommentaires(lire(SCRIPT));
    for (const interdit of [
      "getEmailProvider",
      "sendTransactionalEmail",
      "sendTemplatedEmail",
      "nodemailer",
      "createTransport",
    ]) {
      expect(code).not.toContain(interdit);
    }
  });

  it("il n'ouvre aucune connexion sortante", () => {
    const code = sansCommentaires(lire(SCRIPT));
    expect(code).not.toMatch(/\bfetch\s*\(/);
    expect(code).not.toMatch(/\bhttps?\.request\b/);
    expect(code).not.toMatch(/\bnet\.|\btls\./);
  });

  it("il ne lit aucun secret", () => {
    // Un script de prévisualisation qui lirait `SMTP_PASS` ou `RESEND_API_KEY`
    // n'aurait aucune raison de le faire — sinon celle qu'on lui interdit.
    //
    // **On vise la LECTURE, pas le mot.** Le premier jet interdisait `_KEY`
    // n'importe où et rougissait sur `AUTH_EMAIL_KEYS` : un faux positif, dans
    // un détecteur, pour la septième fois dans ce dépôt. *On vise un usage,
    // jamais une orthographe.*
    const code = sansCommentaires(lire(SCRIPT));
    expect(code).not.toMatch(/process\.env\.(SMTP|RESEND|STRIPE|EMAIL)_/);
    expect(code).not.toMatch(/process\.env\[/);
  });

  it("il n'écrit QUE dans `tmp/`, qui est ignoré par git", () => {
    const code = sansCommentaires(lire(SCRIPT));
    expect(code).toContain('join(process.cwd(), "tmp", "emails")');
    const ignore = lire(join(RACINE, ".gitignore"));
    expect(ignore.split("\n").map((l) => l.trim())).toContain("tmp");
  });

  it("il rend l'objet ET le préheader, parce que c'est ce qu'on voit verrouillé", () => {
    // L'outil doit servir la règle R19.1 : si l'index ne montrait que le corps,
    // il ne permettrait pas de vérifier ce qui s'affiche sur un écran verrouillé.
    const code = sansCommentaires(lire(SCRIPT));
    expect(code).toContain("e.subject");
    expect(code).toContain("e.content.preheader");
  });

  it("il produit les DEUX versions : HTML et texte", () => {
    const code = sansCommentaires(lire(SCRIPT));
    expect(code).toContain("renderTransactionalEmail");
    expect(code).toContain("texteDepuisContenu");
    expect(code).toMatch(/\.html`/);
    expect(code).toMatch(/\.txt`/);
  });

  it("il ÉCRIT les échecs au lieu de les taire", () => {
    // Une entrée qu'on ne sait pas fabriquer est une information. Un `catch`
    // muet transformerait un e-mail manquant en e-mail inexistant.
    const code = sansCommentaires(lire(SCRIPT));
    expect(code).toContain("⚠️ non rendu");
  });
});
