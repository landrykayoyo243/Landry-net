import nodemailer from "nodemailer";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getSecret, saveSecret } from "./secrets.server";
import { generateGeminiContent, parseGeminiJson } from "./gemini.server";
import { uploadBufferToCloudinary } from "./cloudinary.server";
import {
  answerTelegramCallback,
  downloadTelegramFile,
  sendTelegramMessage,
  sendTelegramTyping,
  setTelegramCommands,
} from "./telegram.server";
import {
  generateNewsletterWithAi,
  listScheduledNewsletters,
  listSubscribers,
  scheduleNewsletter,
  sendNewsletterCampaign,
  updateScheduledNewsletter,
} from "./newsletter.server";
import { DEFAULT_SERVICES, type ServiceItem } from "@/config/modules";
import { profile } from "@/content/portfolio";

export const PAIRING_SETTING_KEY = "tg_pairing_code";

export interface TelegramPairingRecord {
  code: string;
  expiresAt: string;
}

export interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id?: number;
    chat?: { id?: number | string };
    from?: { id?: number | string; first_name?: string; username?: string };
    text?: string;
    caption?: string;
    photo?: Array<{ file_id?: string; width?: number; height?: number; file_size?: number }>;
    voice?: { file_id?: string; mime_type?: string; duration?: number };
    audio?: { file_id?: string; mime_type?: string; duration?: number };
  };
  callback_query?: {
    id: string;
    from?: { id?: number | string };
    message?: { chat?: { id?: number | string } };
    data?: string;
  };
}

type PendingAction =
  | {
      kind: "blog";
      id: string;
      title: string;
      slug: string;
      category: string;
      reading_time: number;
      seo_description: string;
      htmlContent: string;
      cover_url?: string;
    }
  | {
      kind: "project";
      id: string;
      title: string;
      slug: string;
      tag: string;
      intro: string;
      summary: string;
      technologies: string[];
      htmlContent: string;
      image_url?: string;
      gallery?: string[];
    }
  | {
      kind: "newsletter";
      id: string;
      subject: string;
      html: string;
    }
  | {
      kind: "email_reply";
      id: string;
      messageId: string;
      recipientName: string;
      recipientEmail: string;
      subject: string;
      replyText: string;
    }
  | {
      kind: "confirm_change";
      id: string;
      targetKind: "scheduled_newsletter" | "blog_post" | "project";
      targetId: string;
      targetLabel: string;
      operation: "update" | "publish" | "unpublish";
      newSubject?: string;
      newTitle?: string;
      newScheduledAt?: string;
      newRecurrence?: "once" | "weekly" | "monthly";
    };

interface QueuedMediaItem {
  id: string;
  url: string;
  alt: string;
  caption: string;
  roleHint: "cover" | "section" | "gallery" | "auto";
  created_at: string;
}

const MEDIA_QUEUE_PREFIX = "tg_media_queue_";

function formatLubumbashiDate(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", { timeZone: "Africa/Lubumbashi" });
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function htmlToTelegramPreview(html: string): string {
  const placeholders: Array<{ token: string; tag: string }> = [];
  let text = html
    .replace(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gis, "\n\n<b>$1</b>\n")
    .replace(/<li[^>]*>(.*?)<\/li>/gis, "\n• $1")
    .replace(/<\/(?:p|div|ul|ol|blockquote)>/gis, "\n\n")
    .replace(/<br\s*\/?>/gis, "\n")
    .replace(/<(?:strong|b)[^>]*>(.*?)<\/(?:strong|b)>/gis, "<b>$1</b>")
    .replace(/<(?:em|i)[^>]*>(.*?)<\/(?:em|i)>/gis, "<i>$1</i>")
    .replace(/<(?!\/?(?:b|i)\b)[^>]+>/gi, "");

  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");

  // Protéger <b>, </b>, <i>, </i> avant escapeHtml
  text = text.replace(/<\/?(?:b|i)>/gi, (match) => {
    const token = `__TG_TAG_${placeholders.length}__`;
    placeholders.push({ token, tag: match.toLowerCase() });
    return token;
  });

  text = escapeHtml(text);
  for (const item of placeholders) {
    text = text.replace(item.token, item.tag);
  }

  return text.replace(/\n{3,}/g, "\n\n").trim();
}

async function sendLongTelegramHtml(
  chatId: string,
  htmlText: string,
  inlineKeyboard?: Array<Array<{ text: string; callback_data: string }>>,
) {
  const maxLen = 3850;
  const normalized = htmlText.trim();
  if (normalized.length <= maxLen) {
    await sendTelegramMessage({
      chatId,
      parseMode: "HTML",
      text: normalized,
      ...(inlineKeyboard ? { inlineKeyboard } : {}),
    });
    return;
  }

  const chunks: string[] = [];
  let remaining = normalized;
  while (remaining.length > maxLen) {
    let splitAt = remaining.lastIndexOf("\n\n", maxLen);
    if (splitAt < maxLen * 0.4) splitAt = remaining.lastIndexOf("\n", maxLen);
    if (splitAt < maxLen * 0.4) splitAt = remaining.lastIndexOf(" ", maxLen);
    if (splitAt < 1) splitAt = maxLen;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);

  for (let i = 0; i < chunks.length; i += 1) {
    const isLast = i === chunks.length - 1;
    await sendTelegramMessage({
      chatId,
      parseMode: "HTML",
      text: chunks[i]!,
      ...(isLast && inlineKeyboard ? { inlineKeyboard } : {}),
    });
  }
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 70);
}

async function isAuthorizedChat(chatId: string | number | undefined): Promise<boolean> {
  if (chatId === undefined || chatId === null) return false;
  const configured = await getSecret("telegram_chat_id");
  if (!configured || !configured.trim()) return false;
  const allowedIds = configured
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return allowedIds.includes(String(chatId).trim());
}

export async function tryCompletePairing(chatId: string, rawText: string): Promise<boolean> {
  const match = rawText.trim().match(/^(?:\/link\s+)?(LN-\d{6})$/i);
  if (!match?.[1]) return false;

  const submittedCode = match[1].toUpperCase();
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", PAIRING_SETTING_KEY)
    .maybeSingle();

  const record = data?.value as TelegramPairingRecord | undefined;
  if (!record || record.code !== submittedCode) {
    await sendTelegramMessage({
      chatId,
      text: "❌ Code de liaison invalide ou déjà utilisé. Générez un nouveau code dans /admin/telegram.",
    });
    return true;
  }

  if (Date.now() > new Date(record.expiresAt).getTime()) {
    await supabaseAdmin.from("app_settings").delete().eq("key", PAIRING_SETTING_KEY);
    await sendTelegramMessage({
      chatId,
      text: "⌛ Ce code a expiré. Générez un nouveau code dans /admin/telegram.",
    });
    return true;
  }

  await saveSecret({
    name: "telegram_chat_id",
    label: "Identifiant de conversation Telegram",
    value: chatId,
  });
  await supabaseAdmin.from("app_settings").delete().eq("key", PAIRING_SETTING_KEY);
  await setTelegramCommands().catch(() => {});

  await sendTelegramMessage({
    chatId,
    parseMode: "HTML",
    text: [
      "✅ <b>Appairage réussi !</b>",
      "",
      "Votre bot est maintenant lié à l'administration <b>Landry Net</b>.",
      "Utilisez le menu <code>/</code> ou tapez <code>/aide</code> pour commencer.",
    ].join("\n"),
    inlineKeyboard: [
      [
        { text: "📊 Stats", callback_data: "cmd:stats" },
        { text: "📬 Messages", callback_data: "cmd:messages" },
        { text: "🛠️ Services", callback_data: "cmd:services" },
      ],
    ],
  });
  return true;
}

async function callGemini(
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>,
  systemInstruction: string,
  temperature = 0.6,
  responseMimeType?: "application/json" | "text/plain",
): Promise<string> {
  return generateGeminiContent({
    contents,
    systemInstruction,
    temperature,
    maxOutputTokens: 2600,
    ...(responseMimeType ? { responseMimeType } : {}),
  });
}

