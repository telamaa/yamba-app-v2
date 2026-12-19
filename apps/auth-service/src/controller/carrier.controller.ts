import type { Response, NextFunction } from "express";
import prisma from "@packages/libs/prisma";
import {
  justificatifsAVenir,
  statutDeVersement,
  type SignauxDeVersement,
} from "../utils/statut-de-versement.rules";
import { calendrierDeVersement } from "../utils/calendrier-de-versement.rules"; // R41.14 ③ / D326
import { etapeBancaire, etatDuComptePaiement } from "@packages/api-contracts"; // R41.15 / D322 · R43.1 / D333
import {
  ribAChange,
  ribDeStripe,
  type ComptesExternesStripe,
} from "../utils/rib-de-stripe.rules"; // R58.1
import { plateformeDeRetour, urlsDeRetour } from "../utils/retour-de-stripe.rules";
import {
  composantsDeLaSession,
  estUnUsageDeSession,
  exigeLaFenetreSudo,
} from "../utils/session-de-compte.rules"; // R62 / D341
import { requireSudo } from "../utils/sudo";
import { AuthError, ConflictError, ValidationError } from "@packages/error-handler";
import { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import { Role } from "@prisma/client";
import Stripe from "stripe";
import {sendOnboardingCompleteEmail} from "../services/onboarding-email.service";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-03-25.dahlia",
});

// URL frontend (pour les redirections Stripe)
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

/**
 * Active le statut carrier et ajoute le rôle CARRIER si nécessaire
 */
const activateCarrier = async (userId: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const currentRoles: Role[] = user?.roles ?? [];
  const updatedRoles: Role[] = currentRoles.includes(Role.CARRIER)
    ? currentRoles
    : [...currentRoles, Role.CARRIER];

  await prisma.user.update({
    where: { id: userId },
    data: {
      carrierStatus: "ACTIVE",
      roles: updatedRoles,
    },
  });
};

/**
 * Données d'adresse envoyées par le frontend après sélection Google Places
 */
type AddressInput = {
  formattedAddress?: string;
  placeId?: string;
  lat?: number;
  lng?: number;
  streetLine1?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  countryCode?: string;
};

/**
 * POST /api/carrier/onboarding/profile
 * Étape 1 : Créer ou mettre à jour le profil CarrierPage
 */
