import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getSecret, saveSecret } from "./secrets.server";
import { generateGeminiContent, parseGeminiJson } from "./gemini.server";
import {
  answerTelegramCallback,
  sendTelegramMessage,
  sendTelegramTyping,
  setTelegramCommands,
} from "./telegram.server";
import {
  generateNewsletterWithAi,
  listSubscribers,
  sendNewsletterCampaign,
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
    }
  | {
      kind: "newsletter";
      id: string;
      subject: string;
      html: string;
    };

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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

function stripMarkdownForTelegram(text: string): string {
  return text
    .replace(/^\s*(?:\*{3,}|-{3,}|_{3,})\s*$/gm, "")
    .replace(/\*\*(.*?)\*\*/gs, "$1")
    .replace(/__(.*?)__/gs, "$1")
    .replace(/`{1,3}([^`]+)`{1,3}/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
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

  const rows = (data ?? []) as Array<{ name: string; email: string; message: string; status: string }>;
  if (rows.length === 0) {
    await sendTelegramMessage({ chatId, text: "📭 Aucun message reçu pour le moment." });
    return;
  }

  const lines = rows.map((m, i) => {
    const badge = m.status === "unread" ? "🆕" : m.status === "replied" ? "✅" : "👁️";
    const preview = m.message.replace(/\s+/g, " ").slice(0, 110);
    return `${i + 1}. ${badge} <b>${escapeHtml(m.name)}</b> (${escapeHtml(m.email)})\n   <i>${escapeHtml(preview)}…</i>`;
  });

  await sendTelegramMessage({
    chatId,
    text: `<b>📬 5 derniers messages / devis</b>\n\n${lines.join("\n\n")}`,
    parseMode: "HTML",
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

async function handleDraftArticle(chatId: string, topic: string) {
  await sendTelegramTyping(chatId);
  const raw = await callGemini(
    [
      {
        role: "user",
        parts: [
          {
            text: `Rédige un article de blog technique complet, structuré, pédagogique et de haute qualité éditoriale pour Landry Net (systèmes, réseaux, cybersécurité, développement web) sur le sujet : "${topic}".
Retourne STRICTEMENT un JSON valide (sans markdown) avec :
{
  "title": "Titre percutant et professionnel",
  "category": "Réseaux | Cybersécurité | Systèmes | Développement Web",
  "reading_time": 4,
  "seo_description": "Résumé SEO accrocheur (130-155 caractères)",
  "htmlContent": "<p>Introduction engageante...</p><h2>1. Contexte et enjeux</h2><p>...</p><ul><li>...</li></ul><h2>2. Bonnes pratiques</h2><p>...</p><h2>Conclusion</h2><p>...</p>"
}`,
          },
        ],
      },
    ],
    "Tu es le rédacteur en chef technique de Landry Net. Ton style est clair, expert, structuré et orienté terrain. Réponds uniquement en JSON valide.",
    0.6,
    "application/json",
  );

  const parsed = parseGeminiJson<Partial<Extract<PendingAction, { kind: "blog" }>>>(raw);
  const id = String(Date.now());
  const action: Extract<PendingAction, { kind: "blog" }> = {
    kind: "blog",
    id,
    title: parsed.title?.trim() || topic,
    slug: `${slugify(parsed.title || topic)}-${id.slice(-4)}`,
    category: parsed.category?.trim() || "Tech",
    reading_time: Number(parsed.reading_time) || 4,
    seo_description: parsed.seo_description?.trim() || "",
    htmlContent: parsed.htmlContent?.trim() || `<p>${escapeHtml(topic)}</p>`,
  };

  await savePendingAction(chatId, action);

  await sendTelegramMessage({
    chatId,
    parseMode: "HTML",
    text: [
      "<b>📝 Article de blog rédigé</b>",
      "",
      `<b>Titre :</b> ${escapeHtml(action.title)}`,
      `<b>Catégorie :</b> ${escapeHtml(action.category)} · ${action.reading_time} min`,
      `<b>Résumé SEO :</b> ${escapeHtml(action.seo_description)}`,
      "",
      "Que souhaitez-vous faire ?",
    ].join("\n"),
    inlineKeyboard: [
      [
        { text: "📝 Brouillon", callback_data: `exec:blog_draft:${id}` },
        { text: "🚀 Publier", callback_data: `exec:blog_pub:${id}` },
        { text: "❌ Annuler", callback_data: `exec:cancel:${id}` },
      ],
    ],
  });
}

async function handleDraftProject(chatId: string, topic: string) {
  await sendTelegramTyping(chatId);
  const raw = await callGemini(
    [
      {
        role: "user",
        parts: [
          {
            text: `Rédige une étude de cas / réalisation technique complète et crédible pour Landry Net sur le sujet : "${topic}".
