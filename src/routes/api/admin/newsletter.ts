import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { verifyAdminRequest, jsonResponse } from "@/lib/server-auth";
import {
  deleteSubscriber,
  generateNewsletterWithAi,
  listCampaigns,
  listSubscribers,
  sendNewsletterCampaign,
} from "@/lib/newsletter.server";

const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generate_ai"),
    topic: z.string().trim().min(3, "Précisez un sujet (3 caractères min.)").max(500),
  }),
  z.object({
    action: z.literal("send_test"),
    subject: z.string().trim().min(1, "Le sujet est requis").max(200),
    html: z.string().trim().min(1, "Le contenu est requis"),
    testEmail: z.string().trim().email("Email de test invalide"),
  }),
  z.object({
    action: z.literal("send_campaign"),
    subject: z.string().trim().min(1, "Le sujet est requis").max(200),
    html: z.string().trim().min(1, "Le contenu est requis"),
  }),
]);

export const Route = createFileRoute("/api/admin/newsletter")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) return jsonResponse({ error: auth.error }, auth.status);

        const [subscribers, campaigns] = await Promise.all([listSubscribers(), listCampaigns()]);
        return jsonResponse({ subscribers, campaigns });
      },

      POST: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) return jsonResponse({ error: auth.error }, auth.status);

        const body = await request.json().catch(() => null);
        const parsed = postSchema.safeParse(body);
        if (!parsed.success) {
          return jsonResponse({ error: parsed.error.issues[0]?.message || "Requête invalide." }, 400);
        }

        try {
          if (parsed.data.action === "generate_ai") {
            const generated = await generateNewsletterWithAi(parsed.data.topic);
            return jsonResponse({ success: true, ...generated });
          }

          const origin = new URL(request.url).origin;
          if (parsed.data.action === "send_test") {
            await sendNewsletterCampaign({
              subject: parsed.data.subject,
              html: parsed.data.html,
              testEmail: parsed.data.testEmail,
              origin,
            });
            return jsonResponse({ success: true, message: `Email de test envoyé à ${parsed.data.testEmail}.` });
          }

          const result = await sendNewsletterCampaign({
            subject: parsed.data.subject,
            html: parsed.data.html,
            origin,
          });
          return jsonResponse({
            success: true,
            sentCount: result.sentCount,
            campaign: result.campaign,
            message: `Newsletter envoyée avec succès à ${result.sentCount} abonné(s).`,
          });
        } catch (err) {
          return jsonResponse(
            { error: err instanceof Error ? err.message : "Erreur lors de l'opération newsletter." },
            400,
          );
        }
      },

      DELETE: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) return jsonResponse({ error: auth.error }, auth.status);

        const body = (await request.json().catch(() => ({}))) as { id?: string };
        if (!body.id) return jsonResponse({ error: "Identifiant manquant." }, 400);

        await deleteSubscriber(body.id);
        return jsonResponse({ success: true });
      },
    },
  },
});
