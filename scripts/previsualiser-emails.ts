/**
 * previsualiser-emails.ts — voir TOUS les e-mails, sans en envoyer aucun (R19.14, D268)
 * ================================================================================
 * **POURQUOI CE SCRIPT EXISTE.**
 *
 * Douze gabarits hérités doivent migrer vers la mise en page commune (R19.5).
 * C'est un changement de **rendu** : il ne se raisonne pas, **il se regarde**
 * (D98). Or rien, dans ce dépôt, ne permettait de voir un e-mail sans en
 * envoyer un.
 *
 * *Une migration de rendu sans moyen de la regarder est une hypothèse
 * déployée.* Le moyen vient donc AVANT la migration.
 *
 * ── CE QU'IL FAIT, ET CE QU'IL NE FAIT PAS ──────────────────────────────────
 * Il **écrit des fichiers**. Il n'ouvre aucune connexion, n'instancie aucun
 * fournisseur, ne lit aucun secret : `getEmailProvider()` n'est jamais appelé.
 * **Aucun e-mail ne peut partir**, et c'est une propriété du code, pas une
 * consigne — une fiche l'exige.
 *
 * ── USAGE ───────────────────────────────────────────────────────────────────
 *   npx tsx scripts/previsualiser-emails.ts
 *   open tmp/emails/index.html
 *
 * La sortie va dans `tmp/`, déjà ignoré par git : *une prévisualisation n'est
 * pas un livrable, et des fichiers non suivis qui traînent sont l'endroit où un
 * vrai changement va se cacher* (mesuré le 29/11, 70 dossiers de résultats).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { renderTransactionalEmail, texteDepuisContenu, type EmailContent } from "@packages/email";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@packages/api-contracts";

import { AUTH_EMAILS, AUTH_EMAIL_KEYS } from "../apps/auth-service/src/emails/auth-emails";

const SORTIE = join(process.cwd(), "tmp", "emails");

/**
 * Le jeu d'essai, **et ses valeurs sont volontairement reconnaissables** : on
 * doit voir d'un coup d'œil ce qui a été substitué et ce qui ne l'a pas été.
 * Aucune donnée réelle, aucune adresse joignable.
 */
const PARAMS = {
  otp: "428913", expiresInMinutes: 10, firstName: "Marven", lastName: "Mabiala",
  email: "membre@exemple.invalid", supportEmail: "support@exemple.invalid",
  url: "https://yamba.app/exemple", ctaUrl: "https://yamba.app/exemple",
  step: "submitted", seconds: 900, device: "iPhone 15", ip: "203.0.113.7",
  when: "aujourd'hui à 14:02", whenText: "aujourd'hui à 14:02", reason: "motif d'exemple",
  amount: "12,00 €", city: "Paris", isRegister: true,
  newEmailMasked: "m***n@exemple.invalid", scope: "login", attemptCount: 3,
  lockSeconds: 900, name: "Marven", stripeReady: true, appUrl: "https://yamba.app",
  location: "Paris, France", manageUrl: "https://yamba.app/reglages",
  route: "Paris → Abidjan", changedAt: "le 10/12/2026 à 22:14",
  userAgent: "Safari sur iPhone", securityUrl: "https://yamba.app/reglages/securite",
  loginUrl: "https://yamba.app/connexion", currentStep: "identity",
} as const;

type Entree = { locale: SupportedLocale; cle: string; subject: string; content: EmailContent };

function rendus(): Entree[] {
  const out: Entree[] = [];
  for (const locale of SUPPORTED_LOCALES) {
    for (const cle of AUTH_EMAIL_KEYS) {
      const fabrique = (
        AUTH_EMAILS[locale] as unknown as Record<string, (p: unknown) => { subject: string; content: EmailContent }>
      )[String(cle)];
      if (typeof fabrique !== "function") continue;
      try {
        const { subject, content } = fabrique(PARAMS);
        out.push({ locale, cle: String(cle), subject, content });
      } catch (err) {
        // On ÉCRIT l'échec au lieu de le taire : une entrée qu'on ne sait pas
        // fabriquer est une information, pas un silence.
        out.push({
          locale, cle: String(cle),
          subject: `⚠️ non rendu : ${err instanceof Error ? err.message : String(err)}`,
          content: { preheader: "", title: "Non rendu", greeting: "", paragraphs: [], reason: "" },
        });
      }
    }
  }
  return out;
}

const echapper = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function main(): void {
  mkdirSync(SORTIE, { recursive: true });
  const entrees = rendus();

  for (const e of entrees) {
    const base = `${e.locale}-${e.cle}`;
    writeFileSync(join(SORTIE, `${base}.html`), renderTransactionalEmail(e), "utf-8");
    writeFileSync(join(SORTIE, `${base}.txt`), texteDepuisContenu(e.content), "utf-8");
  }

  // L'index : **l'objet et le préheader sont montrés EN PREMIER**, parce que
  // c'est ce qu'on voit sur un écran verrouillé — et c'est ce que R19.1 protège.
  const lignes = entrees
    .map(
      (e) => `<tr>
        <td class="c">${e.locale}</td>
        <td class="c"><code>${echapper(e.cle)}</code></td>
        <td><b>${echapper(e.subject)}</b><br/><span class="p">${echapper(e.content.preheader)}</span></td>
        <td class="c"><a href="${e.locale}-${e.cle}.html">HTML</a> · <a href="${e.locale}-${e.cle}.txt">texte</a></td>
      </tr>`
    )
    .join("\n");

  writeFileSync(
    join(SORTIE, "index.html"),
    `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/>
<title>Yamba — prévisualisation des e-mails</title>
<style>
 body{font:15px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;margin:32px;color:#0f172a}
 table{border-collapse:collapse;width:100%}
 td,th{border-bottom:1px solid #e2e8f0;padding:10px 8px;vertical-align:top;text-align:left}
 th{font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#64748b}
 .c{white-space:nowrap} .p{color:#64748b;font-size:13px}
 code{background:#f1f5f9;padding:1px 5px;border-radius:4px;font-size:13px}
 .avis{background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:12px 14px;margin:0 0 20px 0;font-size:14px}
</style></head><body>
<h1>Prévisualisation des e-mails</h1>
<p class="avis"><b>Aucun e-mail n'a été envoyé.</b> Ce script écrit des fichiers ; il n'instancie
aucun fournisseur et ne lit aucun secret. Les valeurs sont un jeu d'essai, volontairement
reconnaissables.</p>
<p><b>${entrees.length}</b> e-mails, ${SUPPORTED_LOCALES.length} langues. <b>L'objet et le
préheader sont montrés en premier</b> : c'est ce qu'on voit sur un écran verrouillé.</p>
<table><thead><tr><th>langue</th><th>clé</th><th>objet · préheader</th><th>rendu</th></tr></thead>
<tbody>${lignes}</tbody></table></body></html>`,
    "utf-8"
  );

  process.stdout.write(`${entrees.length} e-mails écrits dans ${SORTIE}\n`);
  process.stdout.write(`Ouvre : ${join(SORTIE, "index.html")}\n`);
}

main();
