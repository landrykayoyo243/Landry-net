import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getSecret } from "./secrets.server";
import { answerTelegramCallback, sendTelegramMessage, sendTelegramTyping } from "./telegram.server";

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

interface PendingDraft {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  htmlContent: string;
  tag: string;
}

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

async function callGemini(prompt: string, systemInstruction: string): Promise<string> {
  const apiKey = await getSecret("ai_api_key");
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Clé API Gemini (`ai_api_key`) non configurée dans /admin/parametres.");
  }

  const model = "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.6, maxOutputTokens: 1500 },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    throw new Error(data.error?.message || `Erreur Gemini HTTP ${res.status}`);
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) throw new Error("Réponse vide du modèle IA.");
  return text;
}

async function handleStats(chatId: string) {
  const [{ count: projectsCount }, { count: postsCount }, { count: unreadCount }] = await Promise.all([
    supabaseAdmin.from("projects").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabaseAdmin.from("blog_posts").select("id", { count: "exact", head: true }).eq("status", "published"),
    (supabaseAdmin.from("contact_messages" as never) as ReturnType<typeof supabaseAdmin.from>)
      .select("id", { count: "exact", head: true })
      .eq("status", "unread"),
  ]);

  const msg = [
    "<b>📊 État du site Landry Net</b>",
    "",
    `• Réalisations publiées : <b>${projectsCount ?? 0}</b>`,
    `• Articles de blog publiés : <b>${postsCount ?? 0}</b>`,
    `• Messages / Devis non lus : <b>${unreadCount ?? 0}</b>`,
  ].join("\n");

  await sendTelegramMessage({ chatId, text: msg, parseMode: "HTML" });
}

async function handleMessages(chatId: string) {
  const { data, error } = await (supabaseAdmin.from("contact_messages" as never) as ReturnType<typeof supabaseAdmin.from>)
    .select("id, name, email, subject, status, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  if (error) {
    await sendTelegramMessage({ chatId, text: `❌ Erreur lecture messages : ${escapeHtml(error.message)}` });
    return;
  }

  const rows = (data ?? []) as Array<{ name: string; email: string; subject: string; status: string }>;
  if (rows.length === 0) {
    await sendTelegramMessage({ chatId, text: "📭 Aucun message reçu pour le moment." });
    return;
  }

  const lines = rows.map((m, i) => {
    const badge = m.status === "unread" ? "🆕" : m.status === "replied" ? "✅" : "👁️";
    return `${i + 1}. ${badge} <b>${escapeHtml(m.name)}</b> (${escapeHtml(m.email)})\n   <i>${escapeHtml(m.subject)}</i>`;
  });

  await sendTelegramMessage({
    chatId,
    text: `<b>📬 5 derniers messages / devis</b>\n\n${lines.join("\n\n")}`,
    parseMode: "HTML",
  });
}

async function handleDraftBlog(chatId: string, topic: string) {
  await sendTelegramTyping(chatId);
  const rawJson = await callGemini(
    `Rédige un brouillon d'article de blog professionnel pour Landry Net (systèmes, réseaux, cybersécurité, web) sur le sujet : "${topic}".
Réponds STRICTEMENT en JSON valide (sans markdown) avec les clés :
{
  "title": "Titre accrocheur",
  "tag": "Réseaux | Cybersécurité | Web | Systèmes",
  "excerpt": "Résumé en 1-2 phrases",
  "htmlContent": "<p>Contenu structuré avec <h2> et <p>...</p>"
}`,
    "Tu es l'assistant éditorial de Landry Net. Réponds uniquement en JSON valide.",
  );

  const cleaned = rawJson.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  const parsed = JSON.parse(cleaned) as Partial<PendingDraft>;
  const draftId = String(Date.now());
  const draft: PendingDraft = {
    id: draftId,
    title: parsed.title?.trim() || topic,
    slug: `${slugify(parsed.title || topic)}-${draftId.slice(-4)}`,
    tag: parsed.tag?.trim() || "Tech",
    excerpt: parsed.excerpt?.trim() || "",
    htmlContent: parsed.htmlContent?.trim() || `<p>${escapeHtml(topic)}</p>`,
  };

  await supabaseAdmin
    .from("app_settings")
    .upsert({ key: `tg_pending_draft_${chatId}`, value: draft as never }, { onConflict: "key" });

  const preview = [
    "<b>📝 Brouillon prêt à enregistrer</b>",
    "",
    `<b>Titre :</b> ${escapeHtml(draft.title)}`,
    `<b>Catégorie :</b> ${escapeHtml(draft.tag)}`,
    `<b>Résumé :</b> ${escapeHtml(draft.excerpt)}`,
    "",
    "Voulez-vous l'enregistrer en brouillon dans le blog ?",
  ].join("\n");

  await sendTelegramMessage({
    chatId,
    text: preview,
    parseMode: "HTML",
    inlineKeyboard: [
      [
        { text: "✅ Enregistrer en brouillon", callback_data: `confirm_draft:${draftId}` },
        { text: "❌ Annuler", callback_data: `cancel_draft:${draftId}` },
      ],
    ],
  });
}

