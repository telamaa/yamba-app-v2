# YAMBA — PARAMÈTRES DE LA PLATEFORME (généré, D62)

> Fichier GÉNÉRÉ par `npx tsx scripts/generate-settings-doc.ts` depuis le catalogue
> `packages/libs/api-contracts/src/admin/platform-settings.schema.ts`. Ne pas éditer à la main :
> la page admin « Paramètres », ses info-bulles, l'OpenAPI et ce document lisent la même source.
> Les valeurs ci-dessous sont les **défauts** (= le code au moment de la gravure) ; les valeurs
> en vigueur se lisent dans l'admin ou par `seed-settings.ts --show`.

## Trois classes (D62 2A)

- **A — réglable en ligne** : 53 clés ci-dessous. Portée **métier** = super administrateur seul ; portée **exploitation** = profil Exploitation (OPS) ou super administrateur. Lecture ouverte à tous les profils.
- **B — modifiable par déploiement seulement** : les invariants de sécurité (liste en fin de document).
- **C — prévue, pas encore lue par le code** : nommée au §13 des règles métier, absente de la page tant qu'aucun consommateur n'existe.

Règles communes : motif ≥ 20 caractères, une ligne de journal par clé (avant / après), email à tous les super administrateurs, effet dans les 30 s, **jamais rétroactif** (snapshot de réservation, COM-04 / PRC-08). Bornes et cohérence (S ≤ M ≤ L, intervalle de relance ≥ délai, plafond de Garantie ≥ prime, top ≥ confirmé) refusées côté serveur quel que soit le rôle.

## Prix et commission

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `pricing.commissionPct` | Commission Yamba *(CGU)* | **12 %** | 5 % → 20 % | métier | D16 · COM-01 | deal-service, trip-service, user-ui |
| `pricing.commissionFloorCents` | Plancher de commission *(CGU)* | **3,00 €** | 1,00 € → 10,00 € | métier | D16 · COM-02 | deal-service, trip-service, user-ui |
| `pricing.billingFloorKg` | Plancher de facturation *(CGU)* | **2.3 kg** | 0.5 kg → 5 kg | métier | D81 · PRC-06 | deal-service, trip-service, user-ui |
| `pricing.sizeMinKgS` | Poids minimum — taille S *(CGU)* | **0 kg** | 0 kg → 10 kg | métier | D81 · PRC-03 | deal-service, trip-service, user-ui |
| `pricing.sizeMinKgM` | Poids minimum — taille M *(CGU)* | **3 kg** | 0 kg → 10 kg | métier | D81 · PRC-03 | deal-service, trip-service, user-ui |
| `pricing.sizeMinKgL` | Poids minimum — taille L *(CGU)* | **6 kg** | 0 kg → 10 kg | métier | D81 · PRC-03 | deal-service, trip-service, user-ui |
| `pricing.referenceKg` | Colis de référence (comparabilité) | **2 kg** | 1 kg → 10 kg | métier | D33 | trip-service |

- **Commission Yamba** (`pricing.commissionPct`) — Pourcentage prélevé sur le transport, payé par l'Expéditeur ; les frais Stripe sont absorbés dedans. Ne change rien aux réservations déjà faites : leur prix est figé (COM-04, PRC-08). *Exemple : Transport 20 € → commission 2,40 € (12 %).*
- **Plancher de commission** (`pricing.commissionFloorCents`) — La commission ne descend jamais sous ce montant, même sur un petit colis. Ne change rien aux réservations déjà faites : leur prix est figé (COM-04, PRC-08). *Exemple : Transport 8 € → 12 % = 0,96 €, plancher 3 € appliqué.*
- **Plancher de facturation** (`pricing.billingFloorKg`) — Un colis est toujours facturé au moins ce poids. En kilos et non en euros : le plancher suit alors le tarif du Voyageur, donc le corridor. Ne change rien aux réservations déjà faites : leur prix est figé (COM-04, PRC-08). *Exemple : 2,3 kg à 3,50 €/kg → 8,05 € minimum ; le même plancher à 12 €/kg → 27,60 €.*
- **Poids minimum — taille S** (`pricing.sizeMinKgS`) — Poids facturé minimum d'un petit colis. Vaut 0 par choix : S est le gabarit de référence, il ne paie que le poids et le plancher — sinon les petits objets de valeur seraient surtaxés. Ne change rien aux réservations déjà faites : leur prix est figé (COM-04, PRC-08).
- **Poids minimum — taille M** (`pricing.sizeMinKgM`) — Poids facturé minimum d'un colis moyen — la place qu'il prend dans le bagage, pré-calculée pour ne jamais demander de mesures. Ne change rien aux réservations déjà faites : leur prix est figé (COM-04, PRC-08).
- **Poids minimum — taille L** (`pricing.sizeMinKgL`) — Poids facturé minimum d'un grand colis. Doit rester ≥ M ≥ S. Ne change rien aux réservations déjà faites : leur prix est figé (COM-04, PRC-08). *Exemple : Un colis L d'1 kg est facturé 6 kg — et en réserve 6 dans le bagage (CAP-01).*
- **Colis de référence (comparabilité)** (`pricing.referenceKg`) — Poids du colis de référence qui rend les offres comparables dans la recherche (tri par prix). Les trajets déjà publiés gardent leur valeur jusqu'au script de recalcul. *Exemple : 12 €/kg → prix comparable 24 €.*