function stripMarkdownForTelegram(text: string, replaceAtUser = false): string {
  let cleaned = text
    .replace(/^\s*(?:\*{3,}|-{3,}|_{3,})\s*$/gm, "")
    .replace(/\*\*(.*?)\*\*/gs, "$1")
    .replace(/__(.*?)__/gs, "$1")
    .replace(/`{1,3}([^`]+)`{1,3}/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (replaceAtUser) {
    cleaned = cleaned.replace(/@user\b/gi, "Landry");
  }
  return cleaned;
}

async function sendMenu(chatId: string) {
  await sendTelegramMessage({
    chatId,
    parseMode: "HTML",
    text: [
      "<b>🤖 Assistant Éditorial Landry Net</b>",
      "",
      "<b>Consultation rapide :</b>",
      "• <code>/stats</code> — État global du site",
      "• <code>/messages</code> — 5 derniers messages &amp; devis",
      "• <code>/services</code> — Offres publiées",
      "",
      "<b>Rédaction &amp; Publication IA :</b>",
      "• <code>/article &lt;sujet&gt;</code> — Rédiger un article de blog complet",
      "• <code>/projet &lt;sujet&gt;</code> — Rédiger une étude de cas / réalisation",
      "• <code>/newsletter &lt;sujet&gt;</code> — Rédiger &amp; envoyer une newsletter",
      "",
      "Ou écrivez-moi directement votre besoin en langage naturel.",
    ].join("\n"),
    inlineKeyboard: [
      [
        { text: "📊 Stats", callback_data: "cmd:stats" },
        { text: "📬 Messages", callback_data: "cmd:messages" },
        { text: "🛠️ Services", callback_data: "cmd:services" },
      ],
    ],
  });
}

async function handleStats(chatId: string) {
  const [{ count: pubProjects }, { count: pubPosts }, { count: unreadCount }, subscribers] = await Promise.all([
    supabaseAdmin.from("projects").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabaseAdmin.from("blog_posts").select("id", { count: "exact", head: true }).eq("status", "published"),
    (supabaseAdmin.from("contact_messages" as never) as ReturnType<typeof supabaseAdmin.from>)
      .select("id", { count: "exact", head: true })
      .eq("status", "unread"),
    listSubscribers().catch(() => []),
  ]);

  const activeSubs = subscribers.filter((s) => s.status === "active").length;

  await sendTelegramMessage({
    chatId,
    parseMode: "HTML",
    text: [
      "<b>📊 État du site Landry Net</b>",
      "",
      `• Réalisations publiées : <b>${pubProjects ?? 0}</b>`,
      `• Articles de blog publiés : <b>${pubPosts ?? 0}</b>`,
      `• Messages / Devis non lus : <b>${unreadCount ?? 0}</b>`,
      `• Abonnés newsletter actifs : <b>${activeSubs}</b>`,
    ].join("\n"),
  });
}

async function handleMessages(chatId: string) {
  const { data, error } = await (supabaseAdmin.from("contact_messages" as never) as ReturnType<typeof supabaseAdmin.from>)
    .select("id, name, email, message, status, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  if (error) {
    await sendTelegramMessage({ chatId, text: `❌ Erreur lecture messages : ${escapeHtml(error.message)}` });
    return;
  }

  const rows = (data ?? []) as Array<{ id: string; name: string; email: string; message: string; status: string }>;
  if (rows.length === 0) {
    await sendTelegramMessage({ chatId, text: "📭 Aucun message reçu pour le moment." });
    return;
  }

  const lines = rows.map((m, i) => {
    const badge = m.status === "unread" ? "🆕" : m.status === "replied" ? "✅" : "👁️";
    const preview = m.message.replace(/\s+/g, " ").slice(0, 110);
    return `${i + 1}. ${badge} <b>${escapeHtml(m.name)}</b> (${escapeHtml(m.email)})\n   <i>${escapeHtml(preview)}…</i>`;
  });

  const replyButtons = rows.slice(0, 3).map((m) => [
    {
      text: `✉️ Répondre à ${m.name.split(" ")[0] || m.name}`,
      callback_data: `reply_msg:${m.id}`,
    },
  ]);

  await sendTelegramMessage({
    chatId,
    text: `<b>📬 5 derniers messages / devis</b>\n\n${lines.join("\n\n")}`,
    parseMode: "HTML",
    inlineKeyboard: replyButtons,
  });
}

async function handleServices(chatId: string) {
  const { data } = await supabaseAdmin.from("app_settings").select("value").eq("key", "site_services").maybeSingle();
  const services = Array.isArray(data?.value) && data.value.length > 0 ? (data.value as ServiceItem[]) : DEFAULT_SERVICES;

  const lines = services
    .filter((s) => s.published !== false)
    .map((s, i) => `${i + 1}. <b>${escapeHtml(s.title)}</b> (${escapeHtml(s.tag)})\n   ${escapeHtml(s.description.slice(0, 120))}…`);

  await sendTelegramMessage({
    chatId,
    parseMode: "HTML",
    text: `<b>🛠️ Services actifs sur le site</b>\n\n${lines.join("\n\n")}`,
  });
}

async function savePendingAction(chatId: string, action: PendingAction) {
  await supabaseAdmin
    .from("app_settings")
    .upsert({ key: `tg_pending_action_${chatId}`, value: action as never }, { onConflict: "key" });
}

async function sendDraftPreview(chatId: string, action: PendingAction, headerNote?: string) {
  const prefix = headerNote ? `✏️ <i>${escapeHtml(headerNote)}</i>\n\n` : "";

  if (action.kind === "blog") {
    const fullBody = htmlToTelegramPreview(action.htmlContent);
    await sendLongTelegramHtml(
      chatId,
      [
        `${prefix}<b>📝 Article de blog prêt</b>`,
        `<b>Titre :</b> ${escapeHtml(action.title)}`,
        `<b>Catégorie :</b> ${escapeHtml(action.category)} · ${action.reading_time} min`,
        `<b>Résumé SEO :</b> ${escapeHtml(action.seo_description)}`,
        ...(action.cover_url ? [`<b>Couverture :</b> ✅ Image Cloudinary attachée`] : []),
        "",
        fullBody,
        "",
        "<i>💬 Vous pouvez me demander par message de modifier, corriger, raccourcir ou supprimer une partie avant de publier.</i>",
      ].join("\n"),
      [
        [
          { text: "📝 Brouillon", callback_data: `exec:blog_draft:${action.id}` },
          { text: "🚀 Publier", callback_data: `exec:blog_pub:${action.id}` },
          { text: "❌ Annuler", callback_data: `exec:cancel:${action.id}` },
        ],
      ],
    );
    return;
  }

  if (action.kind === "project") {
    const fullBody = htmlToTelegramPreview(action.htmlContent);
    await sendLongTelegramHtml(
      chatId,
      [
        `${prefix}<b>💼 Étude de cas / Réalisation prête</b>`,
        `<b>Titre :</b> ${escapeHtml(action.title)}`,
        `<b>Domaine :</b> ${escapeHtml(action.tag)}`,
        `<b>Stack :</b> ${escapeHtml(action.technologies.join(", ") || "—")}`,
        `<b>Résumé :</b> ${escapeHtml(action.summary)}`,
        ...(action.image_url ? [`<b>Couverture :</b> ✅ Image Cloudinary attachée`] : []),
        ...(action.gallery && action.gallery.length > 0 ? [`<b>Galerie :</b> ${action.gallery.length} photo(s)`] : []),
        "",
        fullBody,
        "",
        "<i>💬 Vous pouvez me demander par message de modifier, corriger, raccourcir ou supprimer une partie avant de publier.</i>",
      ].join("\n"),
      [
        [
          { text: "📝 Brouillon", callback_data: `exec:proj_draft:${action.id}` },
          { text: "🚀 Publier", callback_data: `exec:proj_pub:${action.id}` },
          { text: "❌ Annuler", callback_data: `exec:cancel:${action.id}` },
        ],
      ],
    );
    return;
  }

  if (action.kind === "email_reply") {
    await sendLongTelegramHtml(
      chatId,
      [
        `${prefix}<b>✉️ Proposition de réponse à ${escapeHtml(action.recipientName)}</b>`,
        `<b>Destinataire :</b> ${escapeHtml(action.recipientEmail)}`,
        `<b>Objet :</b> ${escapeHtml(action.subject)}`,
        "",
        escapeHtml(action.replyText),
        "",
        "<i>💬 Vous pouvez me demander par message (ou vocal) de modifier, raccourcir ou ajuster cette réponse avant l'envoi.</i>",
      ].join("\n"),
      [
        [
          { text: "📨 Envoyer l'email", callback_data: `exec:email_send:${action.id}` },
          { text: "❌ Annuler", callback_data: `exec:cancel:${action.id}` },
        ],
      ],
    );
    return;
  }

  const subscribers = (await listSubscribers().catch(() => [])).filter((s) => s.status === "active");
  const fullBody = htmlToTelegramPreview(action.html);
  await sendLongTelegramHtml(
    chatId,
    [
      `${prefix}<b>📧 Newsletter prête (avec signature Landry Net)</b>`,
      `<b>Sujet :</b> ${escapeHtml(action.subject)}`,
      `<b>Destinataires actifs :</b> ${subscribers.length} abonné(s)`,
      "",
      fullBody,
      "",
      "<i>💬 Vous pouvez me demander par message ou vocal de modifier, corriger, ou programmer l'envoi (ex : « programme-la pour demain à 9h »).</i>",
    ].join("\n"),
    [
      [
        { text: "🧪 Tester sur mon email", callback_data: `exec:nl_test:${action.id}` },
        { text: `🚀 Envoyer (${subscribers.length})`, callback_data: `exec:nl_send:${action.id}` },
      ],
      [{ text: "❌ Annuler", callback_data: `exec:cancel:${action.id}` }],
    ],
  );
}

async function getQueuedMedia(chatId: string): Promise<QueuedMediaItem[]> {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", `${MEDIA_QUEUE_PREFIX}${chatId}`)
    .maybeSingle();
  return Array.isArray(data?.value) ? (data.value as QueuedMediaItem[]) : [];
}

async function clearQueuedMedia(chatId: string) {
  await supabaseAdmin.from("app_settings").delete().eq("key", `${MEDIA_QUEUE_PREFIX}${chatId}`);
}

async function handleIncomingPhoto(chatId: string, fileId: string, caption: string) {
  await sendTelegramTyping(chatId);

  const pendingKey = `tg_pending_action_${chatId}`;
  const { data: pendingSetting } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", pendingKey)
    .maybeSingle();
  const pending = pendingSetting?.value as PendingAction | undefined;

  const file = await downloadTelegramFile(fileId);
  const folder = pending?.kind === "blog" ? "blog" : "projets";

  // Analyse rapide (alt SEO + rôle) + Upload Cloudinary en parallèle
  const [visionRaw, uploaded] = await Promise.all([
    generateGeminiContent({
      systemInstruction:
        "Tu analyses une photo envoyée pour un article ou un projet Landry Net. Réponds uniquement en JSON valide.",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Légende fournie par Landry : "${caption || "Aucune légende"}"
Détermine :
1. Un texte alternatif SEO concis en français (max 110 caractères) décrivant l'image.
2. Le rôle souhaité selon la légende : "cover" (couverture/principale/vignette), "gallery" (galerie), "section" (dans une section précise du texte), ou "auto" (non précisé).
Retourne STRICTEMENT : { "alt": "...", "roleHint": "cover" | "section" | "gallery" | "auto" }`,
            },
            { inlineData: { mimeType: file.mimeType, data: file.base64 } },
          ],
        },
      ],
      temperature: 0.2,
      maxOutputTokens: 300,
      responseMimeType: "application/json",
    }).catch(() => '{"alt":"Illustration Landry Net","roleHint":"auto"}'),
    uploadBufferToCloudinary({
      base64: file.base64,
      mimeType: file.mimeType,
      folder,
    }),
  ]);

  const vision = parseGeminiJson<{ alt?: string; roleHint?: "cover" | "section" | "gallery" | "auto" }>(visionRaw);
  const alt = vision.alt?.trim() || caption || "Illustration Landry Net";
  const roleHint = vision.roleHint || "auto";

  if (pending && (pending.kind === "blog" || pending.kind === "project")) {
    const figureHtml = `<figure style="margin:24px 0;"><img src="${uploaded.url}" alt="${escapeHtml(alt)}" style="width:100%;border-radius:16px;" />${caption ? `<figcaption style="margin-top:8px;font-size:13px;color:#64748b;text-align:center;">${escapeHtml(caption)}</figcaption>` : ""}</figure>`;
    const hasCover = pending.kind === "blog" ? Boolean(pending.cover_url) : Boolean(pending.image_url);

    if (roleHint === "cover" || (!hasCover && roleHint === "auto")) {
      const updated: PendingAction =
        pending.kind === "blog"
          ? { ...pending, cover_url: uploaded.url }
          : { ...pending, image_url: uploaded.url };
      await savePendingAction(chatId, updated);
      await sendDraftPreview(chatId, updated, "Photo définie comme couverture du brouillon.");
      return;
    }

    if (pending.kind === "project" && roleHint === "gallery") {
      const updated: PendingAction = {
        ...pending,
        gallery: [...(pending.gallery ?? []), uploaded.url],
      };
      await savePendingAction(chatId, updated);
      await sendDraftPreview(chatId, updated, "Photo ajoutée à la galerie du projet.");
      return;
    }

    // Insertion dans une section du contenu HTML via Gemini
    const updatedHtmlRaw = await callGemini(
      [
        {
          role: "user",
          parts: [
            {
              text: `Voici le contenu HTML actuel :
${pending.htmlContent}

Landry souhaite insérer ce bloc image :
${figureHtml}

Indication de Landry : "${caption || "Insère cette image à l'endroit le plus pertinent dans l'article/projet."}"

Retourne STRICTEMENT un JSON valide : { "htmlContent": "...le HTML complet avec l'image insérée au bon endroit..." }`,
            },
          ],
        },
      ],
      "Tu insères proprement un bloc <figure> dans un contenu HTML sans modifier le reste du texte. Réponds uniquement en JSON valide.",
      0.2,
      "application/json",
    );
    const updatedParsed = parseGeminiJson<{ htmlContent?: string }>(updatedHtmlRaw);
    const nextHtml = updatedParsed.htmlContent?.trim() || `${pending.htmlContent}\n${figureHtml}`;
    const updated: PendingAction = { ...pending, htmlContent: nextHtml };
    await savePendingAction(chatId, updated);
    await sendDraftPreview(chatId, updated, "Photo insérée dans le contenu.");
    return;
  }

  // Pas de brouillon actif : ajouter à la file d'attente média
  const queue = await getQueuedMedia(chatId);
  const item: QueuedMediaItem = {
    id: String(Date.now()),
    url: uploaded.url,
    alt,
    caption,
    roleHint,
    created_at: new Date().toISOString(),
  };
  const nextQueue = [...queue, item].slice(-8);
  await supabaseAdmin
    .from("app_settings")
    .upsert({ key: `${MEDIA_QUEUE_PREFIX}${chatId}`, value: nextQueue as never }, { onConflict: "key" });

  await sendTelegramMessage({
    chatId,
    parseMode: "HTML",
    text: [
      "🖼️ <b>Photo hébergée sur Cloudinary</b>",
      `<b>Description SEO :</b> ${escapeHtml(alt)}`,
      `<b>File d'attente :</b> ${nextQueue.length} photo(s) prête(s)`,
      "",
      "Lancez maintenant <code>/article &lt;sujet&gt;</code> ou <code>/projet &lt;sujet&gt;</code> pour les intégrer automatiquement.",
    ].join("\n"),
  });
}

