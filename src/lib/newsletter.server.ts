import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { generateGeminiContent } from "./gemini.server";
import { BLOG_SIGNATURE_HTML } from "@/components/LandrySignature";
import { SITE_URL } from "./siteConfig";
import { profile } from "@/content/portfolio";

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
  const raw = await generateGeminiContent({
    systemInstruction:
      "Tu es l'assistant éditorial de Landry Net (administration systèmes, réseaux, cybersécurité et développement web). Réponds uniquement en JSON valide sans balises markdown.",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Rédige une newsletter professionnelle, claire et utile en français sur le sujet : "${topic}".
Commence le corps HTML par une salutation personnalisée utilisant exactement la variable @user (ex : <p>Bonjour @user,</p>).
N'ajoute PAS de signature à la fin (la signature Landry Net est ajoutée automatiquement).
Retourne STRICTEMENT ce JSON :
{
  "subject": "Objet accrocheur et professionnel (max 70 caractères)",
  "html": "<p>Bonjour @user,</p><p>Introduction...</p><h2>Point clé</h2><p>...</p>"
}`,
          },
        ],
      },
    ],
    temperature: 0.65,
    maxOutputTokens: 1600,
  });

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

export function personalizeNewsletterText(
  input: string,
  recipient: { name?: string | undefined; email: string },
): string {
  const displayName = recipient.name?.trim() || "cher abonné";
  return input
    .replace(/@user\b/gi, displayName)
    .replace(/@prenom\b/gi, displayName)
    .replace(/\{\{\s*prenom\s*\}\}/gi, displayName)
    .replace(/@email\b/gi, recipient.email);
}

export function buildNewsletterEmailHtml(bodyHtml: string, unsubscribeUrl: string): string {
  const socialLinks = [
    {
      label: "LinkedIn",
      href: profile.linkedin,
      svg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>`,
    },
    {
      label: "GitHub",
      href: profile.github,
      svg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z"/></svg>`,
    },
    {
      label: "YouTube",
      href: profile.youtube,
      svg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`,
    },
    {
      label: "Facebook",
      href: profile.facebook,
      svg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02z"/></svg>`,
    },
    {
      label: "X",
      href: profile.x,
      svg: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
    },
  ]
    .filter((s) => Boolean(s.href))
    .map(
      (s) =>
        `<a href="${s.href}" target="_blank" rel="noreferrer" title="${s.label}" aria-label="${s.label}" style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;margin:0 4px;border:1px solid #e2e8f0;border-radius:999px;color:#334155;text-decoration:none;background-color:#f8fafc;vertical-align:middle;">${s.svg}</a>`,
    )
    .join("");

  return `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:28px 14px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <div style="max-width:680px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:20px;padding:36px 32px;">
      <div style="border-bottom:2px solid #2563eb;padding-bottom:14px;margin-bottom:26px;">
        <span style="font-size:18px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#0f172a;">
          <span style="color:#2563eb;">Landry</span> Net
        </span>
      </div>

      <div style="font-size:15px;line-height:1.8;color:#334155;">
        ${bodyHtml}
      </div>

      ${BLOG_SIGNATURE_HTML}

      <div style="margin-top:28px;padding-top:20px;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#64748b;">
        <div style="margin-bottom:14px;">
          ${socialLinks}
        </div>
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
    const personalizedSubject = personalizeNewsletterText(params.subject, {
      name: "Landry",
      email: params.testEmail,
    });
    const personalizedHtml = personalizeNewsletterText(params.html, {
      name: "Landry",
      email: params.testEmail,
    });
    await transporter.sendMail({
      from: `"Landry Net" <${from}>`,
      to: params.testEmail,
      subject: `[TEST] ${personalizedSubject}`,
      html: buildNewsletterEmailHtml(personalizedHtml, unsubUrl),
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
    const personalizedSubject = personalizeNewsletterText(params.subject, {
      name: sub.name,
      email: sub.email,
    });
    const personalizedHtml = personalizeNewsletterText(params.html, {
      name: sub.name,
      email: sub.email,
    });
    await transporter.sendMail({
      from: `"Landry Net" <${from}>`,
      to: sub.name ? `"${sub.name}" <${sub.email}>` : sub.email,
      subject: personalizedSubject,
      html: buildNewsletterEmailHtml(personalizedHtml, unsubUrl),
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