## Garantie Yamba

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `protection.extendedPremiumCents` | Prime Garantie étendue *(CGU)* | **6,00 €** | 0,00 € → 50,00 € | métier | D22 · GAR-06 | deal-service, user-ui |
| `protection.extendedCapCents` | Plafond Garantie étendue *(CGU)* | **500,00 €** | 100,00 € → 2000,00 € | métier | D22 · GAR-03 | deal-service, user-ui |

- **Prime Garantie étendue** (`protection.extendedPremiumCents`) — Prix payé par l'Expéditeur pour la Garantie étendue, ajouté au total. Ne change rien aux réservations déjà faites : leur prix est figé (COM-04, PRC-08).
- **Plafond Garantie étendue** (`protection.extendedCapCents`) — Valeur maximale couverte par la Garantie étendue. Figure dans les CGU.

## Annulation

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `cancellation.fullRefundUntilHours` | Remboursement intégral jusqu'à *(CGU)* | **48 h** | 0 h → 168 h | métier | ANN-01 · D21 | deal-service |
| `cancellation.lateRetentionPct` | Retenue d'annulation tardive *(CGU)* | **50 %** | 0 % → 100 % | métier | ANN-01 · D39 · D50 | deal-service |

- **Remboursement intégral jusqu'à** (`cancellation.fullRefundUntilHours`) — Nombre d'heures avant le départ jusqu'auquel une annulation après acceptation est remboursée à 100 %. En deçà, la retenue s'applique. *Exemple : Départ samedi 10 h : intégral jusqu'à jeudi 10 h.*
- **Retenue d'annulation tardive** (`cancellation.lateRetentionPct`) — Part du total retenue quand l'Expéditeur annule après la fenêtre ; le Voyageur en reçoit sa part nette au prorata. *Exemple : Total 30 € annulé la veille → 15 € rendus.*

## Notation

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `rating.windowDays` | Fenêtre de notation *(CGU)* | **14 j** | 1 j → 60 j | métier | D53 · RG-NOTE-01 | deal-service |

- **Fenêtre de notation** (`rating.windowDays`) — Jours pendant lesquels les deux parties peuvent se noter après la fin du deal ; les notes se révèlent à la fin de la fenêtre ou quand les deux ont noté.

## Litiges

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `dispute.verificationWindowDays` | Fenêtre de vérification avant versement | **4 j** | 1 j → 30 j | métier | B4 · D323 | deal-service |
| `dispute.responseDelayHours` | Délai de réponse au litige | **72 h** | 12 h → 336 h | métier | D55 1A · RG-MED-02 | deal-service |

- **Fenêtre de vérification avant versement** (`dispute.verificationWindowDays`) — Jours APRÈS LA REMISE pendant lesquels l'Expéditeur peut ouvrir un litige. Le versement du Voyageur attend la fin de cette fenêtre : c'est elle qui rend le séquestre utile. ⚠️ Jamais rétroactif — une réservation déjà remise garde l'échéance figée à sa remise. *Exemple : Remise le 2 à 14 h avec 4 jours → versement le 6 à 14 h.*
- **Délai de réponse au litige** (`dispute.responseDelayHours`) — Heures laissées au Voyageur pour donner sa version avant que le litige devienne décidable sans elle. *Exemple : Litige ouvert lundi 9 h → décidable jeudi 9 h.*

