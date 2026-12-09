import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Send,
  Sparkles,
  Webhook,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/admin/ui";
import { adminApi, type AdminSecretMeta } from "@/lib/admin-api-client";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/siteConfig";

export const Route = createFileRoute("/admin/telegram")({
  component: AdminTelegramPage,
});

async function getAuthHeaders(): Promise<HeadersInit> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Session expirée.");
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

function AdminTelegramPage() {
  const [secrets, setSecrets] = useState<AdminSecretMeta[]>([]);
  const [loading, setLoading] = useState(true);

  const [tokenInput, setTokenInput] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [savingToken, setSavingToken] = useState(false);

  const [aiKeyInput, setAiKeyInput] = useState("");
  const [showAiKey, setShowAiKey] = useState(false);
  const [savingAiKey, setSavingAiKey] = useState(false);
  const [aiModel, setAiModel] = useState("gemini-3.5-flash-lite");
  const [customAiModel, setCustomAiModel] = useState("");
  const [aiModels, setAiModels] = useState<Array<{ id: string; label: string }>>([
    { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Recommandé · Rapide & économique)" },
    { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite" },
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
    { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
  ]);
  const [savingModel, setSavingModel] = useState(false);

  // Appairage par code
  const [generatingCode, setGeneratingCode] = useState(false);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [botUsername, setBotUsername] = useState<string | null>(null);
  const [checkingPairing, setCheckingPairing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Test & Webhook
  const [testing, setTesting] = useState(false);
  const [activating, setActivating] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState(`${SITE_URL}/api/telegram/webhook`);
  const [webhookInfo, setWebhookInfo] = useState<{
    url?: string;
    pending_update_count?: number;
    last_error_message?: string;
  } | null>(null);

  const loadAll = async () => {
    try {
      setLoading(true);
      const list = await adminApi.listSecrets();
      setSecrets(list);
      const hasToken = list.some((s) => s.name === "telegram_bot_token" && s.is_configured);
      if (hasToken) {
        const headers = await getAuthHeaders();
        const res = await fetch("/api/admin/telegram", { headers });
        const json = await res.json().catch(() => ({}));
        if (json.webhook) {
          setWebhookInfo(json.webhook);
          if (json.webhook.url) setWebhookUrl(json.webhook.url);
          else if (json.defaultWebhookUrl) setWebhookUrl(json.defaultWebhookUrl);
        } else if (json.defaultWebhookUrl) {
          setWebhookUrl(json.defaultWebhookUrl);
        }
        if (json.bot?.username) {
          setBotUsername(json.bot.username);
        }
        if (json.aiModel) {
          const knownModel = Array.isArray(json.aiModels)
            ? json.aiModels.some((m: { id: string }) => m.id === json.aiModel)
            : false;
          setAiModel(knownModel ? json.aiModel : "custom");
          if (!knownModel) setCustomAiModel(json.aiModel);
        }
        if (Array.isArray(json.aiModels) && json.aiModels.length > 0) setAiModels(json.aiModels);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const tokenMeta = secrets.find((s) => s.name === "telegram_bot_token");
  const chatIdMeta = secrets.find((s) => s.name === "telegram_chat_id");
  const aiKeyMeta = secrets.find((s) => s.name === "ai_api_key");

  const hasToken = Boolean(tokenMeta?.is_configured);
  const isPaired = Boolean(chatIdMeta?.is_configured);
  const hasAiKey = Boolean(aiKeyMeta?.is_configured);

  const handleSaveToken = async (e: FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return toast.error("Saisissez votre jeton BotFather.");
    try {
      setSavingToken(true);
      await adminApi.saveSecret({
        name: "telegram_bot_token",
        label: "Jeton du bot Telegram",
        value: tokenInput.trim(),
      });
      setTokenInput("");
      toast.success("Jeton BotFather enregistré !");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur d'enregistrement.");
    } finally {
      setSavingToken(false);
    }
  };

  const handleSaveAiKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!aiKeyInput.trim()) return toast.error("Saisissez votre clé API Gemini.");
    try {
      setSavingAiKey(true);
      await adminApi.saveSecret({
        name: "ai_api_key",
        label: "Clé API IA (Gemini)",
        value: aiKeyInput.trim(),
      });
      setAiKeyInput("");
      toast.success("Clé API Gemini enregistrée !");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur d'enregistrement.");
    } finally {
      setSavingAiKey(false);
    }
  };

  const handleSaveModel = async (nextModel: string) => {
    try {
      setAiModel(nextModel);
      if (nextModel === "custom") return;
      setSavingModel(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/telegram", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "set_ai_model", model: nextModel }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Impossible de changer le modèle.");
      toast.success(json.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur.");
    } finally {
      setSavingModel(false);
    }
  };

  const handleSaveCustomModel = async (e: FormEvent) => {
    e.preventDefault();
    const model = customAiModel.trim();
    if (!model) return toast.error("Saisissez l’identifiant du modèle personnalisé.");
    if (!/^[-a-zA-Z0-9._]{3,128}$/.test(model)) {
      return toast.error("Identifiant invalide. Exemple : gemini-3.5-flash-lite");
    }
    await handleSaveModel(model);
  };

  const handleGenerateCode = async () => {
    try {
      setGeneratingCode(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/telegram", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "generate_pairing" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Impossible de générer le code.");
      setPairingCode(json.code);
      if (json.botUsername) setBotUsername(json.botUsername);
      toast.success("Code généré ! Collez-le dans votre chat Telegram.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur.");
    } finally {
      setGeneratingCode(false);
    }
  };

  const handleCheckPairing = async () => {
    try {
      setCheckingPairing(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/telegram", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "check_pairing" }),
      });
      const json = await res.json();
      if (json.paired) {
        setPairingCode(null);
        toast.success(json.message);
        await loadAll();
      } else {
        toast.info(json.message);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de vérification.");
    } finally {
      setCheckingPairing(false);
    }
  };

  const handleCopyCode = async () => {
    if (!pairingCode) return;
    await navigator.clipboard.writeText(pairingCode);
    setCopied(true);
    toast.success("Code copié ! Collez-le dans Telegram.");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTest = async () => {
    try {
      setTesting(true);
      const res = await adminApi.testTelegram();
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Échec du test.");
    } finally {
      setTesting(false);
    }
  };

  const handleActivateWebhook = async () => {
    try {
      setActivating(true);
      const res = await adminApi.setTelegramWebhook(webhookUrl.trim() || undefined);
      toast.success(res.message);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Impossible d'activer le webhook.");
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Telegram & BotFather"
        text="Configurez votre jeton, générez un code et collez-le dans Telegram : votre assistant se configure automatiquement."
        action={
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!hasToken || !isPaired || testing}
            onClick={handleTest}
            className="gap-1.5"
          >
            <Send size={14} />
            {testing ? "Envoi..." : "Tester l'envoi"}
          </Button>
        }
      />

      {/* Étape 1 : Jeton BotFather + Clé Gemini */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound size={17} className="text-primary" />
            1. Jeton BotFather &amp; Clé IA
          </CardTitle>
          <CardDescription>
            Renseignez votre jeton BotFather (et votre clé Gemini pour la rédaction IA). Tout le reste est automatique.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSaveToken} className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="tg-token" className="text-sm font-semibold">
                Jeton BotFather {botUsername ? `(@${botUsername})` : ""}
              </Label>
              {loading ? (
                <span className="text-xs text-muted-foreground">…</span>
              ) : hasToken ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={12} /> Configuré (••••{tokenMeta?.last4})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <XCircle size={12} /> Requis
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="tg-token"
                  type={showToken ? "text" : "password"}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder={hasToken ? "Nouveau jeton pour remplacer..." : "123456789:ABCdefGHIjkl..."}
                  className="pr-9 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showToken ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <Button type="submit" size="sm" disabled={savingToken}>
                {savingToken ? "..." : "Enregistrer"}
              </Button>
            </div>
          </form>

          <form onSubmit={handleSaveAiKey} className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="ai-key" className="flex items-center gap-1.5 text-sm font-semibold">
                <Sparkles size={14} className="text-primary" /> Clé API Gemini (IA rédactionnelle)
              </Label>
              {loading ? (
                <span className="text-xs text-muted-foreground">…</span>
              ) : hasAiKey ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={12} /> Configurée (••••{aiKeyMeta?.last4})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <XCircle size={12} /> Non configurée
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="ai-key"
                  type={showAiKey ? "text" : "password"}
                  value={aiKeyInput}
                  onChange={(e) => setAiKeyInput(e.target.value)}
                  placeholder={hasAiKey ? "Nouvelle clé pour remplacer..." : "AIzaSy..."}
                  className="pr-9 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowAiKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showAiKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <Button type="submit" size="sm" disabled={savingAiKey}>
                {savingAiKey ? "..." : "Enregistrer"}
              </Button>
            </div>
          </form>

          <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-2">
            <Label htmlFor="ai-model-select" className="text-sm font-semibold">
              Modèle Gemini utilisé
            </Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                id="ai-model-select"
                value={aiModel}
                disabled={savingModel}
                onChange={(e) => void handleSaveModel(e.target.value)}
                className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                {aiModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
                <option value="custom">Modèle personnalisé…</option>
              </select>
              {aiModel === "custom" && (
                <form onSubmit={(e) => void handleSaveCustomModel(e)} className="flex gap-2 sm:min-w-[420px]">
                  <Input
                    value={customAiModel}
                    onChange={(e) => setCustomAiModel(e.target.value)}
                    placeholder="gemini-3.5-flash-lite"
                    className="h-9 flex-1 font-mono text-xs"
                  />
                  <Button type="submit" size="sm" disabled={savingModel || !customAiModel.trim()}>
                    Enregistrer
                  </Button>
                </form>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Étape 2 : Appairage automatique en 1 code */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bot size={17} className="text-primary" />
                2. Connexion automatique avec votre chat Telegram
              </CardTitle>
              <CardDescription>
                Générez un code unique et collez-le dans Telegram : votre Chat ID et vos commandes s&apos;activent tout seuls.
              </CardDescription>
            </div>
            {isPaired ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={13} /> Chat lié (••••{chatIdMeta?.last4})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                En attente de liaison
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              disabled={!hasToken || generatingCode}
              onClick={handleGenerateCode}
              className="gap-1.5 bg-gradient-primary"
            >
              <RefreshCw size={14} className={generatingCode ? "animate-spin" : ""} />
              {pairingCode ? "Générer un nouveau code" : isPaired ? "Re-lier un autre chat" : "Générer un code de liaison"}
            </Button>

            {botUsername && (
              <Button asChild type="button" variant="outline" size="sm" className="gap-1.5">
                <a href={`https://t.me/${botUsername}`} target="_blank" rel="noreferrer">
                  Ouvrir @{botUsername} <ExternalLink size={13} />
                </a>
              </Button>
            )}
          </div>

          {pairingCode && (
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5 space-y-3">
              <p className="text-xs font-medium text-foreground">
                Copiez ce code et envoyez-le simplement dans votre conversation Telegram avec le bot :
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <code className="rounded-xl border border-primary/20 bg-card px-4 py-2 font-mono text-lg font-bold tracking-widest text-primary">
                  {pairingCode}
                </code>
                <Button type="button" variant="outline" size="sm" onClick={handleCopyCode} className="gap-1.5">
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Copié" : "Copier le code"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={checkingPairing}
                  onClick={handleCheckPairing}
                  className="gap-1.5"
                >
                  {checkingPairing ? "Vérification..." : "J'ai collé le code — Vérifier"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Étape 3 : Webhook production & Commandes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Webhook size={17} className="text-primary" />
            3. Webhook HTTPS &amp; Commandes disponibles
          </CardTitle>
          <CardDescription>
            En production (HTTPS), activez le webhook pour que l&apos;assistant réponde instantanément 24h/24.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://votre-domaine.com/api/telegram/webhook"
              className="font-mono text-xs"
            />
            <Button type="button" variant="outline" disabled={!hasToken || activating} onClick={handleActivateWebhook}>
              {activating ? "Activation..." : "Activer le webhook"}
            </Button>
          </div>

          {webhookInfo?.url && (
            <p className="text-xs text-muted-foreground">
              URL active : <code className="font-mono text-foreground">{webhookInfo.url}</code>
              {webhookInfo.last_error_message ? (
                <span className="ml-2 text-destructive">({webhookInfo.last_error_message})</span>
              ) : null}
            </p>
          )}

          <div className="grid gap-2.5 pt-2 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-border p-3">
              <code className="font-mono font-semibold text-primary">/article &lt;sujet&gt;</code>
              <p className="mt-1 text-muted-foreground">Rédige un article complet et propose brouillon ou publication.</p>
            </div>
            <div className="rounded-xl border border-border p-3">
              <code className="font-mono font-semibold text-primary">/projet &lt;sujet&gt;</code>
              <p className="mt-1 text-muted-foreground">Rédige une étude de cas / réalisation structurée.</p>
            </div>
            <div className="rounded-xl border border-border p-3">
              <code className="font-mono font-semibold text-primary">/newsletter &lt;sujet&gt;</code>
              <p className="mt-1 text-muted-foreground">Rédige et envoie une newsletter avec signature Landry Net.</p>
            </div>
            <div className="rounded-xl border border-border p-3">
              <code className="font-mono font-semibold text-primary">/stats · /messages · /services</code>
              <p className="mt-1 text-muted-foreground">Consulte les chiffres, devis reçus et services actifs.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
