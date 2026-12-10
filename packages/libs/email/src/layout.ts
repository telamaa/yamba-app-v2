/**
 * layout.ts — LE gabarit transactionnel de Yamba (D44 ④)
 * =======================================================
 * Un seul HTML pour tous les emails de tous les services : les emails
 * deviennent des DONNÉES (`EmailContent`) et ce gabarit les met en page.
 * Source EJS embarquée dans le bundle (chaîne TS, pas de fichier lu sur le
 * disque) : fonctionne quel que soit le `cwd` du service (nx serve depuis
 * la racine, `node dist/main.js` depuis apps/<service>, jest).
 *
 * Charte §3.4 : mango #FF9900 = avancer (CTA), teal #0F766E = engager
 * (bandeau), slate = neutre. Pas d'emoji dans les sujets ni les titres.
 * Tables imbriquées + styles inline : c'est ce que les clients mail
 * (Outlook, Gmail) rendent de façon prévisible.
 */

export type EmailNoticeTone = "info" | "warning" | "success";

export type EmailContent = {
  /** Texte caché en tête (aperçu boîte de réception). */
  preheader: string;
  /** Titre du bandeau. */
  title: string;
  /** « Bonjour Awa, » — déjà localisé, déjà avec le prénom. */
  greeting: string;
  /** Paragraphes du corps, dans l'ordre. */
  paragraphs: string[];
  /** Bloc code (OTP) : gros chiffres espacés. */
  code?: { label: string; value: string };
  /**
   * D160 1E — la ligne qui QUALIFIE le code, juste sous lui : sa durée de validité.
   *
   * Elle était dans l'encadré d'avertissement, avec la consigne « si ce n'était pas toi ».
   * **Un encadré qui porte un fait ET une alerte n'est lu comme ni l'un ni l'autre** —
   * constaté en regardant l'e-mail rendu, où il était l'élément le plus lourd après le
   * code. La durée descend donc à côté de ce qu'elle qualifie, et l'encadré ne garde
   * qu'une chose.
   *
   * Discrète par construction (13 px, gris) : c'est une précision, pas une alerte.
   */
  afterCode?: string;
  /**
   * **D269 — UN MONTANT MIS EN VALEUR : un libellé, un chiffre, et rien d'autre.**
   *
   * Ajouté en migrant les gabarits hérités (R19.5), où quatre e-mails portaient
   * un bloc de ce genre — les gains du Voyageur, le montant autorisé, celui
   * remboursé, le motif d'un refus. **Le gabarit commun n'avait aucun
   * emplacement pour eux**, et une migration mécanique les aurait supprimés en
   * silence : ce sont pourtant les chiffres pour lesquels l'e-mail est ouvert.
   *
   * Distinct de `code` : un code se copie (espacement typographique, police à
   * chasse fixe), un montant se lit.
   */
  highlight?: { label: string; value: string };
  /** Encadré (expiration, sécurité, confirmation). */
  notice?: { tone: EmailNoticeTone; text: string };
  /** Bouton principal. */
  cta?: { label: string; url: string };
  /** Petits paragraphes sous le CTA (conseil, contact). */
  footnotes?: string[];
  /** Pied : pourquoi tu reçois cet email. */
  reason: string;
  /** Pied : lien d'aide (« Besoin d'aide ? »). */
  help?: { label: string; url: string };
};

export const NOTICE_STYLES: Record<EmailNoticeTone, { bg: string; border: string; color: string }> = {
  info: { bg: "#f0fdfa", border: "#99f6e4", color: "#115e59" },
  warning: { bg: "#fffbeb", border: "#fde68a", color: "#92400e" },
  success: { bg: "#f0fdf4", border: "#bbf7d0", color: "#166534" },
};