## Réputation

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `reputation.carrier.confirmedMinDeals` | Voyageur confirmé : deals minimum | **3** | 1 → 50 | métier | D29① · REP-03 | deal-service |
| `reputation.carrier.topMinDeals` | Voyageur top : deals minimum | **10** | 1 → 200 | métier | REP-03 | deal-service |
| `reputation.carrier.topMinRating` | Voyageur top : note minimale | **4.8 / 5** | 3 / 5 → 5 / 5 | métier | REP-03 | deal-service |
| `reputation.carrier.topMaxLateCancellations` | Voyageur top : annulations tolérées | **0** | 0 → 10 | métier | REP-03 | deal-service |
| `reputation.shipper.confirmedMinDeals` | Expéditeur fiable : deals minimum | **3** | 1 → 50 | métier | REP-03 | deal-service |
| `reputation.shipper.topMinDeals` | Expéditeur top : deals minimum | **5** | 1 → 200 | métier | REP-03 | deal-service |
| `reputation.shipper.topMinRating` | Expéditeur top : note minimale | **4.8 / 5** | 3 / 5 → 5 / 5 | métier | REP-03 | deal-service |
| `reputation.shipper.topMaxLateCancellations` | Expéditeur top : annulations tardives tolérées | **0** | 0 → 10 | métier | REP-03 | deal-service |

- **Voyageur confirmé : deals minimum** (`reputation.carrier.confirmedMinDeals`) — Nombre de deals terminés à partir duquel un Voyageur passe de « nouveau » à « confirmé ».
- **Voyageur top : deals minimum** (`reputation.carrier.topMinDeals`) — Deals terminés nécessaires au niveau « top » (avec la note et les annulations ci-dessous).
- **Voyageur top : note minimale** (`reputation.carrier.topMinRating`) — Moyenne révélée minimale pour le niveau « top ».
- **Voyageur top : annulations tolérées** (`reputation.carrier.topMaxLateCancellations`) — Annulations après acceptation tolérées pour rester « top ».
- **Expéditeur fiable : deals minimum** (`reputation.shipper.confirmedMinDeals`) — Deals terminés à partir desquels un Expéditeur est « confirmé ».
- **Expéditeur top : deals minimum** (`reputation.shipper.topMinDeals`) — Deals terminés nécessaires au niveau « top » côté Expéditeur.
- **Expéditeur top : note minimale** (`reputation.shipper.topMinRating`) — Moyenne révélée minimale pour le niveau « top » côté Expéditeur.
- **Expéditeur top : annulations tardives tolérées** (`reputation.shipper.topMaxLateCancellations`) — Annulations tardives tolérées pour rester « top » côté Expéditeur.

## Messagerie

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `messaging.writeDaysAfterEnd` | Fil ouvert après la fin du deal | **14 j** | 0 j → 90 j | métier | D61 2A · RG-FCH-07 | message-service |
| `messaging.phoneRevealLeadHours` | Numéro révélé avant le rendez-vous | **2 h** | 0 h → 72 h | métier | D61 4A | message-service |
| `messaging.directThreadsPerDay` | Nouveaux fils directs par membre | **10** | 0 → 100 | métier | D338 1E ③ · R56.2 | message-service |
| `messaging.retentionDays` | Conservation des conversations | **365 j** | 30 j → 1095 j | exploitation | D61 8A · RG-FCH-22 | message-service |
| `messaging.reminderDelayMinutes` | Relance email après | **15 min** | 1 min → 1440 min | exploitation | D61 6A · RG-FCH-17 | message-service |
| `messaging.reminderMinIntervalMinutes` | Au plus une relance toutes les | **60 min** | 5 min → 1440 min | exploitation | D61 6A · RG-FCH-17 | message-service |