export const saveCarrierProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    }

    const { name, bio, address, phoneE164 } = req.body as {
      name?: string;
      bio?: string;
      address?: AddressInput;
      phoneE164?: string;
    };

    if (!name || !name.trim()) {
      return next(new ValidationError("Name is required!", { code: "MISSING_FIELDS" }));
    }

    if (bio && bio.length > 500) {
      return next(new ValidationError("Bio must be 500 characters or less.", { code: "BIO_TOO_LONG" }));
    }

    const userId = req.user.id;

    // Gérer l'adresse principale si des données d'adresse sont fournies
    let primaryAddressId: string | undefined;

    if (address?.formattedAddress || address?.city || address?.country) {
      const existingPage = await prisma.carrierPage.findUnique({
        where: { userId },
        select: { primaryAddressId: true },
      });

      const label = address.formattedAddress
        || [address.city, address.country].filter(Boolean).join(", ")
        || "Adresse principale";

      const addressData = {
        formattedAddress: address.formattedAddress?.trim() || null,
        placeId: address.placeId?.trim() || null,
        lat: address.lat ?? null,
        lng: address.lng ?? null,
        streetLine1: address.streetLine1?.trim() || null,
        city: address.city?.trim() || null,
        region: address.region?.trim() || null,
        postalCode: address.postalCode?.trim() || null,
        country: address.country?.trim() || null,
        countryCode: address.countryCode?.trim()?.toUpperCase() || null,
        label,
      };

      if (existingPage?.primaryAddressId) {
        await prisma.address.update({
          where: { id: existingPage.primaryAddressId },
          data: addressData,
        });
        primaryAddressId = existingPage.primaryAddressId;
      } else {
        const newAddress = await prisma.address.create({
          data: {
            userId,
            ...addressData,
          },
        });
        primaryAddressId = newAddress.id;
      }
    }

    // Upsert CarrierPage
    const carrierPage = await prisma.carrierPage.upsert({
      where: { userId },
      create: {
        userId,
        name: name.trim(),
        bio: bio?.trim() || null,
        phoneE164: phoneE164?.trim() || null,
        primaryAddressId: primaryAddressId ?? null,
        onboardingStep: "STRIPE",
      },
      update: {
        name: name.trim(),
        bio: bio?.trim() || null,
        phoneE164: phoneE164?.trim() || null,
        ...(primaryAddressId ? { primaryAddressId } : {}),
        onboardingStep: "STRIPE",
      },
      include: {
        primaryAddress: {
          select: {
            formattedAddress: true,
            city: true,
            country: true,
            countryCode: true,
          },
        },
      },
    });

    // Mettre à jour le statut sur User
    await prisma.user.update({
      where: { id: userId },
      data: {
        carrierStatus: "ONBOARDING",
      },
    });

    return res.status(200).json({
      success: true,
      message: "Carrier profile saved.",
      carrierPage,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/carrier/onboarding/stripe
 * Étape 2 : Créer un compte Stripe Connect et retourner le lien d'onboarding
 */
export const createStripeConnectLink = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    }

    const userId = req.user.id;

    const carrierPage = await prisma.carrierPage.findUnique({
      where: { userId },
      include: {
        primaryAddress: {
          select: {
            countryCode: true,
            streetLine1: true,
            city: true,
            region: true,
            postalCode: true,
          },
        },
      },
    });

    if (!carrierPage) {
      return next(new ValidationError("Please complete your profile first.", { code: "PROFILE_INCOMPLETE" }));
    }

    let stripeAccountId = carrierPage.stripeAccountId;

    // Créer le compte Stripe Connect s'il n'existe pas encore
    if (!stripeAccountId) {
      // Valider le countryCode (doit être un code ISO 2 lettres majuscules)
      const rawCode = carrierPage.primaryAddress?.countryCode?.toUpperCase();
      const isValidCountryCode = rawCode && /^[A-Z]{2}$/.test(rawCode);

      if (!isValidCountryCode) {
        return next(
          new ValidationError(
            "Country is required to set up Stripe. Please update your address in your carrier profile.",
            { code: "COUNTRY_REQUIRED" }
          )
        );
      }

      const country = rawCode;

      // Pré-remplir Stripe avec les données déjà saisies à l'étape 1
      const pa = carrierPage.primaryAddress;
      const nameParts = carrierPage.name?.split(" ") ?? [];

      // Récupérer la date de naissance du User pour pré-remplir Stripe
      const userRecord = await prisma.user.findUnique({
        where: { id: userId },
        select: { birthDate: true, firstName: true, lastName: true },
      });

      const account = await stripe.accounts.create({
        type: "express",
        email: req.user.email,
        country,
        business_type: "individual",
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        individual: {
          // Identité — on utilise les vrais noms du User (pas le nom d'espace)
          first_name: userRecord?.firstName || nameParts[0] || undefined,
          last_name: userRecord?.lastName || nameParts.slice(1).join(" ") || undefined,
          email: req.user.email,
          phone: carrierPage.phoneE164?.startsWith("+") ? carrierPage.phoneE164 : undefined,

          // Date de naissance (si renseignée à l'inscription)
          ...(userRecord?.birthDate
            ? {
              dob: {
                day: userRecord.birthDate.getUTCDate(),
                month: userRecord.birthDate.getUTCMonth() + 1,
                year: userRecord.birthDate.getUTCFullYear(),
              },
            }
            : {}),

          // Adresse
          address: pa
            ? {
              line1: pa.streetLine1 || undefined,
              city: pa.city || undefined,
              state: pa.region || undefined,
              postal_code: pa.postalCode || undefined,
              country: pa.countryCode || undefined,
            }
            : undefined,
        },
        business_profile: {
          // MCC 4215 = "Courier Services" — pré-remplit "Industry" sur Stripe
          mcc: "4215",
          product_description: "Transport de colis entre particuliers via Yamba",
          // URL : profil carrier en prod, omis en dev (Stripe refuse localhost)
          ...(FRONTEND_URL.includes("localhost")
            ? {}
            : { url: `${FRONTEND_URL}/carrier/${userId}` }),
          // Support — pré-remplit les champs contact sur Stripe
          support_email: req.user.email,
          support_phone: carrierPage.phoneE164?.startsWith("+") ? carrierPage.phoneE164 : undefined,
        },
        tos_acceptance: {
          service_agreement: "full",
        },
      });

      stripeAccountId = account.id;

      // Stocker l'ID Stripe sur la CarrierPage
      await prisma.carrierPage.update({
        where: { userId },
        data: {
          stripeAccountId: account.id,
        },
      });
    }

    /**
     * Générer le lien d'onboarding Stripe.
     *
     * **Les deux URL de retour dépendent de D'OÙ vient la demande** (D168 lot 1b) :
     * Stripe n'accepte que du HTTP(S) en retour, jamais un schéma applicatif, donc
     * le téléphone revient par la page de rappel du site qui rebondit ensuite vers
     * `yamba://`. Les raisons documentées sont dans `retour-de-stripe.rules.ts`.
     */
    const { returnUrl, refreshUrl } = urlsDeRetour(
      FRONTEND_URL,
      plateformeDeRetour((req.body as { plateforme?: unknown } | undefined)?.plateforme)
    );

    const accountLink = await stripe.accountLinks.create({
      account: stripeAccountId,
      refresh_url: refreshUrl,
      return_url: returnUrl,
      type: "account_onboarding",
    });

    return res.status(200).json({
      success: true,
      url: accountLink.url,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/carrier/onboarding/stripe/status
 * Vérifie le statut du compte Stripe après le retour de l'onboarding Stripe
 */
/** Les signaux d'un Voyageur qui n'a aucun compte Connect — nommés une fois. */
const SANS_COMPTE: SignauxDeVersement = {
  compteExiste: false,
  detailsSoumis: false,
  encaissementsActifs: false,
  versementsActifs: false,
  dusMaintenant: [],
  dusEnRetard: [],
  enVerification: [],
  dusPlusTard: [],
  erreurs: [],
  motifDeDesactivation: null,
};

export const checkStripeStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    }

    const userId = req.user.id;

    const carrierPage = await prisma.carrierPage.findUnique({
      where: { userId },
    });

    if (!carrierPage?.stripeAccountId) {
      // Le même vocabulaire que les quatre autres cas : *un état « absent » qui se
      // nomme autrement que ses frères force l'écran à connaître deux grammaires.*
      return res.status(200).json({
        success: true,
        statut: statutDeVersement(SANS_COMPTE),
        status: "not_started", // compat : des clients lisent encore ce champ
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: false,
        exigences: { dusMaintenant: [], dusEnRetard: [], enVerification: [], erreurs: [] },
        motifDeDesactivation: null,
        // D326 — pas de compte, donc pas de calendrier. Le champ est présent et
        // NUL plutôt qu'absent : un même `undefined` qui voudrait dire « pas de
        // compte » ici et « illisible » là est le piège de D106.
        calendrier: null,
        /**
         * R43.1 / D333 — même raison, même forme : **présent et NUL**. Pas de
         * page Voyageur, donc pas de compte bancaire à nommer — et *une absence
         * de compte n'est pas un compte en panne*, les deux ne se disent pas
         * pareil à l'écran.
         */
        banque: null,
      });
    }

    // Récupérer le statut du compte depuis Stripe
    const account = await stripe.accounts.retrieve(carrierPage.stripeAccountId);

    const chargesEnabled = account.charges_enabled ?? false;
    const payoutsEnabled = account.payouts_enabled ?? false;
    const detailsSubmitted = account.details_submitted ?? false;

    // R41.15 / D322 — la dérivation vient de la règle PARTAGÉE, la même que
    // celle du webhook `account.updated` côté deal-service. Ces trois champs
    // étaient écrits à DEUX endroits avec deux copies du même calcul ; le
    // quatrième (`isVerified`) n'était écrit NULLE PART.
    /**
     * **R58.1 — LE RIB, ENFIN ÉCRIT.** `bankAccountLast4` était déclaré au
     * schéma, lu à trois endroits, servi à deux écrans — et **écrit nulle part**.
     * Le Voyageur ne pouvait donc pas voir son compte : *il n'existait pas en
     * base.*
     *
     * La donnée était **dans la réponse ci-dessus**, sous `external_accounts` :
     * `accounts.retrieve` est déjà appelé, et le code n'en lisait que trois
     * booléens. **Zéro appel Stripe de plus** — même patron que D326, qui a tiré
     * le calendrier de versement de cette même réponse.
     *
     * `bankAccountChangedAt` se **dérive** : un last4 observé différent de celui
     * qu'on avait EST un changement de RIB, le sens littéral du champ. On ne
     * l'écrit donc que lorsqu'il a vraiment changé — *écrire « ça a changé » à
     * chaque lecture ferait croire à un changement permanent.*
     */
    const last4Observe = ribDeStripe(
      account.external_accounts as ComptesExternesStripe | null | undefined,
    );
    const aChange = ribAChange(carrierPage.bankAccountLast4, last4Observe);

    await prisma.carrierPage.update({
      where: { userId },
      data: {
        ...etatDuComptePaiement({ chargesEnabled, payoutsEnabled, detailsSubmitted }),
        // `null` explicite plutôt qu'absent : un champ optionnel laissé ABSENT
        // n'est matché par aucun filtre Prisma+Mongo, `not` compris (payé six fois).
        bankAccountLast4: last4Observe,
        ...(aChange ? { bankAccountChangedAt: new Date() } : {}),
      },
    });

    /**
     * **R41.12 ① — UN VOYAGEUR EST PRÊT QUAND IL PEUT ÊTRE PAYÉ, pas quand il
     * peut encaisser.**
     *
     * Cette porte lisait `charges_enabled`. Or **le compte d'un Voyageur
     * n'encaisse JAMAIS** : Yamba est le marchand de référence, elle capture sur
     * SON compte puis transfère. `charges_enabled` était donc un drapeau
     * emprunté — vrai au même moment que l'autre par coïncidence de parcours, et
     * faux pour la question posée.
     *
     * **Deux conséquences, et la seconde est la raison du lot.**
     *
     * ① *Ce qu'on activait pouvait ne pas pouvoir être payé.* Stripe peut
     * ouvrir l'encaissement avant les versements : le Voyageur était alors
     * activé, acceptait des demandes, et se bloquait au versement. **Activer
     * quelqu'un sur une capacité dont il ne se sert pas, c'est l'activer sur
     * rien.**
     *
     * ② Cette porte **empêchait de retirer `card_payments`** des capacités
     * demandées à Stripe. Un compte qui ne fait que RECEVOIR a des exigences
     * nettement plus légères qu'un compte marchand — c'est l'allègement
     * d'enrôlement visé par R41.12 —, mais le retirer rendait
     * `charges_enabled` faux à jamais, donc **plus aucun Voyageur activé**.
     * *Un drapeau emprunté devient un verrou quand on veut déménager.*
     *
     * **Les deux fronts avaient déjà cessé d'y croire** : `StripeCallbackPage`
     * porte en commentaire que « la version précédente décidait avec
     * `detailsSubmitted && chargesEnabled` », et le client natif dit la même
     * chose. *Le serveur était le dernier à s'y fier.*
     */
    if (detailsSubmitted && payoutsEnabled && carrierPage.onboardingStep !== "COMPLETE") {
      await prisma.carrierPage.update({
        where: { userId },
        data: {
          onboardingStep: "COMPLETE",
        },
      });

      await activateCarrier(userId);
      await sendOnboardingCompleteEmail(userId);
    }

    /**
     * **LES EXIGENCES, ET POURQUOI ELLES MANQUAIENT.** Cette route rendait trois états
     * (`not_started`, `pending`, `complete`) — de quoi savoir si l'onboarding est fini,
     * pas de quoi savoir QUI attend QUOI. *« Vérification en cours » et « action
     * requise » sont deux phrases opposées, et les trois états les confondaient* :
     * le Voyageur attendait un verdict pendant que Stripe attendait un document.
     *
     * Les quatre tableaux et le motif viennent de `requirements` (doc Stripe, Accounts
     * v1), et c'est la règle pure `statutDeVersement` qui tranche — pas cet endroit, et
     * surtout pas l'écran.
     */
    // `account.requirements` est optionnel chez Stripe : on le traverse plutôt que de
    // le remplacer par `{}`, qui perdrait son type.
    const exigences = account.requirements;
    const signaux: SignauxDeVersement = {
      compteExiste: true,
      detailsSoumis: detailsSubmitted,
      encaissementsActifs: chargesEnabled,
      versementsActifs: payoutsEnabled,
      dusMaintenant: exigences?.currently_due ?? [],
      dusEnRetard: exigences?.past_due ?? [],
      enVerification: exigences?.pending_verification ?? [],
      // R41.16 ② — la vérification DIFFÉRÉE : ce que Stripe demandera plus tard.
      dusPlusTard: exigences?.eventually_due ?? [],
      // On ne rend que le NOM de l'exigence fautive : le `reason` de Stripe est en
      // anglais et destiné au développeur (défaut D83 — jamais un texte brut à l'écran).
      erreurs: (exigences?.errors ?? []).map((e) => e.requirement),
      motifDeDesactivation: exigences?.disabled_reason ?? null,
    };

    return res.status(200).json({
      success: true,
      statut: statutDeVersement(signaux),
      status: detailsSubmitted ? "complete" : "pending", // compat
      chargesEnabled,
      payoutsEnabled,
      detailsSubmitted,
      exigences: {
        dusMaintenant: signaux.dusMaintenant,
        dusEnRetard: signaux.dusEnRetard,
        enVerification: signaux.enVerification,
        // R41.16 ② — soustrait de ce qui est déjà réclamé (`eventually_due` est un
        // SUR-ENSEMBLE de `currently_due`) : sinon on annoncerait deux fois la
        // même exigence, une fois comme due et une fois comme à venir.
        aVenir: justificatifsAVenir(signaux),
        erreurs: signaux.erreurs,
      },
      motifDeDesactivation: signaux.motifDeDesactivation,
      /**
       * **R41.14 ③ / D326 — LE SEGMENT DU MILIEU.** `accounts.retrieve`
       * ci-dessus rend DÉJÀ ce calendrier ; il était jeté. Yamba transfère vers
       * le **solde** Stripe du Voyageur (`transfers.create`), et c'est ce
       * calendrier qui décide quand le virement part vers sa banque.
       *
       * `null` quand il est illisible — l'écran ne dit alors rien, plutôt que de
       * deviner « tous les jours » (D325 1C).
       */
      calendrier: calendrierDeVersement(account.settings?.payouts?.schedule),
      /**
       * **R43.1 / D333 — L'ÉCRAN S'APPELLE « COMPTE DE VERSEMENT » ET NE NOMMAIT
       * PAS LE COMPTE.** Il disait « ton compte est vérifié » sans jamais dire
       * *de quel compte il parle* — *un écran qui ne nomme pas le compte répond à
       * côté de son propre titre.*
       *
       * Les quatre faits étaient déjà en base, et `carrierPage` est **déjà lu
       * ci-dessus** : aucune requête de plus, aucun appel Stripe de plus. Ils
       * étaient servis par `GET /me/wallet` — donc par un AUTRE service, pour un
       * AUTRE écran. *Un fait servi quelque part n'est pas un fait servi ici.*
       *
       * La projection vient du contrat et non d'une copie locale (D110).
       */
      banque: etapeBancaire(carrierPage),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/carrier/onboarding/complete
 * Finalise l'onboarding (skip Stripe — utilisé si l'utilisateur saute l'étape)
 */
export const completeCarrierOnboarding = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    }

    const userId = req.user.id;

    const carrierPage = await prisma.carrierPage.findUnique({
      where: { userId },
    });

    if (!carrierPage) {
      return next(new ValidationError("Please complete your profile first.", { code: "PROFILE_INCOMPLETE" }));
    }

    // Déjà complété — répondre sans renvoyer d'email
    if (carrierPage.onboardingStep === "COMPLETE") {
      return res.status(200).json({
        success: true,
        message: "Carrier onboarding already complete.",
      });
    }

    await prisma.carrierPage.update({
      where: { userId },
      data: {
        onboardingStep: "COMPLETE",
      },
    });

    await activateCarrier(userId);
    await sendOnboardingCompleteEmail(userId);

    return res.status(200).json({
      success: true,
      message: "Carrier onboarding complete!",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /carrier/stripe/dashboard-link — lien de connexion au tableau de bord
 * Stripe Express du Voyageur (A84) : virements, calendrier, RIB. Le lien
 * est à usage unique et expire vite : généré à la demande, jamais stocké.
 */
export const createStripeDashboardLink = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    }
    await requireSudo(req); // D65 1A — l'IBAN vit chez Stripe : geste sensible (SES-03)
    const carrierPage = await prisma.carrierPage.findUnique({
      where: { userId: req.user.id },
      select: { stripeAccountId: true },
    });
    if (!carrierPage?.stripeAccountId) {
      // D-5 : passe par le middleware d'erreur commun ; `details` et le code de tête sont conservés.
      return next(
        new ConflictError("No Stripe account yet — finish the carrier onboarding first.", {
          type: "carrier",
          code: "STRIPE_ACCOUNT_MISSING",
        })
      );
    }
    const link = await stripe.accounts.createLoginLink(carrierPage.stripeAccountId);
    return res.status(200).json({ success: true, url: link.url });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /carrier/account-session — le `client_secret` d'un composant Connect intégré (R62, D341).
 * ==============================================================================================
 * **La pièce centrale du parcours Stripe intégré, et elle est serveur.** Un composant intégré
 * ne reçoit jamais `STRIPE_SECRET_KEY` : il reçoit le secret d'une `AccountSession` créée ici,
 * pour **un compte** et pour **une liste de composants**.
 *
 * ── TROIS REFUS, ET CHACUN A SON MOTIF ──────────────────────────────────────
 * ① **un usage inconnu → 400.** Le client envoie un USAGE (`rib`, `activation`), jamais une
 *    liste de composants : sinon le serveur signerait ce qu'on lui demande, et un écran
 *    négligent obtiendrait `financial_account` pour la page « mon RIB ». *Un secret de session
 *    est une autorisation : elle se décide, elle ne se compose pas au fil de l'appel.*
 * ② **pas de compte Stripe → 409 `STRIPE_ACCOUNT_MISSING`**, le même code et la même forme que
 *    `createStripeDashboardLink` — *deux refus de la même cause se disent du même mot, sinon le
 *    front en traite un et pas l'autre.*
 * ③ **l'usage `rib` exige la fenêtre sudo** (D65 1A / SES-03), parce qu'il autorise le
 *    CHANGEMENT du compte bancaire. Le lien Dashboard l'exige déjà pour ce geste : *une seconde
 *    porte vers le même geste demande la même clé, sinon la première n'était qu'un décor.*
 *
 * ── ⚠️ ET L'ORDRE DES TROIS N'EST PAS INDIFFÉRENT ───────────────────────────
 * L'usage est validé **AVANT** la fenêtre sudo. Autrement un appel mal formé ferait ouvrir une
 * fenêtre d'authentification pour un usage qui n'existe pas — *on ne demande pas une preuve
 * d'identité pour une porte qu'on va refuser de toute façon.*
 *
 * ── CE QU'IL NE RETOURNE PAS ────────────────────────────────────────────────
 * Ni `account`, ni `livemode`, ni l'objet de session : **le secret et son expiration**, et rien
 * d'autre. *Une réponse qui sert ce qu'elle a sous la main apprend au client à s'en servir.*
 */
export const createCarrierAccountSession = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    }

    const usage = (req.body as { usage?: unknown } | undefined)?.usage;
    if (!estUnUsageDeSession(usage)) {
      return next(
        new ValidationError("Unknown account session usage.", {
          type: "carrier",
          code: "ACCOUNT_SESSION_USAGE_INVALID",
        })
      );
    }

    if (exigeLaFenetreSudo(usage)) {
      await requireSudo(req); // D65 1A — la session autorise le CHANGEMENT du RIB (SES-03)
    }

    const carrierPage = await prisma.carrierPage.findUnique({
      where: { userId: req.user.id },
      select: { stripeAccountId: true },
    });
    if (!carrierPage?.stripeAccountId) {
      return next(
        new ConflictError("No Stripe account yet — finish the carrier onboarding first.", {
          type: "carrier",
          code: "STRIPE_ACCOUNT_MISSING",
        })
      );
    }

    const session = await stripe.accountSessions.create({
      account: carrierPage.stripeAccountId,
      // La règle rend des types LARGES (elle ne charge pas le SDK : le harnais de fiches doit
      // pouvoir l'éprouver avec des objets nus). La conversion est donc explicite et NOMMÉE —
      // `as never` aurait type-vérifié en désactivant toute vérification.
      components: composantsDeLaSession(usage) as unknown as Stripe.AccountSessionCreateParams.Components,
    });

    return res.status(200).json({
      success: true,
      clientSecret: session.client_secret,
      expiresAt: session.expires_at,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /carrier/bank-account — LE RIB SE CHANGE DANS YAMBA (R77.9, D377).
 * ========================================================================
 * **Arbitrage de l'utilisateur, demandé trois fois, après deux refus
 * argumentés** (D373 : *« sans vue native de Stripe pour l'IBAN, le champ
 * serait le nôtre »*). La décision est prise, et cette route l'exécute par la
 * voie la plus sûre qui existe.
 *
 * ── CE QUE CETTE ROUTE REÇOIT, ET CE QU'ELLE NE RECEVRA JAMAIS ─────────────
 * Elle reçoit **un jeton** (`btok_…`), créé par le SDK de Stripe **sur
 * l'appareil**. Elle ne reçoit **pas d'IBAN**, et il faut que cela reste vrai :
 *
 *   l'écran ──IBAN──▶ api.stripe.com ──jeton──▶ l'écran ──jeton──▶ ICI
 *
 * ⛔ **Un corps qui porterait un IBAN est REFUSÉ, pas ignoré.** Un client
 * négligent — ou un futur écran — enverrait volontiers le numéro « au cas où » ;
 * l'accepter en silence ferait entrer la donnée dans nos journaux d'accès, nos
 * traces d'erreur et nos sauvegardes. *Une porte qui tolère ce qu'elle ne veut
 * pas finit par le recevoir.*
 *
 * ── LES TROIS REFUS, DANS CET ORDRE ────────────────────────────────────────
 * ① **un jeton absent ou mal formé → 400.** On vérifie le préfixe `btok_` :
 *    *un identifiant d'un autre type passerait à Stripe et y échouerait plus
 *    tard, avec un message qu'on ne saurait pas traduire.*
 * ② **pas de compte Stripe → 409 `STRIPE_ACCOUNT_MISSING`** — le même code et
 *    la même forme que les deux autres routes du même sujet.
 * ③ **la fenêtre sudo est EXIGÉE** (D65 1A) : c'est le geste le plus sensible
 *    du compte. *Une seconde porte vers le même geste demande la même clé,
 *    sinon la première n'était qu'un décor* (D341).
 *
 * L'ordre compte : on ne demande pas une preuve d'identité pour une requête
 * qu'on va refuser de toute façon.
 *
 * ── CE QU'ELLE REND ────────────────────────────────────────────────────────
 * Les **quatre derniers chiffres** du compte enregistré, et rien d'autre — de
 * quoi écrire « compte •••• 2606 » à l'écran. *Une réponse qui sert ce qu'elle
 * a sous la main apprend au client à s'en servir.*
 */
export const replaceCarrierBankAccount = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    }

    const corps = (req.body ?? {}) as Record<string, unknown>;

    /**
     * ⛔ **LE REFUS QUI PROTÈGE L'ARCHITECTURE.** Yamba ne reçoit pas de
     * coordonnées bancaires : un corps qui en porte est une erreur de client,
     * et elle se dit. On ne lit PAS la valeur, on constate la présence de la
     * clé — *lire pour refuser, c'est déjà avoir lu.*
     */
    for (const interdit of ["iban", "accountNumber", "account_number", "bic", "swift", "routingNumber"]) {
      if (interdit in corps) {
        return next(
          new ValidationError("Bank details must never reach Yamba", {
            code: "BANK_DETAILS_NOT_ACCEPTED",
          })
        );
      }
    }

    const jeton = corps.token;
    if (typeof jeton !== "string" || !/^btok_[A-Za-z0-9]+$/.test(jeton)) {
      return next(new ValidationError("A Stripe bank account token is required", { code: "BANK_TOKEN_INVALID" }));
    }

    const carrierPage = await prisma.carrierPage.findUnique({ where: { userId: req.user.id } });
    if (!carrierPage?.stripeAccountId) {
      return next(new ConflictError("No Stripe account", { code: "STRIPE_ACCOUNT_MISSING" }));
    }

    // La fenêtre sudo APRÈS les refus de forme, AVANT tout appel à Stripe.
    await requireSudo(req);

    /**
     * `default_for_currency` : le nouveau compte devient celui qui reçoit.
     * Sans lui, Stripe l'ajoute **en second** et continue de virer sur
     * l'ancien — *un compte ajouté sans être choisi est un compte qui ne sert
     * à rien, et un membre qui attend un virement qui part ailleurs.*
     */
    const compte = await stripe.accounts.createExternalAccount(carrierPage.stripeAccountId, {
      external_account: jeton,
      default_for_currency: true,
    });

    const last4 = "last4" in compte && typeof compte.last4 === "string" ? compte.last4 : null;

    /**
     * **La date du changement est écrite ICI**, et pas déduite plus tard : un
     * changement de RIB suspend les virements le temps de la vérification, et
     * c'est cette date qui explique l'attente à l'écran (R43.1 / D333).
     */
    await prisma.carrierPage.update({
      where: { userId: req.user.id },
      data: { bankAccountLast4: last4, bankAccountChangedAt: new Date() },
    });

    return res.status(200).json({ success: true, last4 });
  } catch (error) {
    return next(error);
  }
};