async function handleDraftArticle(chatId: string, topic: string) {
  await sendTelegramTyping(chatId);
  const queuedMedia = await getQueuedMedia(chatId);
  const mediaPrompt =
    queuedMedia.length > 0
      ? `\n\nPhotos déjà envoyées par Landry (hébergées sur Cloudinary) à intégrer intelligemment :\n${queuedMedia
          .map((m, i) => `${i + 1}. url="${m.url}" | alt="${m.alt}" | role="${m.roleHint}" | légende="${m.caption}"`)
          .join("\n")}\n- Utilise une photo "cover" (ou la 1ère photo) pour "cover_url".\n- Insère les autres photos dans "htmlContent" avec <figure style="margin:24px 0;"><img src="..." alt="..." style="width:100%;border-radius:16px;" /><figcaption>...</figcaption></figure> aux sections pertinentes.`
      : "";

  const raw = await callGemini(
    [
      {
        role: "user",
        parts: [
          {
            text: `Rédige un article de blog technique complet, structuré, pédagogique et de haute qualité éditoriale pour Landry Net (systèmes, réseaux, cybersécurité, développement web) sur le sujet : "${topic}".${mediaPrompt}
Retourne STRICTEMENT un JSON valide (sans markdown) avec :
{
  "title": "Titre percutant et professionnel",
  "category": "Réseaux | Cybersécurité | Systèmes | Développement Web",
  "reading_time": 4,
  "seo_description": "Résumé SEO accrocheur (130-155 caractères)",
  "cover_url": "${queuedMedia[0]?.url ?? ""}",
  "htmlContent": "<p>Introduction engageante...</p><h2>1. Contexte et enjeux</h2><p>...</p><ul><li>...</li></ul><h2>2. Bonnes pratiques</h2><p>...</p><h2>Conclusion</h2><p>...</p>"
}`,
          },
        ],
      },
    ],
    "Tu es Landry Kayoyo (fondateur de Landry Net, expert systèmes, réseaux, cybersécurité et développement web). Écris à la première personne (« je ») avec un ton naturel, humain et concret, sans clichés d'IA. Réponds uniquement en JSON valide.",
    0.6,
    "application/json",
  );

  const parsed = parseGeminiJson<Partial<Extract<PendingAction, { kind: "blog" }>>>(raw);
  const id = String(Date.now());
  const coverUrl = parsed.cover_url?.trim() || queuedMedia.find((m) => m.roleHint === "cover")?.url || queuedMedia[0]?.url;
  const action: Extract<PendingAction, { kind: "blog" }> = {
    kind: "blog",
    id,
    title: parsed.title?.trim() || topic,
    slug: `${slugify(parsed.title || topic)}-${id.slice(-4)}`,
    category: parsed.category?.trim() || "Tech",
    reading_time: Number(parsed.reading_time) || 4,
    seo_description: parsed.seo_description?.trim() || "",
    htmlContent: parsed.htmlContent?.trim() || `<p>${escapeHtml(topic)}</p>`,
    ...(coverUrl ? { cover_url: coverUrl } : {}),
  };

  if (queuedMedia.length > 0) await clearQueuedMedia(chatId);
  await savePendingAction(chatId, action);
  await sendDraftPreview(chatId, action);
}