export async function handleTelegramUpdate(update: TelegramUpdate): Promise<void> {
  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message?.chat?.id ? String(cq.message.chat.id) : undefined;
    if (!(await isAuthorizedChat(chatId)) || !chatId) {
      await answerTelegramCallback(cq.id, "Accès non autorisé.");
      return;
    }

    const data = cq.data ?? "";
    if (data.startsWith("confirm_draft:")) {
      const draftKey = `tg_pending_draft_${chatId}`;
      const { data: setting } = await supabaseAdmin
        .from("app_settings")
        .select("value")
        .eq("key", draftKey)
        .maybeSingle();

      const draft = setting?.value as PendingDraft | undefined;
      if (!draft || data !== `confirm_draft:${draft.id}`) {
        await answerTelegramCallback(cq.id, "Brouillon expiré ou introuvable.");
        return;
      }

      const { error } = await supabaseAdmin.from("blog_posts").insert({
        title: draft.title,
        slug: draft.slug,
        tag: draft.tag,
        excerpt: draft.excerpt,
        content: [{ type: "html", html: draft.htmlContent }],
        status: "draft",
      });

      if (error) {
        await answerTelegramCallback(cq.id, "Erreur lors de l'enregistrement.");
        await sendTelegramMessage({ chatId, text: `❌ Erreur : ${escapeHtml(error.message)}` });
        return;
      }

      await supabaseAdmin.from("app_settings").delete().eq("key", draftKey);
      await answerTelegramCallback(cq.id, "Brouillon enregistré !");
      await sendTelegramMessage({
        chatId,
        text: `✅ Brouillon <b>${escapeHtml(draft.title)}</b> enregistré dans le blog.`,
        parseMode: "HTML",
      });
      return;
    }

    if (data.startsWith("cancel_draft:")) {
      await supabaseAdmin.from("app_settings").delete().eq("key", `tg_pending_draft_${chatId}`);
      await answerTelegramCallback(cq.id, "Annulé.");
      await sendTelegramMessage({ chatId, text: "🗑️ Brouillon annulé." });
      return;
    }

    await answerTelegramCallback(cq.id);
    return;
  }

  const message = update.message;
  const chatId = message?.chat?.id ? String(message.chat.id) : undefined;
  const text = message?.text?.trim();
  if (!chatId || !text) return;

  if (!(await isAuthorizedChat(chatId))) {
    await sendTelegramMessage({
      chatId,
      text: "⛔ Accès refusé. Cet assistant est réservé à l'administrateur de Landry Net.",
    });
    return;
  }

  try {
    if (text === "/start" || text === "/aide" || text === "/help") {
      await sendTelegramMessage({
        chatId,
        parseMode: "HTML",
        text: [
          "<b>🤖 Assistant Landry Net (Telegram)</b>",
          "",
          "Commandes disponibles :",
          "• <code>/stats</code> — Statistiques du site",
          "• <code>/messages</code> — 5 derniers messages & devis",
          "• <code>/brouillon &lt;sujet&gt;</code> — Rédiger un brouillon d'article",
          "",
          "Ou posez-moi directement une question en langage naturel.",
        ].join("\n"),
      });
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

    if (text.startsWith("/brouillon")) {
      const topic = text.replace(/^\/brouillon\s*/i, "").trim();
      if (!topic) {
        await sendTelegramMessage({ chatId, text: "Précisez un sujet, ex : /brouillon Sécuriser un réseau d'entreprise" });
        return;
      }
      await handleDraftBlog(chatId, topic);
      return;
    }

    await sendTelegramTyping(chatId);
    const reply = await callGemini(
      text,
      "Tu es l'assistant privé de Landry Net (administration systèmes, réseaux, cybersécurité et développement web). Réponds de façon concise, claire et utile en français.",
    );
    await sendTelegramMessage({ chatId, text: reply.slice(0, 4000) });
  } catch (err) {
    console.error("[telegram-assistant error]", err);
    await sendTelegramMessage({
      chatId,
      text: `❌ ${err instanceof Error ? err.message : "Erreur interne de l'assistant."}`,
    });
  }
}
