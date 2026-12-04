/**
 * documents.generated.ts — GÉNÉRÉ, ne pas modifier à la main.
 * ===========================================================
 * Produit par `npm run legal-content` depuis `packages/libs/legal/content/*.md`,
 * qui reste la source d'écriture (un juriste relit du markdown).
 *
 * Les deux fronts lisent ce module : le site parce qu'une page serveur ne doit
 * pas dépendre d'un chemin de fichier à l'exécution, le téléphone parce que
 * Metro empaquette des modules et pas un système de fichiers.
 *
 * Une fiche compare ce fichier à ses sources : une correction juridique oubliée
 * au `npm run legal-content` fait rougir la CI.
 */

export const DOCUMENTS_LEGAUX = {
  privacy_en: `> ⚠️ **BETA VERSION — Document not legally validated**
> This document is a placeholder that must be reviewed by a privacy/data lawyer before production.

## 1. Preamble

This Privacy Policy describes how Telama, the company operating the Yamba platform ("Yamba"), collects, uses, and protects users' personal data, in compliance with the General Data Protection Regulation (GDPR) and applicable data protection laws.

## 2. Data controller

The data controller is:

- **Company**: Telama
- **DPO contact**: dpo@yamba.com
- **Support contact**: support@yamba.com

## 3. Data collected

### 3.1 Data provided by the user

When registering and using the Platform, Yamba collects:

- **Identification data**: first name, last name, email, password (hashed)
- **Contact data**: phone number (optional)
- **Location data**: addresses (postal, pickup, and delivery)
- **Payment data**: banking information managed via Stripe (Yamba does not store card numbers)

### 3.2 Automatically collected data

- **Technical data**: IP address, browser type, operating system, language
- **Usage data**: pages visited, access dates and times, interactions on the Platform
- **Cookies**: see our cookie policy

## 4. Purposes of processing

Yamba processes your personal data for:

- **Account creation and management**: authentication, access security
- **Service provision**: matching, trip publishing, booking management
- **Payments**: transaction processing via Stripe Connect
- **Communication**: sending transactional emails and notifications
- **Security**: fraud, abuse, and dispute prevention
- **Service improvement**: statistical analysis, UX optimization
- **Legal compliance**: accounting, tax, and anti-money-laundering obligations

## 5. Legal bases

Data processing is based on:

- **Contract performance** (Art. 6.1.b GDPR): for service provision
- **Your consent** (Art. 6.1.a GDPR): for marketing communications
- **Legitimate interest** (Art. 6.1.f GDPR): for Platform security
- **Legal obligations** (Art. 6.1.c GDPR): for accounting record retention

## 6. Data recipients

Your data may be shared with:

- **Stripe**: for payment processing
- **Google Maps**: for geolocation services
- **Email service providers**: for transactional communications
- **Competent authorities**: upon judicial or administrative request

Yamba never sells or rents your personal data to third parties for commercial purposes.

## 7. Transfers outside the EU

Some of our service providers (Stripe, Google) may process data outside the European Union. These transfers are governed by appropriate safeguards (Standard Contractual Clauses by the European Commission).

## 8. Data retention

| Data | Retention period |
|---|---|
| Active account data | As long as the account is active |
| Deleted account data | 13 months in intermediate archive |
| Payment / billing data | 10 years (legal obligation) |
| Connection logs | 1 year |
| Cookies | 13 months maximum |

## 9. Your rights

Under the GDPR, you have the following rights:

- **Right of access**: obtain a copy of your data
- **Right to rectification**: correct inaccurate data
- **Right to erasure**: request deletion ("right to be forgotten")
- **Right to restriction**: limit processing
- **Right to data portability**: retrieve your data in a structured format
- **Right to object**: oppose certain processing activities
- **Right to withdraw consent** at any time
- **Right to lodge a complaint** with a supervisory authority

To exercise these rights, contact: **dpo@yamba.com**

## 10. Security

Yamba implements appropriate technical and organizational measures:

- Password hashing (bcrypt)
- HTTPS/TLS connections
- Rotating authentication tokens (JWT + refresh tokens)
- OTP authentication at registration
- Internal access restrictions
- Regular security audits

## 11. Cookies

Our cookie policy details the cookies used on the Platform. See: \`/legal/cookies\`

## 12. Modifications

This Policy may be modified. Users will be informed of substantial modifications by email or via the Platform.

## 13. Contact

For any question regarding your personal data:

- **DPO**: dpo@yamba.com
- **Postal address**: [to be completed]

You may also lodge a complaint with your local data protection authority.
`,
  privacy_fr: `> ⚠️ **VERSION BÊTA — Document non validé juridiquement**
> Ce document est un placeholder à valider par un avocat (DPO ou avocat spécialisé RGPD) avant la mise en production.

## 1. Préambule

La présente Politique de confidentialité décrit la manière dont la société Telama, éditrice de la plateforme Yamba (ci-après « Yamba »), collecte, utilise et protège les données personnelles de ses utilisateurs, conformément au Règlement Général sur la Protection des Données (RGPD) et à la Loi Informatique et Libertés.

## 2. Responsable du traitement

Le responsable du traitement des données est :

- **Société** : Telama
- **Contact DPO** : dpo@yamba.com
- **Contact support** : support@yamba.com

## 3. Données collectées

### 3.1 Données fournies par l'utilisateur

Lors de l'inscription et de l'utilisation de la Plateforme, Yamba collecte :

- **Données d'identification** : prénom, nom, e-mail, mot de passe (haché)
- **Données de contact** : numéro de téléphone (optionnel)
- **Données de localisation** : adresses (postales, lieux de prise en charge et livraison)
- **Données de paiement** : informations bancaires gérées via Stripe (Yamba ne stocke pas les numéros de carte)

### 3.2 Données collectées automatiquement

- **Données techniques** : adresse IP, type de navigateur, système d'exploitation, langue
- **Données d'usage** : pages visitées, dates et heures d'accès, interactions sur la Plateforme
- **Cookies** : voir notre politique cookies

## 4. Finalités du traitement

Yamba traite vos données personnelles pour :

- **Création et gestion du compte** : authentification, sécurisation de l'accès
- **Fourniture des services** : mise en relation, publication de trajets, gestion des réservations
- **Paiements** : traitement des transactions via Stripe Connect
- **Communication** : envoi d'e-mails transactionnels et notifications relatives à votre activité
- **Sécurité** : prévention de la fraude, des abus et des litiges
- **Amélioration des services** : analyses statistiques, optimisation de l'expérience utilisateur
- **Conformité légale** : obligations comptables, fiscales, et lutte contre le blanchiment

## 5. Bases légales

Le traitement de vos données repose sur :

- **L'exécution du contrat** (art. 6.1.b RGPD) : pour la fourniture des services
- **Votre consentement** (art. 6.1.a RGPD) : pour l'envoi de communications marketing
- **L'intérêt légitime** (art. 6.1.f RGPD) : pour la sécurité de la Plateforme
- **Les obligations légales** (art. 6.1.c RGPD) : pour la conservation des données comptables

## 6. Destinataires des données

Vos données peuvent être transmises à :

- **Stripe** : pour le traitement des paiements
- **Google Maps** : pour les services de géolocalisation
- **Prestataires d'envoi d'e-mails** : pour les communications transactionnelles
- **Autorités compétentes** : sur réquisition judiciaire ou administrative

Yamba ne vend ni ne loue jamais vos données personnelles à des tiers à des fins commerciales.

## 7. Transferts hors UE

Certains de nos prestataires (Stripe, Google) peuvent traiter des données en dehors de l'Union Européenne. Ces transferts sont encadrés par des garanties appropriées (clauses contractuelles types de la Commission Européenne).

## 8. Durée de conservation

| Données | Durée de conservation |
|---|---|
| Données de compte (actif) | Tant que le compte est actif |
| Données de compte (supprimé) | 13 mois en archive intermédiaire |
| Données de paiement / facturation | 10 ans (obligation comptable) |
| Logs de connexion | 1 an |
| Cookies | 13 mois maximum |

## 9. Vos droits

Conformément au RGPD, vous disposez des droits suivants :

- **Droit d'accès** : obtenir une copie de vos données
- **Droit de rectification** : corriger des données inexactes
- **Droit à l'effacement** : demander la suppression de vos données (« droit à l'oubli »)
- **Droit à la limitation** : restreindre le traitement
- **Droit à la portabilité** : récupérer vos données dans un format structuré
- **Droit d'opposition** : vous opposer à un traitement
- **Droit de retirer votre consentement** à tout moment
- **Droit d'introduire une réclamation** auprès de la CNIL (www.cnil.fr)

Pour exercer ces droits, contactez-nous à : **dpo@yamba.com**

## 10. Sécurité

Yamba met en œuvre des mesures techniques et organisationnelles appropriées pour protéger vos données :

- Chiffrement des mots de passe (bcrypt)
- Connexions HTTPS/TLS
- Tokens d'authentification rotatifs (JWT + refresh tokens)
- Authentification par OTP à l'inscription
- Restrictions d'accès en interne
- Audits de sécurité réguliers

## 11. Cookies

Notre politique cookies détaille les cookies utilisés sur la Plateforme. Voir : \`/legal/cookies\`

## 12. Modifications

La présente Politique peut être modifiée. Les utilisateurs seront informés des modifications substantielles par e-mail ou via la Plateforme.

## 13. Contact

Pour toute question relative à vos données personnelles :

- **DPO** : dpo@yamba.com
- **Adresse postale** : [adresse à compléter]

Vous pouvez également introduire une réclamation auprès de la CNIL : [www.cnil.fr](https://www.cnil.fr)
`,
  terms_en: `> ⚠️ **BETA VERSION — Document not legally validated**
> This document is a placeholder that must be reviewed by a lawyer before production.

## 1. Purpose

These Terms of Service ("ToS") govern the access to and use of the Yamba platform (the "Platform") operated by Telama, and define the rights and obligations of its users.

## 2. About the platform

Yamba is a peer-to-peer marketplace for shipping light parcels, connecting:

- **Shippers** who wish to send parcels
- **Carriers** (also called "Trippers") who accept to carry parcels during their trips

Yamba does not perform the transport itself. It acts as a technical intermediary facilitating the connection between users.

## 3. Registration

Using the Platform requires creating a user account. To register, the user must:

- Be a natural person of legal age
- Have a valid email address
- Provide accurate and up-to-date information
- Accept these Terms and the Privacy Policy

Registration includes email verification (OTP code) to ensure account authenticity.

## 4. How the platform works

### 4.1 Publishing a trip

Carriers can publish a trip with:

- The transport mode (plane, train, car)
- Origin and destination
- Departure and arrival times
- Accepted parcel categories
- Pricing conditions

### 4.2 Shipping request

Shippers can search for a matching trip and send a request to the carrier. The carrier is free to accept or decline.

### 4.3 Payment

Payments are processed through Stripe Connect. Yamba charges a commission on each transaction. Fee details are displayed at booking time.

## 5. User obligations

Users agree to:

- Comply with applicable laws and regulations
- Not transport illicit, dangerous, or prohibited goods
- Provide accurate information
- Not impersonate third parties
- Communicate courteously and respectfully

The following are prohibited:

- Weapons, ammunition, explosives
- Drugs and illegal substances
- Live animals
- Hazardous materials
- Stolen or counterfeit goods

## 6. Liability

### 6.1 Yamba's liability

Yamba acts as a technical intermediary. Its liability shall not be engaged:

- In case of dispute between a shipper and a carrier
- In case of loss, theft, or damage to a parcel
- In case of breach of commitments between users

### 6.2 Users' liability

Each user is solely responsible for:

- The content they publish
- The commitments they make
- The accuracy of the information provided
- The legal compliance of parcels sent or carried

## 7. Personal data

Personal data processing is detailed in the Privacy Policy, available at \`/legal/privacy\`.

## 8. Intellectual property

All elements of the Platform (texts, images, logos, code) are protected by intellectual property law. Reproduction, representation, or exploitation without prior authorization is prohibited.

## 9. Suspension and termination

Yamba reserves the right to suspend or terminate an account in case of:

- Breach of these Terms
- Fraudulent behavior
- Behavior contrary to the community spirit

Users can delete their account at any time from their settings.

## 10. Modification of the Terms

Yamba reserves the right to modify these Terms at any time. Users will be informed of substantial modifications and invited to accept the new version.

## 11. Applicable law and jurisdiction

These Terms are governed by French law. Any dispute shall fall under the exclusive jurisdiction of French courts, subject to mandatory consumer protection provisions.

## 12. Contact

For any question regarding these Terms:

- **Email**: legal@yamba.com
- **Support**: support@yamba.com
`,
  terms_fr: `> ⚠️ **VERSION BÊTA — Document non validé juridiquement**
> Ce document est un placeholder à valider par un avocat avant la mise en production.

## 1. Objet

Les présentes Conditions Générales d'Utilisation (ci-après « CGU ») ont pour objet de définir les modalités d'accès et d'utilisation de la plateforme Yamba (ci-après « la Plateforme ») éditée par la société Telama, ainsi que les droits et obligations des utilisateurs.

## 2. Présentation de la plateforme

Yamba est une marketplace de transport de colis légers entre particuliers, mettant en relation :

- Les **expéditeurs** (Shippers) qui souhaitent envoyer des colis
- Les **transporteurs** (Trippers ou Carriers) qui acceptent de transporter ces colis lors de leurs trajets

Yamba ne réalise pas elle-même les transports. Elle agit uniquement comme intermédiaire technique facilitant la mise en relation des utilisateurs.

## 3. Inscription

L'utilisation de la Plateforme nécessite la création d'un compte utilisateur. Pour s'inscrire, l'utilisateur doit :

- Être une personne physique majeure
- Disposer d'une adresse e-mail valide
- Fournir des informations exactes et à jour
- Accepter les présentes CGU et la Politique de confidentialité

L'inscription comporte une vérification par e-mail (code OTP) afin de garantir l'authenticité du compte.

## 4. Fonctionnement de la plateforme

### 4.1 Publication d'un trajet

Les transporteurs peuvent publier un trajet en indiquant :

- Le mode de transport (avion, train, voiture)
- L'origine et la destination
- Les dates et horaires de départ et d'arrivée
- Les catégories de colis acceptées
- Les conditions tarifaires

### 4.2 Demande de transport

Les expéditeurs peuvent rechercher un trajet correspondant à leur besoin et adresser une demande au transporteur. Le transporteur est libre d'accepter ou de refuser la demande.

### 4.3 Paiement

Le paiement s'effectue via Stripe Connect. Yamba prélève une commission sur chaque transaction. Le détail des frais est précisé au moment de la réservation.

## 5. Obligations des utilisateurs

Les utilisateurs s'engagent à :

- Respecter les lois et règlements en vigueur
- Ne pas transporter de marchandises illicites, dangereuses ou interdites
- Fournir des informations exactes
- Ne pas usurper l'identité d'un tiers
- Communiquer de manière courtoise et respectueuse

Sont notamment interdits le transport :

- D'armes, munitions, explosifs
- De stupéfiants et substances illégales
- D'animaux vivants
- De matières dangereuses
- D'objets volés ou contrefaits

## 6. Responsabilité

### 6.1 Responsabilité de Yamba

Yamba agit en qualité d'intermédiaire technique. Sa responsabilité ne saurait être engagée :

- En cas de litige entre un expéditeur et un transporteur
- En cas de perte, vol, ou détérioration d'un colis
- En cas de non-respect des engagements pris entre utilisateurs

### 6.2 Responsabilité des utilisateurs

Chaque utilisateur est seul responsable :

- Du contenu qu'il publie
- Des engagements qu'il prend
- De l'exactitude des informations qu'il fournit
- De la conformité légale des colis qu'il envoie ou transporte

## 7. Données personnelles

Le traitement des données personnelles est détaillé dans la Politique de confidentialité, accessible à l'adresse \`/legal/privacy\`.

## 8. Propriété intellectuelle

L'ensemble des éléments de la Plateforme (textes, images, logos, code) est protégé par le droit de la propriété intellectuelle. Toute reproduction, représentation, ou exploitation sans autorisation préalable est interdite.

## 9. Suspension et résiliation

Yamba se réserve le droit de suspendre ou résilier un compte en cas de :

- Violation des présentes CGU
- Comportement frauduleux
- Comportement manifestement contraire à l'esprit de la communauté

L'utilisateur peut à tout moment supprimer son compte depuis ses paramètres.

## 10. Modification des CGU

Yamba se réserve le droit de modifier les présentes CGU à tout moment. Les utilisateurs seront informés des modifications substantielles et invités à accepter la nouvelle version.

## 11. Droit applicable et juridiction compétente

Les présentes CGU sont régies par le droit français. Tout litige relèvera de la compétence exclusive des tribunaux français, sous réserve des dispositions impératives applicables aux consommateurs.

## 12. Contact

Pour toute question relative aux présentes CGU :

- **E-mail** : legal@yamba.com
- **Support** : support@yamba.com
`,
} as const;

export type CleDeDocumentLegal = keyof typeof DOCUMENTS_LEGAUX;