async function handleDraftProject(chatId: string, topic: string) {
  await sendTelegramTyping(chatId);
  const queuedMedia = await getQueuedMedia(chatId);
  const mediaPrompt =
    queuedMedia.length > 0
      ? `\n\nPhotos déjà envoyées par Landry (hébergées sur Cloudinary) à intégrer intelligemment :\n${queuedMedia
          .map((m, i) => `${i + 1}. url="${m.url}" | alt="${m.alt}" | role="${m.roleHint}" | légende="${m.caption}"`)
          .join("\n")}\n- Utilise une photo "cover" (ou la 1ère) pour "image_url".\n- Insère les photos de section dans "htmlContent" avec <figure style="margin:24px 0;"><img src="..." alt="..." style="width:100%;border-radius:16px;" /><figcaption>...</figcaption></figure>.\n- Mets les photos supplémentaires (ou "gallery") dans "gallery": ["url1", ...].`
      : "";

  const raw = await callGemini(
    [
      {
        role: "user",
        parts: [
          {
            text: `Rédige une étude de cas / réalisation technique complète et crédible pour Landry Net sur le sujet : "${topic}".${mediaPrompt}
Retourne STRICTEMENT un JSON valide (sans markdown) avec :
{
  "title": "Titre de la réalisation",
  "tag": "Réseaux | Cybersécurité | Systèmes | Web",
  "intro": "Phrase d'accroche claire (1-2 phrases)",
  "summary": "Résumé synthétique pour la carte projet",
  "technologies": ["Tech1", "Tech2", "Tech3"],
  "image_url": "${queuedMedia[0]?.url ?? ""}",
  "gallery": [],
  "htmlContent": "<h2>Contexte &amp; Problématique</h2><p>...</p><h2>Architecture &amp; Solution mise en œuvre</h2><p>...</p><ul><li>...</li></ul><h2>Résultats &amp; Bénéfices</h2><p>...</p>"
}`,
          },
        ],
      },
    ],
    "Tu es Landry Kayoyo (fondateur de Landry Net). Rédige cette étude de cas à la première personne (« je », « nous ») avec des mots simples, concrets et naturels, sans tournures robotiques d'IA. Réponds uniquement en JSON valide.",
    0.6,
    "application/json",
  );

  const parsed = parseGeminiJson<Partial<Extract<PendingAction, { kind: "project" }>>>(raw);
  const id = String(Date.now());
  const imageUrl = parsed.image_url?.trim() || queuedMedia.find((m) => m.roleHint === "cover")?.url || queuedMedia[0]?.url;
  const galleryUrls = Array.isArray(parsed.gallery)
    ? parsed.gallery.filter((u): u is string => typeof u === "string" && Boolean(u.trim()))
    : queuedMedia.filter((m) => m.url !== imageUrl).map((m) => m.url);

  const action: Extract<PendingAction, { kind: "project" }> = {
    kind: "project",
    id,
    title: parsed.title?.trim() || topic,
    slug: `${slugify(parsed.title || topic)}-${id.slice(-4)}`,
    tag: parsed.tag?.trim() || "Systèmes",
    intro: parsed.intro?.trim() || "",
    summary: parsed.summary?.trim() || "",
    technologies: Array.isArray(parsed.technologies) ? parsed.technologies : [],
    htmlContent: parsed.htmlContent?.trim() || `<p>${escapeHtml(topic)}</p>`,
    ...(imageUrl ? { image_url: imageUrl } : {}),
    ...(galleryUrls.length > 0 ? { gallery: galleryUrls } : {}),
  };

  if (queuedMedia.length > 0) await clearQueuedMedia(chatId);
  await savePendingAction(chatId, action);
  await sendDraftPreview(chatId, action);
}

async function handleDraftNewsletter(chatId: string, topic: string) {
  await sendTelegramTyping(chatId);
  const generated = await generateNewsletterWithAi(topic);
  const id = String(Date.now());
  const action: Extract<PendingAction, { kind: "newsletter" }> = {
    kind: "newsletter",
    id,
    subject: generated.subject,
    html: generated.html,
  };

  await savePendingAction(chatId, action);
  await sendDraftPreview(chatId, action);
}

async function sendClientReplyEmail(params: {
  recipientName: string;
  recipientEmail: string;
  subject: string;
  replyText: string;
}) {
  const host = process.env["SMTP_HOST"] || "smtp.gmail.com";
  const port = Number(process.env["SMTP_PORT"] || 465);
  const secure = process.env["SMTP_SECURE"] !== "false";
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASSWORD"];
  const from = process.env["SMTP_FROM"] || user;
  if (!user || !pass || !from) {
    throw new Error("Configuration SMTP manquante sur le serveur.");
  }

  const transporter = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });
  const htmlBody = params.replyText
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px 0;line-height:1.7;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");

  await transporter.sendMail({
    from: `"Landry Net" <${from}>`,
    to: params.recipientName ? `"${params.recipientName}" <${params.recipientEmail}>` : params.recipientEmail,
    subject: params.subject,
    text: `${params.replyText}\n\n—\nLandry Kayoyo · Landry Net\n${profile.email} · ${profile.phone}`,
    html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:640px;margin:0 auto;padding:24px;color:#1e293b;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;">${htmlBody}<div style="margin-top:20px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:13px;color:#475569;"><strong>Landry Kayoyo</strong> — Landry Net<br/>${escapeHtml(profile.email)} · ${escapeHtml(profile.phone)}</div></div>`,
  });
}

