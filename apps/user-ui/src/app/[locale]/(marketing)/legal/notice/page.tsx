/**
 * legal/notice — LES MENTIONS LÉGALES (R57.1).
 * ============================================
 * ── POURQUOI CETTE PAGE N'EST PAS UN MARKDOWN COMME SES VOISINES ────────────
 * Les CGU et la politique de confidentialité sont de la **prose** : elles vivent
 * en markdown dans `packages/libs/legal/content/`. Des mentions légales sont des
 * **faits** — raison sociale, capital, numéro d'immatriculation. Les écrire en
 * prose obligerait à **inventer des valeurs** pour tenir la phrase.
 *
 * > ⚠️ **Et inventer serait PIRE qu'un lien mort** : un lien mort se voit, une
 * > mention légale fausse est une **exposition juridique**.
 *
 * La page rend donc **ce qui est connu**, champ par champ, depuis
 * `@packages/legal/mentions`. Tant que les données de la société manquent, elle
 * le **dit** au lieu de meubler — et le lien du pied de page reste masqué
 * (R55.1), *automatiquement*, parce que le registre consulte `mentionsCompletes`.
 */
import { MENTIONS_LEGALES, champsRenseignes, mentionsCompletes } from "@packages/legal/mentions";
import type { Locale } from "@/i18n/routing";

type Props = { params: Promise<{ locale: Locale }> };

/** Le libellé de chaque champ, dans les deux langues. */
const LIBELLES: Record<string, { fr: string; en: string }> = {
  raisonSociale: { fr: "Raison sociale", en: "Company name" },
  formeJuridique: { fr: "Forme juridique", en: "Legal form" },
  capitalSocial: { fr: "Capital social", en: "Share capital" },
  siegeSocial: { fr: "Siège social", en: "Registered office" },
  immatriculation: { fr: "Immatriculation", en: "Registration number" },
  tvaIntracommunautaire: { fr: "TVA intracommunautaire", en: "VAT number" },
  directeurDeLaPublication: { fr: "Directeur de la publication", en: "Publication director" },
  contactEmail: { fr: "Contact", en: "Contact" },
  contactTelephone: { fr: "Téléphone", en: "Phone" },
  hebergeurNom: { fr: "Hébergeur", en: "Hosting provider" },
  hebergeurAdresse: { fr: "Adresse de l'hébergeur", en: "Host address" },
  hebergeurTelephone: { fr: "Téléphone de l'hébergeur", en: "Host phone" },
  mediateurNom: { fr: "Médiateur de la consommation", en: "Consumer mediator" },
  mediateurAdresse: { fr: "Adresse du médiateur", en: "Mediator address" },
};

export default async function LegalNoticePage({ params }: Props) {
  const { locale } = await params;
  const fr = locale === "fr";
  const renseignes = champsRenseignes(MENTIONS_LEGALES);
  const completes = mentionsCompletes(MENTIONS_LEGALES);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
        {fr ? "Mentions légales" : "Legal notice"}
      </h1>

      {/* Ce qui est connu, et rien d'autre. */}
      {renseignes.length > 0 && (
        <dl className="mt-6 flex flex-col gap-3">
          {renseignes.map(([champ, valeur]) => (
            <div key={champ} className="flex flex-col gap-0.5">
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {fr ? LIBELLES[champ].fr : LIBELLES[champ].en}
              </dt>
              <dd className="text-corps text-slate-900 dark:text-slate-100">{valeur}</dd>
            </div>
          ))}
        </dl>
      )}

      {/**
        * ⚠️ **La page le DIT plutôt que de meubler.** Un visiteur qui arrive ici
        * par l'URL mérite une phrase vraie, pas une page vide ni des valeurs
        * inventées. *Une absence annoncée se comprend ; une absence déguisée se
        * découvre au mauvais moment.*
        */}
      {!completes && (
        <p className="mt-6 text-corps leading-relaxed text-slate-600 dark:text-slate-400">
          {fr
            ? "Ces mentions sont en cours de constitution. En attendant, l'adresse de contact ci-dessus répond à toute question."
            : "This notice is being completed. In the meantime, the contact address above answers any question."}
        </p>
      )}
    </div>
  );
}
