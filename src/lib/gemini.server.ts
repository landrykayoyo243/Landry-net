import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getSecret } from "./secrets.server";

export interface GeminiContentPart {
  text: string;
}

export interface GeminiMessage {
  role: "user" | "model";
  parts: GeminiContentPart[];
}

export const GEMINI_MODEL_KEY = "ai_gemini_model";
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export const GEMINI_MODELS = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Recommandé · Rapide & économique)" },
  { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite" },
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
  { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
] as const;

export async function getSelectedGeminiModel(): Promise<string> {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", GEMINI_MODEL_KEY)
    .maybeSingle();
  if (typeof data?.value === "string" && data.value.trim()) {
    return data.value.trim();
  }
  return DEFAULT_GEMINI_MODEL;
}

export async function setSelectedGeminiModel(model: string): Promise<void> {
  const clean = model.trim();
  if (!clean) throw new Error("Modèle Gemini invalide.");
  const { error } = await supabaseAdmin
    .from("app_settings")
    .upsert({ key: GEMINI_MODEL_KEY, value: clean as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

export async function generateGeminiContent(params: {
  contents: GeminiMessage[];
  systemInstruction: string;
  temperature?: number;
  maxOutputTokens?: number;
}): Promise<string> {
  const apiKey = await getSecret("ai_api_key");
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Clé API Gemini (ai_api_key) non configurée dans Telegram & Bot.");
  }

  const preferred = await getSelectedGeminiModel();
  const candidates = Array.from(
    new Set([preferred, ...GEMINI_MODELS.map((m) => m.id)]),
  );

  let lastError = "Erreur inconnue avec l'API Gemini.";

  for (const model of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: params.systemInstruction }] },
        contents: params.contents,
        generationConfig: {
          temperature: params.temperature ?? 0.6,
          maxOutputTokens: params.maxOutputTokens ?? 2200,
        },
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string; status?: string };
    };

    if (res.ok) {
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return text;
      lastError = "Réponse vide du modèle IA.";
      continue;
    }

    lastError = data.error?.message || `Erreur Gemini HTTP ${res.status}`;
    const isModelUnavailable =
      res.status === 404 ||
      /no longer available|not found|not supported/i.test(lastError);
    if (!isModelUnavailable) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}