async function handlePrepareEmailReply(chatId: string, messageId: string) {
  await sendTelegramTyping(chatId);
  const { data, error } = await (supabaseAdmin.from("contact_messages" as never) as ReturnType<typeof supabaseAdmin.from>)
    .select("id, name, email, message")
    .eq("id", messageId)
    .maybeSingle();

  const row = data as { id: string; name: string; email: string; message: string } | null;
  if (error || !row) {
    console.error("[handlePrepareEmailReply] message lookup failed:", messageId, error);
    await sendTelegramMessage({ chatId, text: "❌ Message introuvable dans la base." });
    return;
  }

  const subjectMatch = row.message.match(/^\[Objet\s*:\s*(.+)\]$/im);
  const extractedSubject = subjectMatch?.[1]?.trim() || "Votre demande — Landry Net";

  const raw = await callGemini(
    [
      {
        role: "user",
        parts: [
          {
            text: `Un client vient de m'envoyer ce message via mon site Landry Net :
Nom : ${row.name}
Email : ${row.email}
Objet : ${extractedSubject}
Contenu :
${row.message}

Rédige une réponse email chaleureuse, humaine, directe et professionnelle à la première personne (« je », « bonjour ... »), comme si c'était moi (Landry Kayoyo) qui répondais directement. Propose un échange ou un créneau si pertinent. N'utilise PAS de Markdown (** ou ###) et n'utilise PAS @user.
Retourne STRICTEMENT un JSON valide :
{
  "subject": "Re: ...",
  "replyText": "Bonjour ...\\n\\n..."
}`,
          },
        ],
      },
    ],
    "Tu es Landry Kayoyo (Landry Net). Tu rédiges des réponses email naturelles, humaines et concrètes à tes clients. Réponds uniquement en JSON valide.",
    0.55,
    "application/json",
  );

  const parsed = parseGeminiJson<{ subject?: string; replyText?: string }>(raw);
  const id = String(Date.now());
  const action: Extract<PendingAction, { kind: "email_reply" }> = {
    kind: "email_reply",
    id,
    messageId: row.id,
    recipientName: row.name,
    recipientEmail: row.email,
    subject: parsed.subject?.trim() || `Re: ${extractedSubject}`,
    replyText: stripMarkdownForTelegram(
      parsed.replyText?.trim() ||
        `Bonjour ${row.name},\n\nMerci pour votre message. Je reviens vers vous très vite pour en discuter.\n\nBien cordialement,\nLandry Kayoyo`,
      true,
    ),
  };

  await savePendingAction(chatId, action);
  await sendDraftPreview(chatId, action);
}

async function executeConfirmedChange(
  action: Extract<PendingAction, { kind: "confirm_change" }>,
): Promise<string> {
  if (action.targetKind === "scheduled_newsletter") {
    const updated = await updateScheduledNewsletter({
      id: action.targetId,
      subject: action.newSubject,
      scheduledAt: action.newScheduledAt,
      recurrence: action.newRecurrence,
    });
    return `✅ Programmation mise à jour : <b>${escapeHtml(updated.subject)}</b>\n<b>Nouvelle date :</b> ${escapeHtml(formatLubumbashiDate(updated.scheduled_at))}`;
  }

  const table = action.targetKind === "blog_post" ? "blog_posts" : "projects";
  const label = action.targetKind === "blog_post" ? "Article" : "Réalisation";

  const patch: Record<string, unknown> = {};
  if (action.operation === "publish") {
    patch["status"] = "published";
    if (action.targetKind === "blog_post") {
      patch["published_at"] = new Date().toISOString();
    }
  } else if (action.operation === "unpublish") {
    patch["status"] = "draft";
  }
  if (action.newTitle?.trim()) {
    patch["title"] = action.newTitle.trim();
  }

  if (Object.keys(patch).length === 0) {
    throw new Error("Aucune modification précisée.");
  }

  const { error } = await supabaseAdmin.from(table).update(patch as never).eq("id", action.targetId);
  if (error) throw new Error(error.message);
  return `✅ ${label} <b>${escapeHtml(action.newTitle?.trim() || action.targetLabel)}</b> mis à jour.`;
}

async function handleCallback(update: NonNullable<TelegramUpdate["callback_query"]>) {
  const chatId = update.message?.chat?.id ? String(update.message.chat.id) : undefined;
  if (!(await isAuthorizedChat(chatId)) || !chatId) {
    await answerTelegramCallback(update.id, "Accès non autorisé.");
    return;
  }

  const data = update.data ?? "";
  if (data === "cmd:stats") {
    await answerTelegramCallback(update.id);
    await handleStats(chatId);
    return;
  }
  if (data === "cmd:messages") {
    await answerTelegramCallback(update.id);
    await handleMessages(chatId);
    return;
  }
  if (data === "cmd:services") {
    await answerTelegramCallback(update.id);
    await handleServices(chatId);
    return;
  }

  if (data.startsWith("reply_msg:")) {
    const messageId = data.slice("reply_msg:".length).trim();
    await answerTelegramCallback(update.id, "Préparation de la réponse...");
    if (messageId) {
      await handlePrepareEmailReply(chatId, messageId);
    }
    return;
  }

  if (data.startsWith("exec:")) {
    const [, op, actionId] = data.split(":");
    const pendingKey = `tg_pending_action_${chatId}`;

    if (op === "cancel") {
      await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
      await answerTelegramCallback(update.id, "Annulé.");
      await sendTelegramMessage({ chatId, text: "🗑️ Action annulée." });
      return;
    }

    const { data: setting } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", pendingKey)
      .maybeSingle();

    const pending = setting?.value as PendingAction | undefined;
    if (!pending || pending.id !== actionId) {
      await answerTelegramCallback(update.id, "Action expirée ou introuvable.");
      return;
    }

    if ((op === "blog_draft" || op === "blog_pub") && pending.kind === "blog") {
      const status = op === "blog_pub" ? "published" : "draft";
      const { error } = await supabaseAdmin.from("blog_posts").insert({
        title: pending.title,
        slug: pending.slug,
        category: pending.category,
        reading_time: pending.reading_time,
        seo_description: pending.seo_description,
        summary: pending.seo_description,
        cover_url: pending.cover_url ?? null,
        content: { version: 2, html: pending.htmlContent, seo_title: pending.title, seo_description: pending.seo_description },
        status,
        ...(status === "published" ? { published_at: new Date().toISOString() } : {}),
      } as never);

      if (error) {
        await answerTelegramCallback(update.id, "Erreur base de données.");
        await sendTelegramMessage({ chatId, text: `❌ Erreur : ${escapeHtml(error.message)}` });
        return;
      }
      await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
      await answerTelegramCallback(update.id, "Enregistré !");
      await sendTelegramMessage({
        chatId,
        parseMode: "HTML",
        text: `✅ Article <b>${escapeHtml(pending.title)}</b> ${status === "published" ? "publié en ligne" : "enregistré en brouillon"}.`,
      });
      return;
    }

    if ((op === "proj_draft" || op === "proj_pub") && pending.kind === "project") {
      const status = op === "proj_pub" ? "published" : "draft";
      const { error } = await supabaseAdmin.from("projects").insert({
        title: pending.title,
        slug: pending.slug,
        tag: pending.tag,
        intro: pending.intro,
        summary: pending.summary,
        image_url: pending.image_url ?? null,
        technologies: pending.technologies,
        content: { version: 2, html: pending.htmlContent, gallery: pending.gallery ?? [] },
        status,
      } as never);

      if (error) {
        await answerTelegramCallback(update.id, "Erreur base de données.");
        await sendTelegramMessage({ chatId, text: `❌ Erreur : ${escapeHtml(error.message)}` });
        return;
      }
      await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
      await answerTelegramCallback(update.id, "Enregistré !");
      await sendTelegramMessage({
        chatId,
        parseMode: "HTML",
        text: `✅ Réalisation <b>${escapeHtml(pending.title)}</b> ${status === "published" ? "publiée en ligne" : "enregistrée en brouillon"}.`,
      });
      return;
    }

    if ((op === "nl_test" || op === "nl_send") && pending.kind === "newsletter") {
      try {
        const result = await sendNewsletterCampaign({
          subject: pending.subject,
          html: pending.html,
          ...(op === "nl_test" ? { testEmail: profile.email } : {}),
        });
        if (op === "nl_send") {
          await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
        }
        await answerTelegramCallback(update.id, "Envoyé !");
        await sendTelegramMessage({
          chatId,
          parseMode: "HTML",
          text:
            op === "nl_test"
              ? `🧪 Email de test envoyé à <b>${escapeHtml(profile.email)}</b>.`
              : `🚀 Newsletter <b>${escapeHtml(pending.subject)}</b> envoyée à <b>${result.sentCount}</b> abonné(s).`,
        });
      } catch (err) {
        await answerTelegramCallback(update.id, "Erreur d'envoi.");
        await sendTelegramMessage({
          chatId,
          text: `❌ ${err instanceof Error ? err.message : "Erreur d'envoi."}`,
        });
      }
      return;
    }

    if (op === "email_send" && pending.kind === "email_reply") {
      try {
        await sendClientReplyEmail({
          recipientName: pending.recipientName,
          recipientEmail: pending.recipientEmail,
          subject: pending.subject,
          replyText: pending.replyText,
        });
        await (supabaseAdmin.from("contact_messages" as never) as ReturnType<typeof supabaseAdmin.from>)
          .update({ status: "replied" } as never)
          .eq("id", pending.messageId);
        await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
        await answerTelegramCallback(update.id, "Email envoyé !");
        await sendTelegramMessage({
          chatId,
          parseMode: "HTML",
          text: `📨 Réponse envoyée à <b>${escapeHtml(pending.recipientName)}</b> (${escapeHtml(pending.recipientEmail)}).`,
        });
      } catch (err) {
        await answerTelegramCallback(update.id, "Erreur d'envoi.");
        await sendTelegramMessage({
          chatId,
          text: `❌ ${err instanceof Error ? err.message : "Erreur d'envoi email."}`,
        });
      }
      return;
    }

    if (op === "apply_change" && pending.kind === "confirm_change") {
      try {
        const resultText = await executeConfirmedChange(pending);
        await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
        await answerTelegramCallback(update.id, "Confirmé !");
        await sendTelegramMessage({
          chatId,
          parseMode: "HTML",
          text: resultText,
        });
      } catch (err) {
        await answerTelegramCallback(update.id, "Erreur.");
        await sendTelegramMessage({
          chatId,
          text: `❌ ${err instanceof Error ? err.message : "Erreur lors de la modification."}`,
        });
      }
      return;
    }
  }

  await answerTelegramCallback(update.id);
}

