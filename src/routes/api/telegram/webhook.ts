import { createFileRoute } from "@tanstack/react-router";
import { getSecret } from "@/lib/secrets.server";
import { handleTelegramUpdate, type TelegramUpdate } from "@/lib/telegram-assistant.server";
import { jsonResponse } from "@/lib/server-auth";

export const Route = createFileRoute("/api/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expectedSecret = await getSecret("telegram_webhook_secret");
        if (expectedSecret && expectedSecret.trim()) {
          const incomingSecret = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
          if (incomingSecret !== expectedSecret.trim()) {
            return jsonResponse({ error: "Unauthorized webhook token" }, 401);
          }
        }

        const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
        if (!update || typeof update !== "object") {
          return jsonResponse({ error: "Invalid update payload" }, 400);
        }

        await handleTelegramUpdate(update);
        return jsonResponse({ ok: true });
      },
    },
  },
});