- **Fil ouvert après la fin du deal** (`messaging.writeDaysAfterEnd`) — Jours pendant lesquels on peut encore écrire dans la conversation après la fin du deal ; ensuite lecture seule.
- **Numéro révélé avant le rendez-vous** (`messaging.phoneRevealLeadHours`) — Heures avant le rendez-vous de remise (à défaut le départ) à partir desquelles le numéro de l'autre partie peut être affiché. *Exemple : Remise à 14 h → numéro disponible dès 12 h.*
- **Nouveaux fils directs par membre** (`messaging.directThreadsPerDay`) — Combien de PREMIERS fils directs un membre peut ouvrir sur 24 h glissantes. Répondre dans un fil existant n'est jamais plafonné. 0 ferme l'ouverture de tout nouveau fil. *Exemple : 10 → le onzième inconnu de la journée reçoit DAILY_LIMIT_REACHED ; la fenêtre glisse, elle ne se remet pas à zéro à minuit.*
- **Conservation des conversations** (`messaging.retentionDays`) — Jours après la fin du deal (ou la dernière activité) au bout desquels la conversation est purgée ; les signalements survivent.
- **Relance email après** (`messaging.reminderDelayMinutes`) — Minutes pendant lesquelles un message doit rester non lu avant l'email de relance (le cron passe toutes les 5 min).
- **Au plus une relance toutes les** (`messaging.reminderMinIntervalMinutes`) — Intervalle minimal entre deux emails de relance pour une même conversation et un même destinataire. Doit rester ≥ le délai de relance.

## Alertes d'exploitation

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `alerts.payoutFailedHours` | Deal terminé, versement toujours en échec depuis | **48 h** | 1 h → 336 h | exploitation | D59 3A · A198 | deal-service |
| `alerts.disputeUndecidedHours` | Litige décidable sans décision depuis | **72 h** | 1 h → 336 h | exploitation | D59 3A · A131 | deal-service |
| `alerts.retentionHeldDays` | Retenue non arbitrée depuis | **7 j** | 1 j → 60 j | exploitation | D59 3A | deal-service |
| `alerts.reversalOpenHours` | Renversement ouvert depuis | **48 h** | 1 h → 336 h | exploitation | D59 3A | deal-service |
| `alerts.outboxParkedAttempts` | Événement parqué après | **10** | 1 → 10 | exploitation | D59 3A · A176 | deal-service |
| `alerts.outboxLagMinutes` | Relais en retard depuis | **15 min** | 1 min → 1440 min | exploitation | D59 3A | deal-service, auth-service |
| `alerts.emailsFailedWindowHours` | Emails en échec : fenêtre | **24 h** | 1 h → 168 h | exploitation | D59 3A | deal-service |
| `alerts.noTripPublishedDays` | Aucun trajet publié depuis | **7 j** | 1 j → 90 j | exploitation | D59 3A | deal-service |
| `alerts.acceptanceRateWindowDays` | Taux d'acceptation : fenêtre | **7 j** | 1 j → 90 j | exploitation | D59 3A | deal-service |
| `alerts.acceptanceRateMinPct` | Taux d'acceptation minimum | **30 %** | 0 % → 100 % | exploitation | D59 3A | deal-service |
| `alerts.acceptanceRateMinRequests` | Taux d'acceptation : demandes minimum | **5** | 1 → 1000 | exploitation | D59 3A | deal-service |