Retourne STRICTEMENT un JSON valide (sans markdown) avec :
{
  "title": "Titre de la réalisation",
  "tag": "Réseaux | Cybersécurité | Systèmes | Web",
  "intro": "Phrase d'accroche claire (1-2 phrases)",
  "summary": "Résumé synthétique pour la carte projet",
  "technologies": ["Tech1", "Tech2", "Tech3"],
  "htmlContent": "<h2>Contexte &amp; Problématique</h2><p>...</p><h2>Architecture &amp; Solution mise en œuvre</h2><p>...</p><ul><li>...</li></ul><h2>Résultats &amp; Bénéfices</h2><p>...</p>"
}`,
          },
        ],
      },
    ],
    "Tu es le directeur technique de Landry Net. Rédige des études de cas précises, professionnelles et concrètes. Réponds uniquement en JSON valide.",
    0.6,
    "application/json",
  );

  const parsed = parseGeminiJson<Partial<Extract<PendingAction, { kind: "project" }>>>(raw);
  const id = String(Date.now());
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
  };

  await savePendingAction(chatId, action);

  await sendTelegramMessage({
    chatId,
    parseMode: "HTML",
    text: [
      "<b>🏗️ Réalisation / Étude de cas rédigée</b>",
      "",
      `<b>Titre :</b> ${escapeHtml(action.title)}`,
      `<b>Catégorie :</b> ${escapeHtml(action.tag)}`,
      `<b>Stack :</b> ${escapeHtml(action.technologies.join(", ") || "—")}`,
      `<b>Résumé :</b> ${escapeHtml(action.summary)}`,
      "",
      "Que souhaitez-vous faire ?",
    ].join("\n"),
    inlineKeyboard: [
      [
        { text: "📝 Brouillon", callback_data: `exec:proj_draft:${id}` },
        { text: "🚀 Publier", callback_data: `exec:proj_pub:${id}` },
        { text: "❌ Annuler", callback_data: `exec:cancel:${id}` },
      ],
    ],
  });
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

  const plainPreview = generated.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 350);
  const subscribers = (await listSubscribers().catch(() => [])).filter((s) => s.status === "active");

  await sendTelegramMessage({
    chatId,
    parseMode: "HTML",
    text: [
      "<b>📧 Newsletter prête (avec signature Landry Net)</b>",
      "",
      `<b>Sujet :</b> ${escapeHtml(action.subject)}`,
      `<b>Aperçu :</b> ${escapeHtml(plainPreview)}…`,
      `<b>Destinataires actifs :</b> ${subscribers.length} abonné(s)`,
    ].join("\n"),
    inlineKeyboard: [
      [
        { text: "🧪 Tester sur mon email", callback_data: `exec:nl_test:${id}` },
        { text: `🚀 Envoyer (${subscribers.length})`, callback_data: `exec:nl_send:${id}` },
      ],
      [{ text: "❌ Annuler", callback_data: `exec:cancel:${id}` }],
    ],
  });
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
        technologies: pending.technologies,
        content: { version: 2, html: pending.htmlContent, gallery: [] },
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
  const text = message?.text?.trim();
  if (!chatId || !text) return;

  // Vérifier d'abord s'il s'agit d'un code d'appairage (/link LN-123456 ou LN-123456)
  if (await tryCompletePairing(chatId, text)) {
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

    if (text.startsWith("/article") || text.startsWith("/brouillon")) {
      const topic = text.replace(/^\/(?:article|brouillon)\s*/i, "").trim();
      if (!topic) {
        await sendTelegramMessage({ chatId, text: "Précisez un sujet, ex : /article Sécuriser un réseau d'entreprise" });
        return;
      }
      await handleDraftArticle(chatId, topic);
      return;
    }

    if (text.startsWith("/projet")) {
      const topic = text.replace(/^\/projet\s*/i, "").trim();
      if (!topic) {
        await sendTelegramMessage({ chatId, text: "Précisez un sujet, ex : /projet Déploiement VLAN et pare-feu PME" });
        return;
      }
      await handleDraftProject(chatId, topic);
      return;
    }

    if (text.startsWith("/newsletter")) {
      const topic = text.replace(/^\/newsletter\s*/i, "").trim();
      if (!topic) {
        await sendTelegramMessage({ chatId, text: "Précisez un sujet, ex : /newsletter Les 5 réflexes cybersécurité en 2026" });
        return;
      }
      await handleDraftNewsletter(chatId, topic);
      return;
    }

    // Conversation libre avec mémoire récente (6 derniers messages)
    await sendTelegramTyping(chatId);
    const historyKey = `tg_history_${chatId}`;
    const { data: histSetting } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", historyKey)
      .maybeSingle();

    const history = Array.isArray(histSetting?.value)
      ? (histSetting.value as Array<{ role: "user" | "model"; text: string }>).slice(-6)
      : [];

    const contents = [
      ...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
      { role: "user" as const, parts: [{ text }] },
    ];

    const rawReply = await callGemini(
      contents,
      "Tu es l'assistant privé et rédacteur expert de Landry Net (administration systèmes, réseaux, cybersécurité et développement web à Lubumbashi). Réponds de façon claire, structurée, concise et directement exploitable en français. RÈGLE STRICTE : n'utilise JAMAIS de syntaxe Markdown (pas de **, pas de ***, pas de ---, pas de ###, pas de backticks). Écris en texte brut lisible avec des sauts de ligne, des emojis sobres et des puces simples (•).",
    );
    const reply = stripMarkdownForTelegram(rawReply);

    const nextHistory = [...history, { role: "user" as const, text }, { role: "model" as const, text: reply }].slice(-6);
    await supabaseAdmin
      .from("app_settings")
      .upsert({ key: historyKey, value: nextHistory as never }, { onConflict: "key" });

    await sendTelegramMessage({ chatId, text: reply.slice(0, 4000) });
  } catch (err) {
    console.error("[telegram-assistant error]", err);
    await sendTelegramMessage({
      chatId,
      text: `❌ ${err instanceof Error ? err.message : "Erreur interne de l'assistant."}`,
    });
  }
}
