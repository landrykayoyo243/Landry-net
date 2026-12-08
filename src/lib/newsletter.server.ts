import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getSecret } from "./secrets.server";
import { BLOG_SIGNATURE_HTML } from "@/components/LandrySignature";
import { SITE_URL } from "./siteConfig";

export const NEWSLETTER_SUBSCRIBERS_KEY = "newsletter_subscribers";
export const NEWSLETTER_CAMPAIGNS_KEY = "newsletter_campaigns";

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name?: string;
  status: "active" | "unsubscribed";
  token: string;
  created_at: string;
  unsubscribed_at?: string | null;
}

export interface NewsletterCampaign {
  id: string;
  subject: string;
  html: string;
  sent_count: number;
  created_at: string;
}

async function readSettingList<T>(key: string): Promise<T[]> {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  return Array.isArray(data?.value) ? (data.value as T[]) : [];
}

async function writeSettingList<T>(key: string, items: T[]): Promise<void> {
  const { error } = await supabaseAdmin
    .from("app_settings")
    .upsert({ key, value: items as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

export async function listSubscribers(): Promise<NewsletterSubscriber[]> {
  const list = await readSettingList<NewsletterSubscriber>(NEWSLETTER_SUBSCRIBERS_KEY);
  return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function listCampaigns(): Promise<NewsletterCampaign[]> {
  const list = await readSettingList<NewsletterCampaign>(NEWSLETTER_CAMPAIGNS_KEY);
  return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function subscribeEmail(emailRaw: string, nameRaw?: string): Promise<{ subscriber: NewsletterSubscriber; alreadyActive: boolean }> {
  const email = emailRaw.trim().toLowerCase();
  const name = nameRaw?.trim() || undefined;
  const list = await readSettingList<NewsletterSubscriber>(NEWSLETTER_SUBSCRIBERS_KEY);
  const existingIndex = list.findIndex((s) => s.email === email);

  if (existingIndex >= 0) {
    const existing = list[existingIndex]!;
    if (existing.status === "active") {
      return { subscriber: existing, alreadyActive: true };
    }
    const updated: NewsletterSubscriber = {
      ...existing,
      status: "active",
      unsubscribed_at: null,
      ...(name ? { name } : {}),
    };
    list[existingIndex] = updated;
    await writeSettingList(NEWSLETTER_SUBSCRIBERS_KEY, list);
    return { subscriber: updated, alreadyActive: false };
  }

  const created: NewsletterSubscriber = {
    id: crypto.randomUUID(),
    email,
    ...(name ? { name } : {}),
    status: "active",
    token: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  await writeSettingList(NEWSLETTER_SUBSCRIBERS_KEY, [created, ...list]);
  return { subscriber: created, alreadyActive: false };
}

export async function deleteSubscriber(id: string): Promise<void> {
  const list = await readSettingList<NewsletterSubscriber>(NEWSLETTER_SUBSCRIBERS_KEY);
  await writeSettingList(
    NEWSLETTER_SUBSCRIBERS_KEY,
    list.filter((s) => s.id !== id),
  );
}

export async function updateSubscriptionStatus(params: {
  token?: string | undefined;
  email?: string | undefined;
  status: "active" | "unsubscribed";
}): Promise<{ found: boolean; email?: string; status?: "active" | "unsubscribed" }> {
  const list = await readSettingList<NewsletterSubscriber>(NEWSLETTER_SUBSCRIBERS_KEY);
  const token = params.token?.trim();
  const email = params.email?.trim().toLowerCase();

  const index = list.findIndex((s) => (token && s.token === token) || (email && s.email === email));
  if (index < 0) {
    return { found: false };
  }

  const current = list[index]!;
  list[index] = {
    ...current,
    status: params.status,
    unsubscribed_at: params.status === "unsubscribed" ? new Date().toISOString() : null,
  };
  await writeSettingList(NEWSLETTER_SUBSCRIBERS_KEY, list);
  return { found: true, email: current.email, status: params.status };
}

export async function generateNewsletterWithAi(topic: string): Promise<{ subject: string; html: string }> {
  const apiKey = await getSecret("ai_api_key");
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Clé API Gemini (ai_api_key) non configurée dans Telegram & Bot ou Paramètres.");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: "Tu es l'assistant éditorial de Landry Net (administration systèmes, réseaux, cybersécurité et développement web). Réponds uniquement en JSON valide sans balises markdown.",
          },
        ],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Rédige une newsletter professionnelle, claire et utile en français sur le sujet : "${topic}".
N'ajoute PAS de signature à la fin (la signature Landry Net est ajoutée automatiquement).
Retourne STRICTEMENT ce JSON :
{
  "subject": "Objet accrocheur et professionnel (max 70 caractères)",
  "html": "<p>Introduction...</p><h2>Point clé</h2><p>...</p>"
}`,
            },
          ],
        },
      ],
      generationConfig: { temperature: 0.65, maxOutputTokens: 1600 },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    throw new Error(data.error?.message || `Erreur Gemini HTTP ${res.status}`);
  }

  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  const parsed = JSON.parse(cleaned) as { subject?: string; html?: string };
  if (!parsed.subject || !parsed.html) {
    throw new Error("Réponse IA incomplète.");
  }

  return {
    subject: parsed.subject.trim(),
    html: parsed.html.trim(),
  };
}

export function buildNewsletterEmailHtml(bodyHtml: string, unsubscribeUrl: string): string {
  return `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:24px 12px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <div style="max-width:620px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:18px;padding:32px;">
      <div style="border-bottom:2px solid #2563eb;padding-bottom:14px;margin-bottom:24px;">
        <span style="font-size:18px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#0f172a;">
          <span style="color:#2563eb;">Landry</span> Net
        </span>
      </div>

      <div style="font-size:15px;line-height:1.75;color:#334155;">
        ${bodyHtml}
      </div>

      ${BLOG_SIGNATURE_HTML}

      <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#64748b;">
        <p style="margin:0 0 6px 0;">Vous recevez cet email car vous êtes inscrit à la newsletter Landry Net.</p>
        <p style="margin:0;">
          <a href="${unsubscribeUrl}" style="color:#2563eb;text-decoration:underline;">Se désabonner en un clic</a>
        </p>
      </div>
    </div>
  </body>
</html>`;
}

function getSmtpTransporter() {
  const host = process.env["SMTP_HOST"] || "smtp.gmail.com";
  const port = Number(process.env["SMTP_PORT"] || 465);
  const secure = process.env["SMTP_SECURE"] !== "false";
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASSWORD"];
  const from = process.env["SMTP_FROM"] || user;

  if (!user || !pass || !from) {
    throw new Error("Configuration SMTP manquante sur le serveur (SMTP_USER / SMTP_PASSWORD).");
  }

  return {
    from,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    }),
  };
}

export async function sendNewsletterCampaign(params: {
  subject: string;
  html: string;
  testEmail?: string | undefined;
  origin?: string | undefined;
}): Promise<{ sentCount: number; campaign?: NewsletterCampaign }> {
  const baseUrl = (params.origin || SITE_URL).replace(/\/+$/, "");
  const { from, transporter } = getSmtpTransporter();

  if (params.testEmail) {
    const unsubUrl = `${baseUrl}/desabonnement?email=${encodeURIComponent(params.testEmail)}`;
    await transporter.sendMail({
      from: `"Landry Net" <${from}>`,
      to: params.testEmail,
      subject: `[TEST] ${params.subject}`,
      html: buildNewsletterEmailHtml(params.html, unsubUrl),
    });
    return { sentCount: 1 };
  }

  const subscribers = (await listSubscribers()).filter((s) => s.status === "active");
  if (subscribers.length === 0) {
    throw new Error("Aucun abonné actif à qui envoyer cette newsletter.");
  }

  let sentCount = 0;
  for (const sub of subscribers) {
    const unsubUrl = `${baseUrl}/desabonnement?token=${encodeURIComponent(sub.token)}`;
    await transporter.sendMail({
      from: `"Landry Net" <${from}>`,
      to: sub.name ? `"${sub.name}" <${sub.email}>` : sub.email,
      subject: params.subject,
      html: buildNewsletterEmailHtml(params.html, unsubUrl),
    });
    sentCount += 1;
  }

  const campaign: NewsletterCampaign = {
    id: crypto.randomUUID(),
    subject: params.subject,
    html: params.html,
    sent_count: sentCount,
    created_at: new Date().toISOString(),
  };
  const existing = await listCampaigns();
  await writeSettingList(NEWSLETTER_CAMPAIGNS_KEY, [campaign, ...existing].slice(0, 50));

  return { sentCount, campaign };
}
