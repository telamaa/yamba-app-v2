import type { ReactNode } from "react";
import Footer from "@/components/layout/Footer";

/**
 * Marketing layout — pages avec footer.
 *
 * S'applique aux pages "marketing/contenu" :
 *  - / (home)
 *  - /how-it-works (R55.1 ⑤)
 *  - /become-yamber (futur)
 *  - /help
 *  - /legal/*
 *  - /about, /blog (R55.1 ⑤) — /contact est un `mailto:`, jamais une page
 *
 * Pattern : sticky footer via flex-col. Le main occupe l'espace flexible,
 * le footer reste collé en bas même sur les pages courtes.
 *
 * Pas de <Header /> ici : il est déjà dans le layout parent (app/[locale]/layout.tsx).
 */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    // <div className="flex min-h-[calc(var(--yamba-viewport)-78px)] flex-col">
    //   <main className="flex-1">{children}</main>
    //   <Footer />
    // </div>
    <>
      <main className="min-h-[calc(var(--yamba-viewport)-78px)]">{children}</main>
      <Footer />
    </>
  );
}
