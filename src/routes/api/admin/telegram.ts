import crypto from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { verifyAdminRequest, jsonResponse } from "@/lib/server-auth";
import {
  getTelegramBotMe,
  getTelegramUpdates,
  getTelegramWebhookInfo,
  setTelegramCommands,
  setTelegramWebhook,
  testTelegramNotification,
} from "@/lib/telegram.server";
import { getSecret, saveSecret } from "@/lib/secrets.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { PAIRING_SETTING_KEY, tryCompletePairing } from "@/lib/telegram-assistant.server";
import { GEMINI_MODELS, getSelectedGeminiModel, setSelectedGeminiModel } from "@/lib/gemini.server";
import { SITE_URL } from "@/lib/siteConfig";

const TELEGRAM_SECRET_RE = /^[A-Za-z0-9_-]{1,256}$/;

function resolvePublicBaseUrl(request: Request): string {
  const fromEnv = (process.env["SITE_URL"] || process.env["VITE_SITE_URL"] || SITE_URL || "").trim().replace(/\/+$/, "");
  if (fromEnv && !fromEnv.includes("localhost") && !fromEnv.includes("127.0.0.1")) {
    return fromEnv;
  }
  const reqOrigin = new URL(request.url).origin;
  return fromEnv || reqOrigin;
}

async function ensureValidWebhookSecret(): Promise<string> {
  const existing = await getSecret("telegram_webhook_secret").catch(() => null);
  if (existing && TELEGRAM_SECRET_RE.test(existing.trim())) {
    return existing.trim();
  }
  const fresh = crypto.randomBytes(20).toString("hex");
  await saveSecret({
    name: "telegram_webhook_secret",
    label: "Secret Webhook Telegram (BotFather)",
    value: fresh,
  });
  return fresh;
}

export const Route = createFileRoute("/api/admin/telegram")({
  server: {
    handlers: {
      /** GET : Consulter l'état du bot et du webhook */
      GET: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) {
          return jsonResponse({ error: auth.error }, auth.status);
        }

        const [info, bot, chatId, aiModel] = await Promise.all([
          getTelegramWebhookInfo().catch(() => ({ ok: false, result: undefined })),
          getTelegramBotMe().catch(() => ({ ok: false, result: undefined })),
          getSecret("telegram_chat_id").catch(() => null),
          getSelectedGeminiModel().catch(() => GEMINI_MODELS[0].id),
        ]);

        const baseUrl = resolvePublicBaseUrl(request);

        return jsonResponse({
          webhook: info.ok ? info.result ?? {} : {},
          defaultWebhookUrl: `${baseUrl}/api/telegram/webhook`,
          bot: bot.ok ? bot.result ?? null : null,
          paired: Boolean(chatId && chatId.trim()),
          aiModel,
          aiModels: GEMINI_MODELS,
        });
      },

      /** POST : Tester la connexion, générer un code d'appairage ou vérifier l'appairage */
      POST: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) {
          return jsonResponse({ error: auth.error }, auth.status);
        }

        const body = (await request.json().catch(() => ({}))) as { action?: string; model?: string };

        if (body.action === "set_ai_model") {
          if (!body.model?.trim()) {
            return jsonResponse({ error: "Veuillez sélectionner un modèle Gemini." }, 400);
          }
          await setSelectedGeminiModel(body.model);
          return jsonResponse({ success: true, model: body.model.trim(), message: `Modèle IA mis à jour : ${body.model.trim()}` });
        }

        if (body.action === "generate_pairing") {
          const token = await getSecret("telegram_bot_token");
          if (!token || !token.trim()) {
            return jsonResponse({ error: "Enregistrez d'abord votre jeton BotFather." }, 400);
          }

          const code = `LN-${Math.floor(100000 + Math.random() * 900000)}`;
          const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

          await supabaseAdmin
            .from("app_settings")
            .upsert({ key: PAIRING_SETTING_KEY, value: { code, expiresAt } as never }, { onConflict: "key" });

          const webhookSecret = await ensureValidWebhookSecret();
          await setTelegramCommands().catch(() => {});
          const bot = await getTelegramBotMe().catch(() => ({ ok: false, result: undefined }));

          const baseUrl = resolvePublicBaseUrl(request);
          let webhookAutoConfigured = false;
          if (baseUrl.startsWith("https://")) {
            const wh = await setTelegramWebhook(`${baseUrl}/api/telegram/webhook`, webhookSecret);
            webhookAutoConfigured = wh.ok;
          }

          return jsonResponse({
            success: true,
            code,
            expiresAt,
            botUsername: bot.ok ? bot.result?.username : undefined,
            webhookAutoConfigured,
          });
        }

        if (body.action === "check_pairing") {
          const existingChatId = await getSecret("telegram_chat_id");
          if (existingChatId && existingChatId.trim()) {
            return jsonResponse({
              paired: true,
              message: "Bot Telegram déjà appairé et connecté !",
            });
          }

          const updates = await getTelegramUpdates();
          if (updates.ok && Array.isArray(updates.result)) {
            for (const u of updates.result) {
              const chatId = u.message?.chat?.id ? String(u.message.chat.id) : undefined;
              const text = u.message?.text;
              if (chatId && text) {
                const matched = await tryCompletePairing(chatId, text);
                if (matched) {
                  const nowPaired = await getSecret("telegram_chat_id");
                  if (nowPaired && nowPaired.trim()) {
                    return jsonResponse({
                      paired: true,
                      message: "Code détecté dans Telegram ! Votre bot est maintenant connecté.",
                    });
                  }
                }
              }
            }
          }

          return jsonResponse({
            paired: false,
            message: "Code non encore reçu. Collez le code dans votre chat Telegram puis réessayez.",
          });
        }

        const res = await testTelegramNotification();
        if (!res.ok) {
          return jsonResponse({ error: res.error || "Échec de l'envoi Telegram" }, 400);
        }

        return jsonResponse({ success: true, message: "Notification Telegram envoyée avec succès !" });
      },

      /** PUT : Enregistrer le webhook et les commandes auprès de Telegram */
      PUT: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) {
          return jsonResponse({ error: auth.error }, auth.status);
        }

        const body = (await request.json().catch(() => ({}))) as { webhookUrl?: string };
        const baseUrl = resolvePublicBaseUrl(request);
        const targetUrl = body.webhookUrl?.trim() || `${baseUrl}/api/telegram/webhook`;

        if (!targetUrl.startsWith("https://")) {
          return jsonResponse(
            {
              error:
                "Telegram exige une URL HTTPS publique (ex: https://votre-domaine.com/api/telegram/webhook). Vérifiez VITE_SITE_URL ou saisissez votre domaine HTTPS.",
            },
            400,
          );
        }

        const secretToken = await ensureValidWebhookSecret();

        const [res] = await Promise.all([
          setTelegramWebhook(targetUrl, secretToken),
          setTelegramCommands().catch(() => {}),
        ]);

        if (!res.ok) {
          return jsonResponse({ error: res.description || "Échec de l'enregistrement du webhook" }, 400);
        }

        return jsonResponse({
          success: true,
          webhookUrl: targetUrl,
          message: `Webhook et commandes Telegram activés sur ${targetUrl}`,
        });
      },
    },
  },
});
