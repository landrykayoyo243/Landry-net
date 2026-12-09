import { getSecret } from "./secrets.server";

export interface TelegramSendResult {
  ok: boolean;
  messageId?: number;
  error?: string;
}

export interface TelegramInlineButton {
  text: string;
  callback_data: string;
}

export const BOT_COMMANDS = [
  { command: "start", description: "Menu principal et raccourcis" },
  { command: "stats", description: "Statistiques du site Landry Net" },
  { command: "messages", description: "5 derniers messages et devis" },
  { command: "services", description: "Liste des services du site" },
  { command: "article", description: "Rédiger un article de blog avec l'IA" },
  { command: "projet", description: "Rédiger une réalisation avec l'IA" },
  { command: "newsletter", description: "Rédiger et envoyer une newsletter" },
  { command: "aide", description: "Afficher l'aide complète" },
] as const;

async function callTelegramApi<T>(
  method: string,
  payload?: Record<string, unknown>,
): Promise<{ ok: boolean; result?: T; description?: string }> {
  const token = await getSecret("telegram_bot_token");
  if (!token || !token.trim()) {
    return { ok: false, description: "Jeton du bot Telegram non configuré dans les secrets." };
  }

  const endpoint = `https://api.telegram.org/bot${token.trim()}/${method}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    result?: T;
    description?: string;
  };

  if (!res.ok || !data.ok) {
    return { ok: false, description: data.description || `Erreur Telegram HTTP ${res.status}` };
  }

  return {
    ok: true,
    ...(data.result !== undefined ? { result: data.result } : {}),
  };
}

export async function sendTelegramMessage(options: {
  chatId: string | number;
  text: string;
  parseMode?: "HTML" | "MarkdownV2";
  inlineKeyboard?: TelegramInlineButton[][];
}): Promise<TelegramSendResult> {
  try {
    const payload: Record<string, unknown> = {
      chat_id: String(options.chatId).trim(),
      text: options.text,
      disable_web_page_preview: true,
    };
    if (options.parseMode) payload["parse_mode"] = options.parseMode;
    if (options.inlineKeyboard) {
      payload["reply_markup"] = { inline_keyboard: options.inlineKeyboard };
    }

    const res = await callTelegramApi<{ message_id?: number }>("sendMessage", payload);
    if (!res.ok) {
      console.error("[Telegram API error]", res.description);
      return { ok: false, ...(res.description ? { error: res.description } : {}) };
    }
    return {
      ok: true,
      ...(res.result?.message_id !== undefined ? { messageId: res.result.message_id } : {}),
    };
  } catch (err) {
    console.error("[sendTelegramMessage exception]", err);
    return { ok: false, error: err instanceof Error ? err.message : "Erreur de connexion avec Telegram" };
  }
}

export async function sendTelegramTyping(chatId: string | number): Promise<void> {
  await callTelegramApi("sendChatAction", { chat_id: String(chatId), action: "typing" }).catch(() => {});
}

export async function answerTelegramCallback(callbackQueryId: string, text?: string): Promise<void> {
  await callTelegramApi("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
  }).catch(() => {});
}

export async function setTelegramCommands(): Promise<{ ok: boolean; description?: string }> {
  return callTelegramApi("setMyCommands", { commands: BOT_COMMANDS });
}

export async function getTelegramBotMe(): Promise<{
  ok: boolean;
  result?: { id: number; username?: string; first_name?: string };
  description?: string;
}> {
  return callTelegramApi("getMe");
}

export async function getTelegramUpdates(offset?: number): Promise<{
  ok: boolean;
  result?: Array<{
    update_id: number;
    message?: {
      chat?: { id?: number | string };
      from?: { id?: number | string; first_name?: string; username?: string };
      text?: string;
    };
  }>;
  description?: string;
}> {
  return callTelegramApi("getUpdates", {
    ...(offset !== undefined ? { offset } : {}),
    limit: 20,
    allowed_updates: ["message"],
  });
}

export async function downloadTelegramFile(
  fileId: string,
): Promise<{ base64: string; mimeType: string }> {
  const token = await getSecret("telegram_bot_token");
  if (!token || !token.trim()) {
    throw new Error("Jeton du bot Telegram non configuré.");
  }

  const fileMeta = await callTelegramApi<{ file_path?: string }>("getFile", { file_id: fileId });
  const filePath = fileMeta.result?.file_path;
  if (!fileMeta.ok || !filePath) {
    throw new Error(fileMeta.description || "Impossible de récupérer le fichier Telegram.");
  }

  const fileUrl = `https://api.telegram.org/file/bot${token.trim()}/${filePath}`;
  const res = await fetch(fileUrl);
  if (!res.ok) {
    throw new Error(`Erreur téléchargement fichier Telegram HTTP ${res.status}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  const lower = filePath.toLowerCase();
  const mimeType = lower.endsWith(".mp3")
    ? "audio/mp3"
    : lower.endsWith(".wav")
    ? "audio/wav"
    : lower.endsWith(".m4a")
    ? "audio/mp4"
    : lower.endsWith(".png")
    ? "image/png"
    : lower.endsWith(".webp")
    ? "image/webp"
    : lower.endsWith(".jpg") || lower.endsWith(".jpeg")
    ? "image/jpeg"
    : "audio/ogg";

  return { base64, mimeType };
}

export async function setTelegramWebhook(
  webhookUrl: string,
  secretToken?: string | null,
): Promise<{ ok: boolean; description?: string }> {
  return callTelegramApi("setWebhook", {
    url: webhookUrl,
    ...(secretToken?.trim() ? { secret_token: secretToken.trim() } : {}),
    allowed_updates: ["message", "callback_query"],
  });
}

export async function getTelegramWebhookInfo(): Promise<{
  ok: boolean;
  result?: { url?: string; pending_update_count?: number; last_error_message?: string };
  description?: string;
}> {
  return callTelegramApi("getWebhookInfo");
}

/**
 * Envoie une notification instantanée à Landry via Telegram.
 */
export async function sendTelegramNotification(
  htmlMessage: string,
  inlineKeyboard?: TelegramInlineButton[][],
): Promise<TelegramSendResult> {
  const chatId = await getSecret("telegram_chat_id");
  if (!chatId || !chatId.trim()) {
    return { ok: false, error: "Identifiant de conversation Telegram non configuré dans les secrets." };
  }
  const primaryChatId = chatId.split(",")[0]?.trim() ?? chatId.trim();
  return sendTelegramMessage({
    chatId: primaryChatId,
    text: htmlMessage,
    parseMode: "HTML",
    ...(inlineKeyboard ? { inlineKeyboard } : {}),
  });
}

/**
 * Teste la configuration de la notification Telegram.
 */
export async function testTelegramNotification(): Promise<TelegramSendResult> {
  const timestamp = new Date().toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const message = [
    "<b>[Notification Landry Net]</b>",
    "",
    "Test de connexion Telegram réussi avec succès.",
    `Horodatage : ${timestamp}`,
    "Le bot et les alertes instantanées sont opérationnels.",
  ].join("\n");

  return sendTelegramNotification(message);
}
