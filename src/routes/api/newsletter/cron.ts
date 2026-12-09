import { createFileRoute } from "@tanstack/react-router";
import { processDueScheduledNewsletters } from "@/lib/newsletter.server";
import { jsonResponse } from "@/lib/server-auth";

export const Route = createFileRoute("/api/newsletter/cron")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const expectedSecret = process.env["CRON_SECRET"]?.trim();
        if (expectedSecret) {
          const authHeader = request.headers.get("authorization") || "";
          const urlSecret = new URL(request.url).searchParams.get("secret") || "";
          if (authHeader !== `Bearer ${expectedSecret}` && urlSecret !== expectedSecret) {
            return jsonResponse({ error: "Non autorisé." }, 401);
          }
        }

        const origin = new URL(request.url).origin;
        const result = await processDueScheduledNewsletters(origin);
        return jsonResponse({ success: true, ...result });
      },
    },
  },
});
