import { createFileRoute } from "@tanstack/react-router";
import { verifyAdminRequest, jsonResponse } from "@/lib/server-auth";
import {
  getTelegramWebhookInfo,
  setTelegramWebhook,
  testTelegramNotification,
} from "@/lib/telegram.server";
import { getSecret } from "@/lib/secrets.server";

export const Route = createFileRoute("/api/admin/telegram")({
  server: {
    handlers: {
      /** GET : Consulter l'état du webhook BotFather */
      GET: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) {
          return jsonResponse({ error: auth.error }, auth.status);
        }
        const info = await getTelegramWebhookInfo();
        if (!info.ok) {
          return jsonResponse({ error: info.description || "Impossible de lire getWebhookInfo" }, 400);
        }
        return jsonResponse({ webhook: info.result ?? {} });
      },

      /** POST : Tester l'envoi d'une notification Telegram */
      POST: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) {
          return jsonResponse({ error: auth.error }, auth.status);
        }

        const res = await testTelegramNotification();
        if (!res.ok) {
          return jsonResponse({ error: res.error || "Échec de l'envoi Telegram" }, 400);
        }

        return jsonResponse({ success: true, message: "Notification Telegram envoyée avec succès !" });
      },

      /** PUT : Enregistrer l'URL du webhook auprès de Telegram (BotFather) */
      PUT: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) {
          return jsonResponse({ error: auth.error }, auth.status);
        }

        const body = (await request.json().catch(() => ({}))) as { webhookUrl?: string };
        const origin = new URL(request.url).origin;
        const targetUrl = body.webhookUrl?.trim() || `${origin}/api/telegram/webhook`;

        const secretToken = await getSecret("telegram_webhook_secret");
        const res = await setTelegramWebhook(targetUrl, secretToken);
        if (!res.ok) {
          return jsonResponse({ error: res.description || "Échec de l'enregistrement du webhook" }, 400);
        }

        return jsonResponse({
          success: true,
          webhookUrl: targetUrl,
          message: `Webhook Telegram activé sur ${targetUrl}`,
        });
      },
    },
  },
});