- **Deal terminé, versement toujours en échec depuis** (`alerts.payoutFailedHours`) — Heures APRÈS LA FIN DU DEAL au-delà desquelles un versement encore en échec devient une alerte. La mesure porte sur la fin du deal (l'argent dû au Voyageur est en retard), pas sur la date du premier échec (A198 c).
- **Litige décidable sans décision depuis** (`alerts.disputeUndecidedHours`) — Heures après lesquelles un litige décidable et non décidé devient une alerte.
- **Retenue non arbitrée depuis** (`alerts.retentionHeldDays`) — Jours après lesquels une retenue d'annulation non arbitrée devient une alerte.
- **Renversement ouvert depuis** (`alerts.reversalOpenHours`) — Heures après lesquelles un renversement de versement ouvert devient une alerte.
- **Événement parqué après** (`alerts.outboxParkedAttempts`) — Nombre de tentatives de relais à partir duquel un événement de l'outbox est signalé parqué. Le relais abandonne à 10 tentatives (constante de déploiement) : le seuil peut alerter plus tôt, jamais plus tard.
- **Relais en retard depuis** (`alerts.outboxLagMinutes`) — Minutes de retard du relais d'événements à partir desquelles une alerte est levée.
- **Emails en échec : fenêtre** (`alerts.emailsFailedWindowHours`) — Fenêtre glissante (heures) dans laquelle un email en échec déclenche l'alerte.
- **Aucun trajet publié depuis** (`alerts.noTripPublishedDays`) — Jours sans nouvelle publication de trajet avant l'alerte de liquidité.
- **Taux d'acceptation : fenêtre** (`alerts.acceptanceRateWindowDays`) — Jours sur lesquels le taux d'acceptation des demandes est calculé.
- **Taux d'acceptation minimum** (`alerts.acceptanceRateMinPct`) — En dessous de ce pourcentage sur la fenêtre, alerte.
- **Taux d'acceptation : demandes minimum** (`alerts.acceptanceRateMinRequests`) — Nombre minimal de demandes sur la fenêtre pour que le taux soit significatif.

## Alertes trajet (membres)

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `savedroutes.extensionMonths` | Durée d'une prolongation | **6** | 1 → 24 | métier | D198 · D216 | auth-service, trip-service |
| `savedroutes.expiryNoticeDays` | Préavis avant expiration | **7 j** | 1 j → 60 j | exploitation | D198 · D216 | trip-service |

- **Durée d'une prolongation** (`savedroutes.extensionMonths`) — Durée ajoutée à une alerte trajet quand son propriétaire la prolonge, à partir du jour de la prolongation. Jamais rétroactif : les alertes déjà prolongées gardent leur échéance. *Exemple : Prolongée le 5 décembre avec 6 mois → expire le 5 juin.*
- **Préavis avant expiration** (`savedroutes.expiryNoticeDays`) — Nombre de jours avant l'échéance auquel l'e-mail « ton alerte expire bientôt » part. Un seul envoi par échéance ; une prolongation rouvre le droit à un nouvel avertissement. *Exemple : Échéance le 12 janvier, préavis 7 jours → e-mail le 5 janvier.*

## Documents

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `documents.maxDocsPerTrip` | Documents par trajet | **5** | 1 → 20 | exploitation | ex-SiteConfig | trip-service |
| `documents.maxDocSizeMb` | Taille maximale d'un document | **5 Mo** | 1 Mo → 25 Mo | exploitation | ex-SiteConfig | trip-service |

- **Documents par trajet** (`documents.maxDocsPerTrip`) — Nombre maximal de justificatifs (billets…) attachés à un trajet.
- **Taille maximale d'un document** (`documents.maxDocSizeMb`) — Taille maximale (Mo) d'un justificatif de trajet, vérifiée côté serveur.

## Données personnelles

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `privacy.recipientRetentionDays` | Effacement du destinataire après | **30 j** | 7 j → 365 j | exploitation | D63 5A · RGP-02 | deal-service |

- **Effacement du destinataire après** (`privacy.recipientRetentionDays`) — Jours après la fin d'un deal au bout desquels le nom, le téléphone et l'email du destinataire (un tiers sans compte) sont effacés de la réservation. Jamais avant : un litige ou une preuve de remise peut en avoir besoin.

## Conservation

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `retention.notificationsDays` | Notifications in-app | **365 j** | 30 j → 1095 j | exploitation | D64 6A · RGP-01 | notification-service |
| `retention.emailDeliveriesDays` | Traces d'envoi d'emails | **365 j** | 30 j → 1095 j | exploitation | D64 6A · RGP-01 | notification-service |
| `retention.consumedEventsDays` | Registre des événements consommés | **90 j** | 7 j → 365 j | exploitation | D64 6A | notification-service |
| `retention.outboxPublishedDays` | Événements d'outbox publiés | **90 j** | 7 j → 365 j | exploitation | D64 6A | deal-service, message-service |
| `retention.memberAuthEventsDays` | Journal d'authentification des membres | **180 j** | 30 j → 365 j | exploitation | D158 1G · RGP-01 | auth-service |

- **Notifications in-app** (`retention.notificationsDays`) — Jours après lesquels une notification du tableau de bord est supprimée (lue ou non).
- **Traces d'envoi d'emails** (`retention.emailDeliveriesDays`) — Jours de conservation des traces d'emails (statut, erreur) — jamais le contenu, qui n'est pas stocké.
- **Registre des événements consommés** (`retention.consumedEventsDays`) — Jours de conservation du registre d'idempotence des consumers (dédoublonnage) ; au-delà, un événement rejoué serait retraité.
- **Événements d'outbox publiés** (`retention.outboxPublishedDays`) — Jours de conservation des événements déjà publiés sur Redpanda ; un événement jamais publié (parqué) n'est jamais supprimé.
- **Journal d'authentification des membres** (`retention.memberAuthEventsDays`) — Jours de conservation du journal d'authentification d'un membre (demande, succès, échec, blocage d'un code de connexion) — jamais le code ni son empreinte, qui ne sont pas stockés. La CNIL retient six mois pour un journal de connexion : le défaut est 180 jours, et le plafond d'un an est volontaire.