/** Source EJS du gabarit. Variables : locale, subject, content, noticeStyle, year. */
export const LAYOUT_EJS = `<!DOCTYPE html>
<html lang="<%= locale %>">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<!-- D94 3A ③ — sans ces deux lignes, Gmail et Apple Mail inversent D'AUTORITÉ
     la carte blanche en sombre et laissent le bandeau teal intact : un email
     à moitié retourné. On assume les couleurs du gabarit, dans les deux modes. -->
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title><%= subject %></title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;"><%= content.preheader %></div>
<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color:#f8fafc;">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px -4px rgba(0,0,0,0.06);">
        <!-- D94, revue du 10/11 : AUX COULEURS DE YAMBA, c'est-a-dire aux
             DEUX. Le bandeau etait un aplat teal portant un symbole blanc :
             l'email entier ne montrait qu'une couleur sur les deux, et pas la
             principale. Il prend la palette du SITE — en-tete blanc, symbole
             mangue, filet mangue en tete de carte, teal pour ce qui engage.
             Un email doit ressembler au site d'ou il vient. -->
        <tr>
          <td style="height:5px;line-height:5px;font-size:0;background-color:#FF9900;">&nbsp;</td>
        </tr>
        <tr>
          <td style="background-color:#ffffff;padding:30px 24px 22px 24px;text-align:center;">
            <img src="cid:<%= logoCid %>" width="46" height="46" alt="Yamba" style="display:block;margin:0 auto 14px auto;border:0;outline:none;text-decoration:none;height:46px;width:46px;" />
            <h1 style="margin:0;color:#0f172a;font-size:22px;font-weight:800;letter-spacing:-0.5px;line-height:1.3;"><%= content.title %></h1>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 24px 8px 24px;">
            <p style="margin:0 0 16px 0;font-size:16px;line-height:1.6;"><%= content.greeting %></p>
<% content.paragraphs.forEach(function (p) { %>
            <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#334155;"><%= p %></p>
<% }); %>
<% if (content.code) { %>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 24px 0;">
              <tr>
                <td align="center">
                  <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color:#f0fdfa;border:1px solid #5eead4;border-radius:12px;">
                    <tr>
                      <td style="padding:20px 40px;text-align:center;">
                        <p style="margin:0 0 6px 0;font-size:12px;color:#0F766E;text-transform:uppercase;letter-spacing:2px;font-weight:700;"><%= content.code.label %></p>
                        <!-- D94 3A - letter-spacing ajoute l'espace APRES
                             chaque caractere, y compris le DERNIER : le code
                             etait pousse de 8 px vers la droite dans sa boite.
                             Un text-indent de la meme valeur le recentre, et
                             c'est le seul remede qui tienne aussi sous Outlook
                             (une marge droite negative y est ignoree).
                             PAS D'ACCENT GRAVE ICI : ce HTML vit dans un
                             gabarit de chaine TS, un seul le terminerait. -->
                        <p style="margin:0;font-size:36px;font-weight:800;color:#0f172a;letter-spacing:8px;text-indent:8px;font-family:'Courier New',Courier,monospace;"><%= content.code.value %></p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
<% } %>
<% if (content.afterCode) { %>
            <p style="margin:-14px 0 24px 0;font-size:13px;line-height:1.5;color:#64748b;text-align:center;"><%= content.afterCode %></p>
<% } %>
<% if (content.notice) { %>
            <% if (content.highlight) { %>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px 0;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
              <tr>
                <td style="padding:16px 20px;text-align:center;">
                  <p style="margin:0 0 4px 0;font-size:12px;color:#0F766E;text-transform:uppercase;letter-spacing:2px;font-weight:700;"><%= content.highlight.label %></p>
                  <p style="margin:0;font-size:24px;font-weight:800;color:#0f172a;line-height:1.3;"><%= content.highlight.value %></p>
                </td>
              </tr>
            </table>
            <% } %>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px 0;background-color:<%= noticeStyle.bg %>;border:1px solid <%= noticeStyle.border %>;border-radius:10px;">
              <tr>
                <td style="padding:14px 16px;">
                  <p style="margin:0;font-size:14px;line-height:1.5;color:<%= noticeStyle.color %>;"><%= content.notice.text %></p>
                </td>
              </tr>
            </table>
<% } %>
<% if (content.cta) { %>
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:4px auto 24px auto;">
              <tr>
                <td style="background-color:#FF9900;border-radius:12px;">
                  <a href="<%= content.cta.url %>" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#0f172a;text-decoration:none;"><%= content.cta.label %></a>
                </td>
              </tr>
            </table>
<% } %>
<% (content.footnotes || []).forEach(function (f) { %>
            <p style="margin:0 0 12px 0;font-size:13px;line-height:1.6;color:#64748b;"><%= f %></p>
<% }); %>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 24px 24px 24px;background-color:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
            <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:#94a3b8;"><%= content.reason %></p>
<% if (content.help) { %>
            <p style="margin:0 0 6px 0;font-size:12px;"><a href="<%= content.help.url %>" style="color:#0F766E;text-decoration:underline;"><%= content.help.label %></a></p>
<% } %>
            <p style="margin:0;font-size:12px;color:#cbd5e1;">&copy; <%= year %> Yamba</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
