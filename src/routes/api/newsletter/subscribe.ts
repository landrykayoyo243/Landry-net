import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit.server";
import { subscribeEmail } from "@/lib/newsletter.server";
import { jsonResponse } from "@/lib/server-auth";

const subscribeSchema = z.object({
  email: z.string().trim().email("Adresse email invalide").max(255),
  name: z.string().trim().max(100).optional(),
});

export const Route = createFileRoute("/api/newsletter/subscribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ip = getClientIp(request);
        const limit = checkRateLimit(`newsletter_sub_${ip}`, { windowMs: 60_000, max: 10 });
        if (!limit.allowed) {
          return jsonResponse({ error: "Trop de tentatives. Réessayez dans une minute." }, 429);
        }

        const body = await request.json().catch(() => null);
        const parsed = subscribeSchema.safeParse(body);
        if (!parsed.success) {
          return jsonResponse({ error: parsed.error.issues[0]?.message || "Email invalide." }, 400);
        }

        try {
          const res = await subscribeEmail(parsed.data.email, parsed.data.name);
          return jsonResponse({
            success: true,
            alreadyActive: res.alreadyActive,
            message: res.alreadyActive
              ? "Vous êtes déjà inscrit à la newsletter !"
              : "Inscription confirmée ! Merci de votre confiance.",
          });
        } catch (err) {
          return jsonResponse(
            { error: err instanceof Error ? err.message : "Erreur lors de l'inscription." },
            500,
          );
        }
      },
    },
  },
});
