import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { generateGeminiContent, parseGeminiJson } from "./gemini.server";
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

  let matchedEmail: string | undefined;
  let found = false;
  const now = new Date().toISOString();

  const updatedList = list.map((s) => {
    const subEmail = s.email.trim().toLowerCase();
    const isMatch = (token && s.token === token) || (email && subEmail === email);
    if (!isMatch) return s;
    found = true;
    matchedEmail = matchedEmail || subEmail;
    return {
      ...s,
      email: subEmail,
      status: params.status,
      unsubscribed_at: params.status === "unsubscribed" ? now : null,
    };
  });

  if (!found) {
    return { found: false };
  }

  await writeSettingList(NEWSLETTER_SUBSCRIBERS_KEY, updatedList);
  return { found: true, email: matchedEmail, status: params.status };
}

export async function generateNewsletterWithAi(topic: string): Promise<{ subject: string; html: string }> {
  const raw = await generateGeminiContent({
    systemInstruction:
      "Tu es Landry Kayoyo (fondateur de Landry Net, administrateur systèmes, réseaux, cybersécurité et développeur web à Lubumbashi). Tu écris directement à tes abonnés à la première personne (« je », « chez Landry Net ») avec un ton humain, chaleureux, concret et naturel. Évite absolument les clichés d'IA (« À l'heure où... », « Dans un monde en constante évolution... », « enjeu stratégique majeur », « paysage numérique actuel »). Réponds uniquement en JSON valide.",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Rédige une newsletter authentique, claire et utile en français sur le sujet : "${topic}".
Commence le corps HTML par une salutation personnalisée utilisant exactement la variable @user (ex : <p>Bonjour @user,</p>).
Écris comme si tu parlais directement à un client ou un collègue : phrases simples, conseils pratiques issus du terrain, sans blabla robotique.
N'ajoute PAS de signature à la fin (la signature Landry Net est ajoutée automatiquement).
Retourne STRICTEMENT ce JSON :
{
  "subject": "Objet naturel et accrocheur (max 70 caractères)",
  "html": "<p>Bonjour @user,</p><p>Introduction directe...</p><h2>Point clé</h2><p>...</p>"
}`,
          },
        ],
      },
    ],
    temperature: 0.65,
    maxOutputTokens: 2600,
    responseMimeType: "application/json",
  });

  const parsed = parseGeminiJson<{ subject?: string; html?: string }>(raw);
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
    { label: "LinkedIn", href: profile.linkedin },
    { label: "Facebook", href: profile.facebook },
    { label: "YouTube", href: profile.youtube },
    { label: "Site web", href: SITE_URL || profile.website },
  ]
    .filter((s) => Boolean(s.href))
    .map(
      (s) =>
        `<a href="${s.href}" target="_blank" rel="noreferrer" style="display:inline-block;margin:0 8px;color:#2563eb;font-size:13px;font-weight:600;text-decoration:none;">${s.label}</a>`,
    )
    .join('<span style="color:#cbd5e1;">•</span>');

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

  const rawSubscribers = await listSubscribers();
  const seenEmails = new Set<string>();
  const subscribers = rawSubscribers.filter((s) => {
    if (s.status !== "active") return false;
    const key = s.email.trim().toLowerCase();
    if (seenEmails.has(key)) return false;
    seenEmails.add(key);
    return true;
  });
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
      headers: {
        "List-Unsubscribe": `<${unsubUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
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

export type NewsletterRecurrence = "once" | "weekly" | "monthly";

export interface ScheduledNewsletter {
  id: string;
  subject: string;
  html: string;
  scheduled_at: string;
  recurrence: NewsletterRecurrence;
  status: "scheduled" | "sent" | "cancelled";
  created_at: string;
  last_sent_at?: string | null;
}

const NEWSLETTER_SCHEDULED_KEY = "newsletter_scheduled";

export async function listScheduledNewsletters(): Promise<ScheduledNewsletter[]> {
  return readSettingList<ScheduledNewsletter>(NEWSLETTER_SCHEDULED_KEY);
}

export async function scheduleNewsletter(params: {
  subject: string;
  html: string;
  scheduledAt: string;
  recurrence: NewsletterRecurrence;
}): Promise<ScheduledNewsletter> {
  const date = new Date(params.scheduledAt);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Date de programmation invalide.");
  }

  const item: ScheduledNewsletter = {
    id: crypto.randomUUID(),
    subject: params.subject.trim(),
    html: params.html.trim(),
    scheduled_at: date.toISOString(),
    recurrence: params.recurrence,
    status: "scheduled",
    created_at: new Date().toISOString(),
  };

  const existing = await listScheduledNewsletters();
  await writeSettingList(NEWSLETTER_SCHEDULED_KEY, [item, ...existing].slice(0, 50));
  return item;
}

export async function cancelScheduledNewsletter(id: string): Promise<void> {
  const list = await listScheduledNewsletters();
  const updated = list.map((item) =>
    item.id === id && item.status === "scheduled" ? { ...item, status: "cancelled" as const } : item,
  );
  await writeSettingList(NEWSLETTER_SCHEDULED_KEY, updated);
}

export async function updateScheduledNewsletter(params: {
  id: string;
  subject?: string | undefined;
  html?: string | undefined;
  scheduledAt?: string | undefined;
  recurrence?: NewsletterRecurrence | undefined;
  status?: "scheduled" | "sent" | "cancelled" | undefined;
}): Promise<ScheduledNewsletter> {
  const list = await listScheduledNewsletters();
  const index = list.findIndex((item) => item.id === params.id);
  if (index < 0) {
    throw new Error("Programmation introuvable.");
  }

  const current = list[index]!;
  let nextScheduledAt = current.scheduled_at;
  if (params.scheduledAt) {
    const parsed = new Date(params.scheduledAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error("Date de programmation invalide.");
    }
    nextScheduledAt = parsed.toISOString();
  }

  const updatedItem: ScheduledNewsletter = {
    ...current,
    subject: params.subject?.trim() || current.subject,
    html: params.html?.trim() || current.html,
    scheduled_at: nextScheduledAt,
    recurrence: params.recurrence ?? current.recurrence,
    status: params.status ?? current.status,
  };

  const nextList = [...list];
  nextList[index] = updatedItem;
  await writeSettingList(NEWSLETTER_SCHEDULED_KEY, nextList);
  return updatedItem;
}

export async function deleteScheduledNewsletter(id: string): Promise<void> {
  const list = await listScheduledNewsletters();
  await writeSettingList(
    NEWSLETTER_SCHEDULED_KEY,
    list.filter((item) => item.id !== id),
  );
}

function advanceDate(isoDate: string, recurrence: NewsletterRecurrence): string {
  const d = new Date(isoDate);
  if (recurrence === "weekly") {
    d.setDate(d.getDate() + 7);
  } else if (recurrence === "monthly") {
    d.setMonth(d.getMonth() + 1);
  }
  return d.toISOString();
}

export async function processDueScheduledNewsletters(origin?: string): Promise<{ processed: number; sentTotal: number }> {
  const list = await listScheduledNewsletters();
  const nowMs = Date.now();
  let processed = 0;
  let sentTotal = 0;
  let changed = false;

  const updated = [...list];
  for (let i = 0; i < updated.length; i += 1) {
    const item = updated[i]!;
    if (item.status !== "scheduled") continue;
    const dueMs = new Date(item.scheduled_at).getTime();
    if (Number.isNaN(dueMs) || dueMs > nowMs) continue;

    try {
      const res = await sendNewsletterCampaign({
        subject: item.subject,
        html: item.html,
        origin,
      });
      processed += 1;
      sentTotal += res.sentCount;
      changed = true;

      const sentAt = new Date().toISOString();
      if (item.recurrence === "once") {
        updated[i] = { ...item, status: "sent", last_sent_at: sentAt };
      } else {
        updated[i] = {
          ...item,
          scheduled_at: advanceDate(item.scheduled_at, item.recurrence),
          last_sent_at: sentAt,
        };
      }
    } catch (err) {
      console.error("[newsletter cron] Erreur envoi programmé:", item.id, err);
    }
  }

  if (changed) {
    await writeSettingList(NEWSLETTER_SCHEDULED_KEY, updated);
  }

  return { processed, sentTotal };
}
