import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { verifyAdminRequest, jsonResponse } from "@/lib/server-auth";
import {
  cancelScheduledNewsletter,
  deleteScheduledNewsletter,
  deleteSubscriber,
  generateNewsletterWithAi,
  listCampaigns,
  listScheduledNewsletters,
  listSubscribers,
  processDueScheduledNewsletters,
  scheduleNewsletter,
  sendNewsletterCampaign,
  updateScheduledNewsletter,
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
  z.object({
    action: z.literal("schedule_campaign"),
    subject: z.string().trim().min(1, "Le sujet est requis").max(200),
    html: z.string().trim().min(1, "Le contenu est requis"),
    scheduledAt: z.string().trim().min(1, "La date est requise"),
    recurrence: z.enum(["once", "weekly", "monthly"]).default("once"),
  }),
  z.object({
    action: z.literal("cancel_schedule"),
    id: z.string().trim().min(1),
  }),
  z.object({
    action: z.literal("update_schedule"),
    id: z.string().trim().min(1),
    subject: z.string().trim().min(1).max(200).optional(),
    scheduledAt: z.string().trim().min(1).optional(),
    recurrence: z.enum(["once", "weekly", "monthly"]).optional(),
  }),
  z.object({
    action: z.literal("delete_schedule"),
    id: z.string().trim().min(1),
  }),
]);

export const Route = createFileRoute("/api/admin/newsletter")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await verifyAdminRequest(request);
        if (!auth.authorized) return jsonResponse({ error: auth.error }, auth.status);

        const origin = new URL(request.url).origin;
        await processDueScheduledNewsletters(origin).catch(() => {});

        const [subscribers, campaigns, scheduled] = await Promise.all([
          listSubscribers(),
          listCampaigns(),
          listScheduledNewsletters(),
        ]);
        return jsonResponse({ subscribers, campaigns, scheduled });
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

          if (parsed.data.action === "schedule_campaign") {
            const item = await scheduleNewsletter({
              subject: parsed.data.subject,
              html: parsed.data.html,
              scheduledAt: parsed.data.scheduledAt,
              recurrence: parsed.data.recurrence,
            });
            return jsonResponse({
              success: true,
              scheduled: item,
              message: `Newsletter programmée pour le ${new Date(item.scheduled_at).toLocaleString("fr-FR")}.`,
            });
          }

          if (parsed.data.action === "cancel_schedule") {
            await cancelScheduledNewsletter(parsed.data.id);
            return jsonResponse({ success: true, message: "Programmation annulée." });
          }

          if (parsed.data.action === "update_schedule") {
            const updated = await updateScheduledNewsletter({
              id: parsed.data.id,
              subject: parsed.data.subject,
              scheduledAt: parsed.data.scheduledAt,
              recurrence: parsed.data.recurrence,
            });
            return jsonResponse({
              success: true,
              scheduled: updated,
              message: "Programmation mise à jour.",
            });
          }

          if (parsed.data.action === "delete_schedule") {
            await deleteScheduledNewsletter(parsed.data.id);
            return jsonResponse({ success: true, message: "Programmation supprimée." });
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
