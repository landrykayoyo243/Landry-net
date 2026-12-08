import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { updateSubscriptionStatus } from "@/lib/newsletter.server";
import { jsonResponse } from "@/lib/server-auth";

const schema = z.object({
  token: z.string().trim().optional(),
  email: z.string().trim().email("Adresse email invalide").optional(),
  action: z.enum(["unsubscribe", "resubscribe"]).default("unsubscribe"),
});

export const Route = createFileRoute("/api/newsletter/unsubscribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json().catch(() => null);
        const parsed = schema.safeParse(body);
        if (!parsed.success || (!parsed.data.token && !parsed.data.email)) {
          return jsonResponse({ error: "Veuillez fournir un identifiant ou une adresse email valide." }, 400);
        }

        const targetStatus = parsed.data.action === "resubscribe" ? "active" : "unsubscribed";
        const res = await updateSubscriptionStatus({
          token: parsed.data.token,
          email: parsed.data.email,
          status: targetStatus,
        });

        if (!res.found) {
          return jsonResponse({ error: "Aucun abonnement trouvé pour cette adresse." }, 404);
        }

        return jsonResponse({
          success: true,
          email: res.email,
          status: res.status,
          message:
            res.status === "unsubscribed"
              ? "Vous avez bien été désabonné de la newsletter Landry Net."
              : "Votre abonnement a été réactivé avec succès.",
        });
      },
    },
  },
});