## Confiance (TrustScore interne)

| Clé | Libellé | Défaut | Bornes | Portée | Règle | Lu par |
|---|---|---|---|---|---|---|
| `trust.newAccountDays` | Compte neuf pendant | **30 j** | 7 j → 180 j | exploitation | D71 · CNF-06 · REP-04 | deal-service, auth-service |
| `trust.newAccount.maxDeclaredValueCents` | Compte neuf : valeur déclarée max par colis | **300,00 €** | 50,00 € → 5000,00 € | métier | D71 · CNF-06 | deal-service |
| `trust.newAccount.maxWeightKg` | Compte neuf : poids max par colis | **10 kg** | 1 kg → 30 kg | métier | D71 · CNF-06 | deal-service |
| `trust.newAccount.maxShipmentsPerMonth` | Compte neuf : envois par mois civil | **5** | 1 → 50 | exploitation | D71 · CNF-06 | deal-service |

- **Compte neuf pendant** (`trust.newAccountDays`) — Âge du compte (jours) en dessous duquel un membre sans historique (moins de 3 deals terminés) est « neuf » : ses réservations sont plafonnées et sa vélocité est surveillée.
- **Compte neuf : valeur déclarée max par colis** (`trust.newAccount.maxDeclaredValueCents`) — Au-delà, la réservation est refusée (409 NEW_ACCOUNT_CAP) tant que le compte est neuf ou à risque. Le membre lit le plafond dans le message. *Exemple : 300 € : un colis de 450 € déclarés est refusé pour un compte de 10 jours*
- **Compte neuf : poids max par colis** (`trust.newAccount.maxWeightKg`) — Même refus 409 NEW_ACCOUNT_CAP au-delà, pour les colis PARCEL.
- **Compte neuf : envois par mois civil** (`trust.newAccount.maxShipmentsPerMonth`) — Nombre de demandes de réservation créées depuis le 1er du mois à partir duquel une nouvelle demande est refusée.

## Classe B — modifiables par déploiement seulement

| Paramètre | Valeur | Règle |
|---|---|---|
| Session membre : inactivité | 60 min (7 j avec « rester connecté ») | D27 · RG-A-13 |
| Session membre : durée maximale | 7 j (30 j avec « rester connecté ») | D27 · RG-A-14 |
| Session admin | accès 15 min · inactivité 45 min · 12 h de vie | D54 8A · RG-ADM-05 |
| Code OTP : validité | 10 min | RG-A-01 |
| 2FA admin : blocage | 5 échecs → 15 min | RG-ADM-04 |
| Code de livraison : blocage | 3 codes faux → 15 min | D4 · RG-P-06 |
| Motifs au journal | 20 caractères (sanction, masquage, export) · 50 (décision de médiation, remboursement manuel) | D54 6A · D56 2A · D58 3A |
| Invitation admin : validité | 48 h | D56 · RG-ADM-10 |

## Classe C — prévues, pas encore lues par le code

| Clé (§13) | Règle |
|---|---|
| `WEIGHT_TOLERANCE_PCT` | PRC-07 · RG-B-11 |
| `SUGGESTION_EXPRESS_CAP_PCT` | PRC-10 |
| `IDENTITY_REQUIRED_FROM` | CNF-05 |
| `PROTECTION_BASIC_CAP / PROTECTION_PROVIDER` | GAR-01/03 |
| `REPORT_REVIEW_THRESHOLD` | SIG-03 |
| `BAG_FORFAIT_DISCOUNT` | PRC-09 |
| `CATEGORY_SURCHARGE_MAX_PCT` | CAT-03 |
