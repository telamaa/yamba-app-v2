# Intégration du logo Yamba (M1 « Porter »)

Ce dossier reprend l'arborescence du monorepo : chaque fichier est déjà à sa place.

## Contenu

| Fichier | Rôle |
|---|---|
| `apps/user-ui/src/components/brand/YambaSymbol.tsx` | Composant React du symbole (variantes `auto`, `white`, `mono`, thème clair/sombre géré) |
| `apps/user-ui/src/components/layout/header/HeaderLogo.tsx` | Header mis à jour : le carré « Y » est remplacé par le symbole |
| `apps/user-ui/src/app/icon.svg` | Favicon vectoriel (convention Next.js App Router) |
| `apps/user-ui/src/app/favicon.ico` | Favicon 16/32/48 px pour les vieux navigateurs |
| `apps/user-ui/src/app/apple-icon.png` | Icône écran d'accueil iPhone (180 px) |
| `apps/user-ui/src/app/manifest.ts` | Manifest PWA (ajout à l'écran d'accueil Android/iOS) |
| `apps/user-ui/public/brand/yamba-symbol*.svg` | Symbole seul : couleurs, sombre, blanc, monochrome |
| `apps/user-ui/public/brand/yamba-icon-192/512/1024.png` | Icônes d'app (1024 = stores App Store / Play Store) |
| `apps/user-ui/public/brand/yamba-icon-maskable-512.png` | Icône Android adaptative (zone de sécurité respectée) |
| `apps/user-ui/public/brand/yamba-email-logo.png` | Symbole blanc pour le header dégradé des emails |

## Étapes

1. Crée une branche depuis `dev` : `git checkout dev && git pull && git checkout -b feat/new-logo`
2. Copie le dossier `apps/` de ce kit à la racine du repo (accepte le remplacement de `HeaderLogo.tsx` et de `favicon.ico`).
3. Lance Claude Code dans WebStorm et colle le prompt ci-dessous.
4. Vérifie en local : header clair/sombre, desktop/mobile, favicon dans l'onglet, « Ajouter à l'écran d'accueil » sur ton téléphone.
5. PR vers `dev`.

## Prompt pour Claude Code

```
Je viens d'ajouter le nouveau logo Yamba (symbole « Porter » : Y d'un seul trait mango #FF9900 qui porte un colis teal #0F766E, #2DD4BF en dark mode).

Fichiers déjà en place :
- apps/user-ui/src/components/brand/YambaSymbol.tsx (composant, variantes auto/white/mono)
- apps/user-ui/src/components/layout/header/HeaderLogo.tsx (déjà mis à jour)
- apps/user-ui/src/app/icon.svg, favicon.ico, apple-icon.png, manifest.ts
- apps/user-ui/public/brand/* (SVG du symbole, PNG d'icônes, yamba-email-logo.png)

Fais ceci :
1. Vérifie que HeaderLogo.tsx compile et que HEADER_COLORS.mango existe toujours dans header.constants.ts.
2. Cherche dans apps/user-ui toutes les autres occurrences de l'ancien logo (carré mango avec la lettre « Y », ex. footer, pages auth, AuthHeroVisual, skeletons, pages d'erreur) et remplace-les par <YambaSymbol />, sans toucher au mot « Yamba » qui reste du texte en police système.
3. Dans apps/user-ui/src/app/[locale]/layout.tsx et apps/user-ui/src/app/layout.tsx, retire toute déclaration manuelle d'icônes (metadata.icons, <link rel="icon">) qui entrerait en conflit avec icon.svg, favicon.ico, apple-icon.png et manifest.ts. Supprime l'ancien favicon s'il existe ailleurs (ex. public/favicon.ico).
4. Vérifie que tailwind.config inclut bien src/components/brand dans content (pour fill-[#0F766E] et dark:fill-[#2DD4BF]).
5. Emails EJS (apps/auth-service et apps/trip-service, dossiers templates) : liste-moi les headers qui affichent encore « Y Yamba » et propose le remplacement par yamba-email-logo.png en pièce jointe inline Nodemailer (cid), pour respecter la règle « zéro image externe ». Ne modifie pas les emails sans mon accord.
6. Lance le lint et le typecheck de user-ui, puis donne-moi la liste des fichiers modifiés.

Conventions à respecter : callbacks des composants client suffixés Action, PascalCase pour les composants, fichiers complets.
```

## Règles d'usage

- Le mot « Yamba » est du texte dans la police système à l'écran ; dans les fichiers figés (PDF, print, merchandising), utiliser Inter Bold.
- Ne pas déformer, incliner ni recolorer le symbole. Taille minimale : 24 px à l'écran, 10 mm en impression.
- Pas d'application native dans le repo aujourd'hui : « mobile » = site responsive + PWA. Pour une future app Expo/React Native, `yamba-icon-1024.png` sert de source pour les icônes des stores.
