"use client";

import { SectionKey } from "@/app/[locale]/dashboard/dashboard.config";
import { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import MyDeals from "@/components/dashboard/sections/MyDeals";
import MyShipments from "@/components/dashboard/sections/MyShipments";
import CreateTrip from "@/components/dashboard/sections/CreateTrip";
import Messages from "@/components/dashboard/sections/Messages";
import Notifications from "@/components/dashboard/sections/Notifications";
import FinancesSection from "@/components/dashboard/sections/FinancesSection";
import VersementsSection from "@/components/dashboard/sections/VersementsSection";
import BecomeYamber from "@/components/dashboard/sections/BecomeYamber";
import Profile from "@/components/dashboard/sections/Profile";
import Security from "@/components/dashboard/sections/Security";
import SettingsSection from "@/components/dashboard/sections/SettingsSection";
import Help from "@/components/dashboard/sections/Help";
import HomeSection from "@/components/dashboard/sections/Home";

type Props = {
  section: SectionKey;
  copy: DashboardCopy;
  isFr: boolean;
};

export default function DashboardSectionRenderer({ section, copy, isFr }: Props) {
  switch (section) {
    case "home":
      return <HomeSection copy={copy} />;
    /* **D265 — LA BRANCHE `trips` EST RETIRÉE, parce qu'elle était MORTE.**
       En App Router, un segment STATIQUE l'emporte sur un segment dynamique :
       `dashboard/trips/page.tsx` existe, donc `/dashboard/trips` rend
       `MyTripsList` et ce `case` n'était atteignable par AUCUNE URL. Vérifié
       par les importeurs : `MyTrips` n'était importé que d'ici, et ce rendu
       n'est monté que par `dashboard/[section]`.
       Une fiche interdit désormais qu'une section ait les deux
       (`recensement-des-routes.spec.ts`). */
    // D180 lot 4a — la troisième porte du groupe « Activité », nommée par D169
    // comme un écart web/mobile et laissée à faire.
    case "deals":
      return <MyDeals copy={copy} isFr={isFr} />;
    case "shipments":
      return <MyShipments copy={copy} />;
    case "create":
      return <CreateTrip copy={copy} />;
    case "messages":
      return <Messages copy={copy} />;
    case "notifications":
      return <Notifications copy={copy} />;
    // Finances : fusion Paiements + Portefeuille. **D149 ter a retiré les deux
    // `case` de `payments`/`wallet`** : ils ne sont plus des `SectionKey`, donc
    // ce `switch` ne peut plus les recevoir — `resolveSectionKey` les résout en
    // amont, à la frontière de l'URL, où est leur place. *Un garde posé après
    // la conversion garde contre un type qui n'existe plus.*
    case "finances":
      return <FinancesSection copy={copy} />;
    // D168 lot 1b — « Versements » dit PAR OÙ l'argent arrive, là où « Finances »
    // dit COMBIEN. `copy` lui sert pour la porte sudo, pas pour ses titres.
    case "payouts":
      return <VersementsSection copy={copy} />;
    case "profile":
      return <Profile copy={copy} />;
    case "yamber":
      return <BecomeYamber copy={copy} />;
    case "security":
      return <Security copy={copy} />;
    case "settings":
      return <SettingsSection copy={copy} />;
    case "help":
      return <Help copy={copy} isFr={isFr} />;
    default:
      return <HomeSection copy={copy} />;
  }
}