export async function handleTelegramUpdate(update: TelegramUpdate): Promise<void> {
  if (update.callback_query) {
    await handleCallback(update.callback_query);
    return;
  }

  const message = update.message;
  const chatId = message?.chat?.id ? String(message.chat.id) : undefined;
  let text = message?.text?.trim();
  const voiceFileId = message?.voice?.file_id || message?.audio?.file_id;
  const largestPhoto = Array.isArray(message?.photo) && message.photo.length > 0
    ? message.photo[message.photo.length - 1]
    : undefined;
  const photoFileId = largestPhoto?.file_id;
  if (!chatId || (!text && !voiceFileId && !photoFileId)) return;

  // Vérifier d'abord s'il s'agit d'un code d'appairage (/link LN-123456 ou LN-123456)
  if (text && (await tryCompletePairing(chatId, text))) {
    return;
  }

  if (!(await isAuthorizedChat(chatId))) {
    await sendTelegramMessage({
      chatId,
      text: "⛔ Accès refusé. Générez un code de liaison dans /admin/telegram et collez-le ici pour connecter ce chat.",
    });
    return;
  }

  try {
    if (photoFileId) {
      await handleIncomingPhoto(chatId, photoFileId, message?.caption?.trim() || "");
      return;
    }
    if (!text && voiceFileId) {
      await sendTelegramTyping(chatId);
      const audio = await downloadTelegramFile(voiceFileId);
      const transcribed = await generateGeminiContent({
        systemInstruction:
          "Tu transcris fidèlement des notes vocales en français ou anglais. Retourne uniquement la transcription exacte de ce qui est dit, sans commentaire ni guillemets.",
        contents: [
          {
            role: "user",
            parts: [
              { text: "Transcris cette note vocale exactement :" },
              { inlineData: { mimeType: audio.mimeType, data: audio.base64 } },
            ],
          },
        ],
        temperature: 0.1,
        maxOutputTokens: 1000,
      });
      text = stripMarkdownForTelegram(transcribed);
      if (!text) {
        await sendTelegramMessage({ chatId, text: "❌ Impossible de comprendre la note vocale." });
        return;
      }
      await sendTelegramMessage({
        chatId,
        parseMode: "HTML",
        text: `🎙️ <i>Note vocale comprise :</i> « ${escapeHtml(text)} »`,
      });
    }

    if (!text) return;
    if (text === "/start" || text === "/aide" || text === "/help") {
      await sendMenu(chatId);
      return;
    }
    if (text === "/stats") {
      await handleStats(chatId);
      return;
    }
    if (text === "/messages") {
      await handleMessages(chatId);
      return;
    }
    if (text === "/services") {
      await handleServices(chatId);
      return;
    }

    if (/(?:^|\s)\/(?:article|brouillon)\b/i.test(text)) {
      const topic = text.replace(/(?:^|\s)\/(?:article|brouillon)\b\s*/gi, " ").trim();
      if (!topic) {
        await sendTelegramMessage({ chatId, text: "Précisez un sujet, ex : /article Sécuriser un réseau d'entreprise" });
        return;
      }
      await handleDraftArticle(chatId, topic);
      return;
    }

    if (/(?:^|\s)\/projet\b/i.test(text)) {
      const topic = text.replace(/(?:^|\s)\/projet\b\s*/gi, " ").trim();
      if (!topic) {
        await sendTelegramMessage({ chatId, text: "Précisez un sujet, ex : /projet Déploiement VLAN et pare-feu PME" });
        return;
      }
      await handleDraftProject(chatId, topic);
      return;
    }

    if (/(?:^|\s)\/newsletter\b/i.test(text)) {
      const topic = text.replace(/(?:^|\s)\/newsletter\b\s*/gi, " ").trim();
      if (!topic) {
        await sendTelegramMessage({ chatId, text: "Précisez un sujet, ex : /newsletter Les 5 réflexes cybersécurité en 2026" });
        return;
      }
      await handleDraftNewsletter(chatId, topic);
      return;
    }

    // Détecter une demande naturelle de réponse à un client (ex : "répondre à Jean Kabuya")
    const replyIntentMatch = text.match(/^(?:répondre|repondre|réponds|reponds)\s+(?:à|a|au\s+message\s+de)\s+(.+)$/i);
    if (replyIntentMatch?.[1]) {
      const targetQuery = replyIntentMatch[1].trim();
      const { data: matchedRows } = await (
        supabaseAdmin.from("contact_messages" as never) as ReturnType<typeof supabaseAdmin.from>
      )
        .select("id, name, email")
        .or(`name.ilike.%${targetQuery}%,email.ilike.%${targetQuery}%`)
        .order("created_at", { ascending: false })
        .limit(1);

      const match = (matchedRows as Array<{ id: string; name: string }> | null)?.[0];
      if (!match) {
        await sendTelegramMessage({
          chatId,
          text: `Aucun message trouvé pour « ${targetQuery} ». Tapez /messages pour voir la liste des messages reçus.`,
        });
        return;
      }
      await handlePrepareEmailReply(chatId, match.id);
      return;
    }

    // Conversation libre avec mémoire étendue (20 derniers messages) + retouche interactive du brouillon actif
    await sendTelegramTyping(chatId);
    const historyKey = `tg_history_${chatId}`;
    const pendingKey = `tg_pending_action_${chatId}`;
    const [{ data: histSetting }, { data: pendingSetting }] = await Promise.all([
      supabaseAdmin.from("app_settings").select("value").eq("key", historyKey).maybeSingle(),
      supabaseAdmin.from("app_settings").select("value").eq("key", pendingKey).maybeSingle(),
    ]);

    const history = Array.isArray(histSetting?.value)
      ? (histSetting.value as Array<{ role: "user" | "model"; text: string }>).slice(-20)
      : [];
    const pending = pendingSetting?.value as PendingAction | undefined;

    if (pending?.kind === "confirm_change") {
      if (/^(?:oui|ok|ouais|confirme|confirmé|vas-y|c'est ça|exact|valide)\b/i.test(text)) {
        const resultText = await executeConfirmedChange(pending);
        await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
        await sendTelegramMessage({ chatId, parseMode: "HTML", text: resultText });
        return;
      }
      if (/^(?:non|annule|annuler|pas celui-là)\b/i.test(text)) {
        await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
        await sendTelegramMessage({ chatId, text: "🗑️ D'accord, modification annulée." });
        return;
      }
    }

    if (pending && pending.kind !== "confirm_change") {
      const draftJson = JSON.stringify(pending);
      const rawIntent = await callGemini(
        [
          ...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
          {
            role: "user" as const,
            parts: [
              {
                text: `Brouillon actuellement en attente (${pending.kind}) :
${draftJson}

Message de Landry : "${text}"

Si Landry demande de modifier, améliorer, corriger, reformuler, raccourcir, rallonger ou supprimer une partie de ce brouillon, mets à jour le brouillon avec un style humain, naturel et direct (à la première personne « je », sans clichés d'IA), et réponds STRICTEMENT en JSON :
{
  "intent": "update_draft",
  "note": "Résumé court de la modification effectuée",
  "subject": "...", // si newsletter ou email_reply
  "html": "...", // si newsletter (garde @user si pertinent)
  "replyText": "...", // si email_reply (texte brut sans Markdown)
  "title": "...", // si blog ou project
  "category": "...", // si blog
  "seo_description": "...", // si blog
  "tag": "...", // si project
  "intro": "...", // si project
  "summary": "...", // si project
  "technologies": ["..."], // si project
  "htmlContent": "..." // si blog ou project
}

Si Landry demande d'annuler ou supprimer tout le brouillon en cours :
{ "intent": "delete_draft", "reply": "Confirmation courte sans Markdown" }

${pending.kind === "newsletter" ? `Si Landry demande de programmer ou automatiser l'envoi de cette newsletter (date actuelle UTC : ${new Date().toISOString()}, fuseau local Lubumbashi UTC+2) :
{
  "intent": "schedule_draft",
  "scheduledAt": "Date/heure ISO 8601 complète (ex: 2026-12-10T09:00:00+02:00)",
  "recurrence": "once" | "weekly" | "monthly",
  "reply": "Confirmation courte sans Markdown"
}` : ""}

Si Landry pose juste une autre question ou discute d'autre chose sans toucher au brouillon :
{ "intent": "chat", "reply": "Réponse directe, naturelle, sans aucun ** ni ### ni ---" }`,
              },
            ],
          },
        ],
        "Tu es l'assistant personnel de Landry Kayoyo (Landry Net). Tu mémorises la conversation, tu écris comme un humain avec les mots simples et professionnels de Landry, sans jamais utiliser de syntaxe Markdown (** ou ###). Réponds uniquement en JSON valide.",
        0.55,
        "application/json",
      );

      const decision = parseGeminiJson<{
        intent?: "update_draft" | "delete_draft" | "schedule_draft" | "chat";
        note?: string;
        reply?: string;
        scheduledAt?: string;
        recurrence?: "once" | "weekly" | "monthly";
        subject?: string;
        html?: string;
        replyText?: string;
        title?: string;
        category?: string;
        seo_description?: string;
        tag?: string;
        intro?: string;
        summary?: string;
        technologies?: string[];
        htmlContent?: string;
      }>(rawIntent);

      if (decision.intent === "delete_draft") {
        await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
        const reply = stripMarkdownForTelegram(decision.reply || "Brouillon supprimé.");
        const nextHistory = [...history, { role: "user" as const, text }, { role: "model" as const, text: reply }].slice(-20);
        await supabaseAdmin
          .from("app_settings")
          .upsert({ key: historyKey, value: nextHistory as never }, { onConflict: "key" });
        await sendTelegramMessage({ chatId, text: reply });
        return;
      }

      if (decision.intent === "schedule_draft" && pending.kind === "newsletter" && decision.scheduledAt) {
        const scheduled = await scheduleNewsletter({
          subject: pending.subject,
          html: pending.html,
          scheduledAt: decision.scheduledAt,
          recurrence: decision.recurrence ?? "once",
        });
        await supabaseAdmin.from("app_settings").delete().eq("key", pendingKey);
        const recurrenceLabel =
          scheduled.recurrence === "weekly"
            ? "Chaque semaine"
            : scheduled.recurrence === "monthly"
            ? "Chaque mois"
            : "Envoi unique";
        const confirmText = stripMarkdownForTelegram(
          decision.reply ||
            `Newsletter programmée pour le ${formatLubumbashiDate(scheduled.scheduled_at)} (${recurrenceLabel}).`,
          true,
        );
        const nextHistory = [...history, { role: "user" as const, text }, { role: "model" as const, text: confirmText }].slice(-20);
        await supabaseAdmin
          .from("app_settings")
          .upsert({ key: historyKey, value: nextHistory as never }, { onConflict: "key" });
        await sendTelegramMessage({
          chatId,
          parseMode: "HTML",
          text: `🗓️ <b>Newsletter programmée</b>\n\n<b>Sujet :</b> ${escapeHtml(scheduled.subject)}\n<b>Date :</b> ${escapeHtml(formatLubumbashiDate(scheduled.scheduled_at))}\n<b>Fréquence :</b> ${recurrenceLabel}`,
        });
        return;
      }

      if (decision.intent === "update_draft") {
        let updated: PendingAction = pending;
        if (pending.kind === "newsletter") {
          updated = {
            ...pending,
            subject: decision.subject?.trim() || pending.subject,
            html: decision.html?.trim() || pending.html,
          };
        } else if (pending.kind === "email_reply") {
          updated = {
            ...pending,
            subject: decision.subject?.trim() || pending.subject,
            replyText: stripMarkdownForTelegram(decision.replyText?.trim() || pending.replyText),
          };
        } else if (pending.kind === "blog") {
          const nextTitle = decision.title?.trim() || pending.title;
          updated = {
            ...pending,
            title: nextTitle,
            slug: `${slugify(nextTitle)}-${pending.id.slice(-4)}`,
            category: decision.category?.trim() || pending.category,
            seo_description: decision.seo_description?.trim() || pending.seo_description,
            htmlContent: decision.htmlContent?.trim() || pending.htmlContent,
          };
        } else {
          const nextTitle = decision.title?.trim() || pending.title;
          updated = {
            ...pending,
            title: nextTitle,
            slug: `${slugify(nextTitle)}-${pending.id.slice(-4)}`,
            tag: decision.tag?.trim() || pending.tag,
            intro: decision.intro?.trim() || pending.intro,
            summary: decision.summary?.trim() || pending.summary,
            technologies: Array.isArray(decision.technologies) ? decision.technologies : pending.technologies,
            htmlContent: decision.htmlContent?.trim() || pending.htmlContent,
          };
        }

        await savePendingAction(chatId, updated);
        const note = decision.note?.trim() || "Brouillon mis à jour selon votre demande.";
        const nextHistory = [...history, { role: "user" as const, text }, { role: "model" as const, text: note }].slice(-20);
        await supabaseAdmin
          .from("app_settings")
          .upsert({ key: historyKey, value: nextHistory as never }, { onConflict: "key" });
        await sendDraftPreview(chatId, updated, note);
        return;
      }

      if (decision.reply) {
        const reply = stripMarkdownForTelegram(decision.reply, true);
        const nextHistory = [...history, { role: "user" as const, text }, { role: "model" as const, text: reply }].slice(-20);
        await supabaseAdmin
          .from("app_settings")
          .upsert({ key: historyKey, value: nextHistory as never }, { onConflict: "key" });
        await sendLongTelegramHtml(chatId, escapeHtml(reply));
        return;
      }
    }

    const [{ data: recentMsgs }, scheduledList, { data: postsList }, { data: projectsList }] = await Promise.all([
      (supabaseAdmin.from("contact_messages" as never) as ReturnType<typeof supabaseAdmin.from>)
        .select("name, email, message, status, created_at")
        .order("created_at", { ascending: false })
        .limit(5),
      listScheduledNewsletters().catch(() => []),
      supabaseAdmin.from("blog_posts").select("id, title, status, category").order("created_at", { ascending: false }).limit(15),
      supabaseAdmin.from("projects").select("id, title, status, tag").order("created_at", { ascending: false }).limit(15),
    ]);

    const recentMessagesSummary = Array.isArray(recentMsgs) && recentMsgs.length > 0
      ? `\nMessages clients récents :\n${(
          recentMsgs as Array<{ name: string; email: string; message: string; status: string }>
        )
          .map((m, i) => `${i + 1}. ${m.name} (${m.email}) [${m.status}] : ${m.message.replace(/\s+/g, " ").slice(0, 140)}`)
          .join("\n")}`
      : "";

    const scheduledSummary = scheduledList.length > 0
      ? `\nNewsletters programmées :\n${scheduledList
          .slice(0, 15)
          .map((s) => `- id:${s.id} | sujet:"${s.subject}" | date:${formatLubumbashiDate(s.scheduled_at)} | freq:${s.recurrence} | statut:${s.status}`)
          .join("\n")}`
      : "";

    const postsSummary = Array.isArray(postsList) && postsList.length > 0
      ? `\nArticles de blog :\n${postsList.map((p) => `- id:${p.id} | titre:"${p.title}" | statut:${p.status}`).join("\n")}`
      : "";

    const projectsSummary = Array.isArray(projectsList) && projectsList.length > 0
      ? `\nRéalisations / Projets :\n${projectsList.map((p) => `- id:${p.id} | titre:"${p.title}" | statut:${p.status}`).join("\n")}`
      : "";

    const contents = [
      ...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
      {
        role: "user" as const,
        parts: [
          {
            text: `Date/heure actuelle UTC : ${new Date().toISOString()} (fuseau local Lubumbashi UTC+2).
Voici les éléments existants sur le site Landry Net :${scheduledSummary}${postsSummary}${projectsSummary}${recentMessagesSummary}

Message de Landry : "${text}"

Si Landry demande de RÉDIGER ou CRÉER un nouvel article de blog, une nouvelle réalisation/étude de cas, ou une nouvelle newsletter (même sans slash /), PASSE DIRECTEMENT À L'ACTION et retourne STRICTEMENT ce JSON (ne réponds JAMAIS "je te prépare ça" en chat) :
{
  "intent": "draft_article" | "draft_project" | "draft_newsletter",
  "topic": "Sujet complet et instructions précises demandées par Landry (incluant liens, contexte, détails)"
}

Si Landry demande de modifier, reprogrammer, renommer, publier ou dépublier (passer en brouillon) un élément existant ci-dessus (newsletter programmée, article de blog ou réalisation), identifie l'élément exact et retourne STRICTEMENT ce JSON pour lui demander confirmation (RÈGLE DE SÉCURITÉ : ne propose JAMAIS de suppression depuis Telegram ; si Landry demande de supprimer un élément existant, réponds en "chat" que la suppression se fait uniquement depuis l'interface admin web pour plus de sécurité) :
{
  "intent": "confirm_existing_action",
  "targetKind": "scheduled_newsletter" | "blog_post" | "project",
  "targetId": "id exact de l'élément",
  "targetLabel": "titre ou sujet exact",
  "operation": "update" | "publish" | "unpublish",
  "newSubject": "...", // optionnel (pour scheduled_newsletter)
  "newTitle": "...", // optionnel (pour blog_post ou project)
  "newScheduledAt": "Date ISO 8601 avec +02:00", // optionnel (si changement d'heure/date)
  "newRecurrence": "once" | "weekly" | "monthly", // optionnel
  "question": "Question naturelle demandant à Landry de confirmer (ex: C'est bien « ... » prévu le ... que vous voulez déplacer à ... ?)"
}

Sinon, pour toute autre question ou discussion :
{
  "intent": "chat",
  "reply": "Réponse directe et naturelle à Landry, SANS jamais utiliser @user, et SANS aucun Markdown (** ou ###)."
}`,
          },
        ],
      },
    ];

    const rawDecision = await callGemini(
      contents,
      "Tu es l'assistant personnel de Landry Kayoyo (Landry Net à Lubumbashi). Tu mémorises la discussion, tu parles directement à Landry sans jamais dire @user et sans syntaxe Markdown. Réponds uniquement en JSON valide.",
      0.55,
      "application/json",
    );

    const decision = parseGeminiJson<{
      intent?: "draft_article" | "draft_project" | "draft_newsletter" | "confirm_existing_action" | "chat";
      topic?: string;
      targetKind?: "scheduled_newsletter" | "blog_post" | "project";
      targetId?: string;
      targetLabel?: string;
      operation?: "update" | "publish" | "unpublish";
      newSubject?: string;
      newTitle?: string;
      newScheduledAt?: string;
      newRecurrence?: "once" | "weekly" | "monthly";
      question?: string;
      reply?: string;
    }>(rawDecision);

    if (decision.intent === "draft_article" && decision.topic?.trim()) {
      await handleDraftArticle(chatId, decision.topic.trim());
      return;
    }
    if (decision.intent === "draft_project" && decision.topic?.trim()) {
      await handleDraftProject(chatId, decision.topic.trim());
      return;
    }
    if (decision.intent === "draft_newsletter" && decision.topic?.trim()) {
      await handleDraftNewsletter(chatId, decision.topic.trim());
      return;
    }

    if (
      decision.intent === "confirm_existing_action" &&
      decision.targetKind &&
      decision.targetId &&
      decision.operation
    ) {
      const id = String(Date.now());
      const confirmAction: Extract<PendingAction, { kind: "confirm_change" }> = {
        kind: "confirm_change",
        id,
        targetKind: decision.targetKind,
        targetId: decision.targetId,
        targetLabel: decision.targetLabel || "Élément sélectionné",
        operation: decision.operation,
        ...(decision.newSubject ? { newSubject: decision.newSubject } : {}),
        ...(decision.newTitle ? { newTitle: decision.newTitle } : {}),
        ...(decision.newScheduledAt ? { newScheduledAt: decision.newScheduledAt } : {}),
        ...(decision.newRecurrence ? { newRecurrence: decision.newRecurrence } : {}),
      };
      await savePendingAction(chatId, confirmAction);

      const question = stripMarkdownForTelegram(
        decision.question || `Confirmez-vous cette modification sur « ${confirmAction.targetLabel} » ?`,
        true,
      );
      const nextHistory = [...history, { role: "user" as const, text }, { role: "model" as const, text: question }].slice(-20);
      await supabaseAdmin
        .from("app_settings")
        .upsert({ key: historyKey, value: nextHistory as never }, { onConflict: "key" });

      await sendTelegramMessage({
        chatId,
        parseMode: "HTML",
        text: `🔎 ${escapeHtml(question)}`,
        inlineKeyboard: [
          [
            { text: "✅ Oui, confirmer", callback_data: `exec:apply_change:${id}` },
            { text: "❌ Non, annuler", callback_data: `exec:cancel:${id}` },
          ],
        ],
      });
      return;
    }

    const reply = stripMarkdownForTelegram(decision.reply || "Je n'ai pas compris votre demande.", true);

    const nextHistory = [...history, { role: "user" as const, text }, { role: "model" as const, text: reply }].slice(-20);
    await supabaseAdmin
      .from("app_settings")
      .upsert({ key: historyKey, value: nextHistory as never }, { onConflict: "key" });

    await sendLongTelegramHtml(chatId, escapeHtml(reply));
  } catch (err) {
    console.error("[telegram-assistant error]", err);
    await sendTelegramMessage({
      chatId,
      text: `❌ ${err instanceof Error ? err.message : "Erreur interne de l'assistant."}`,
    });
  }
}
