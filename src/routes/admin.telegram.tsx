import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Bot, CheckCircle2, Eye, EyeOff, KeyRound, RefreshCw, Send, ShieldCheck, Webhook, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/admin/ui";
import { adminApi, type AdminSecretMeta } from "@/lib/admin-api-client";

export const Route = createFileRoute("/admin/telegram")({
  component: AdminTelegramPage,
});

const TELEGRAM_KEYS = [
  {
    name: "telegram_bot_token",
    label: "Jeton du bot BotFather (Token)",
    placeholder: "123456789:ABCdefGHIjklMNOpqr...",
    hint: "Obtenu via @BotFather sur Telegram (/newbot).",
  },
  {
    name: "telegram_chat_id",
    label: "Chat ID autorisé(s)",
    placeholder: "123456789 (ou plusieurs séparés par des virgules)",
    hint: "Seuls ces identifiants peuvent recevoir les alertes et piloter l'assistant.",
  },
  {
    name: "telegram_webhook_secret",
    label: "Secret Webhook (optionnel mais recommandé)",
    placeholder: "chaine-secrete-aleatoire",
    hint: "Vérifié automatiquement via X-Telegram-Bot-Api-Secret-Token.",
  },
  {
    name: "ai_api_key",
    label: "Clé API Gemini (pour l'assistant IA)",
    placeholder: "AIzaSy...",
    hint: "Utilisée par l'assistant Telegram pour /brouillon et les réponses libres.",
  },
] as const;

function AdminTelegramPage() {
  const [secrets, setSecrets] = useState<AdminSecretMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const [testing, setTesting] = useState(false);
  const [activating, setActivating] = useState(false);
  const [checkingWebhook, setCheckingWebhook] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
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
        const info = await adminApi.getTelegramWebhook().catch(() => null);
        if (info) {
          setWebhookInfo(info);
          if (info.url && !webhookUrl) setWebhookUrl(info.url);
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Impossible de charger la configuration Telegram.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const getMeta = (name: string) => secrets.find((s) => s.name === name);
  const hasBotToken = Boolean(getMeta("telegram_bot_token")?.is_configured);
  const hasChatId = Boolean(getMeta("telegram_chat_id")?.is_configured);
  const readyForSend = hasBotToken && hasChatId;

  const handleSaveKey = async (e: FormEvent, name: string, label: string) => {
    e.preventDefault();
    const val = (inputs[name] ?? "").trim();
    if (!val) {
      toast.error("Veuillez saisir une valeur.");
      return;
    }
    try {
      setSavingKey(name);
      await adminApi.saveSecret({ name, label, value: val });
      setInputs((prev) => ({ ...prev, [name]: "" }));
      toast.success(`${label} enregistré.`);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'enregistrement.");
    } finally {
      setSavingKey(null);
    }
  };

  const handleTest = async () => {
    try {
      setTesting(true);
      const res = await adminApi.testTelegram();
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Échec du test de connexion.");
    } finally {
      setTesting(false);
    }
  };

  const handleCheckWebhook = async () => {
    try {
      setCheckingWebhook(true);
      const info = await adminApi.getTelegramWebhook();
      setWebhookInfo(info);
      toast.success("Statut du webhook actualisé.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Impossible de vérifier le webhook.");
    } finally {
      setCheckingWebhook(false);
    }
  };

  const handleActivateWebhook = async () => {
    try {
      setActivating(true);
      const res = await adminApi.setTelegramWebhook(webhookUrl.trim() || undefined);
      toast.success(res.message);
      await handleCheckWebhook();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Impossible d'activer le webhook.");
    } finally {
      setActivating(false);
    }
  };

  const defaultWebhookPlaceholder =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/telegram/webhook`
      : "https://votre-domaine.com/api/telegram/webhook";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Telegram & BotFather"
        text="Configurez proprement votre bot Telegram, testez la connexion et activez le webhook de l'assistant."
        action={
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!readyForSend || testing}
            onClick={handleTest}
            className="gap-1.5"
          >
            <Send size={14} />
            {testing ? "Envoi..." : "Tester la connexion"}
          </Button>
        }
      />

      {/* 1. Identifiants BotFather */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound size={17} className="text-primary" />
            1. Identifiants BotFather & Clé IA
          </CardTitle>
          <CardDescription>
            Stockés chiffrés dans le coffre-fort serveur. Laissez vide pour conserver la valeur actuelle.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {TELEGRAM_KEYS.map((item) => {
            const meta = getMeta(item.name);
            const configured = Boolean(meta?.is_configured);
            const show = Boolean(visible[item.name]);
            return (
              <form
                key={item.name}
                onSubmit={(e) => handleSaveKey(e, item.name, item.label)}
                className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor={`tg-${item.name}`} className="text-sm font-semibold">
                    {item.label}
                  </Label>
                  {loading ? (
                    <span className="text-xs text-muted-foreground">Vérification...</span>
                  ) : configured ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={12} /> Configuré (••••{meta?.last4})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                      <XCircle size={12} /> Non configuré
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{item.hint}</p>
                <div className="flex gap-2 pt-1">
                  <div className="relative flex-1">
                    <Input
                      id={`tg-${item.name}`}
                      type={show ? "text" : "password"}
                      value={inputs[item.name] ?? ""}
                      onChange={(e) => setInputs((prev) => ({ ...prev, [item.name]: e.target.value }))}
                      placeholder={configured ? "Nouvelle valeur pour remplacer..." : item.placeholder}
                      className="pr-9 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setVisible((prev) => ({ ...prev, [item.name]: !prev[item.name] }))}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label="Afficher ou masquer"
                    >
                      {show ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <Button type="submit" size="sm" disabled={savingKey === item.name}>
                    {savingKey === item.name ? "Enregistrement..." : "Enregistrer"}
                  </Button>
                </div>
              </form>
            );
          })}
        </CardContent>
      </Card>

      {/* 2. Webhook BotFather */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Webhook size={17} className="text-primary" />
                2. Connexion Webhook (Bidirectionnel)
              </CardTitle>
              <CardDescription>
                Relie votre bot BotFather à <code className="font-mono">/api/telegram/webhook</code> (nécessite une URL publique HTTPS en production).
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!hasBotToken || checkingWebhook}
              onClick={handleCheckWebhook}
              className="gap-1.5"
            >
              <RefreshCw size={14} className={checkingWebhook ? "animate-spin" : ""} />
              Statut
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder={defaultWebhookPlaceholder}
              className="font-mono text-xs"
            />
            <Button
              type="button"
              disabled={!hasBotToken || activating}
              onClick={handleActivateWebhook}
              className="shrink-0"
            >
              {activating ? "Activation..." : "Activer le webhook"}
            </Button>
          </div>

          {webhookInfo && (
            <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs space-y-1.5">
              <p className="flex items-center gap-2">
                <ShieldCheck size={14} className="text-primary" />
                <span className="font-semibold">URL enregistrée :</span>
                <code className="font-mono">{webhookInfo.url || "Aucun webhook actif"}</code>
              </p>
              {typeof webhookInfo.pending_update_count === "number" && (
                <p className="text-muted-foreground">
                  Messages en file d'attente : <strong>{webhookInfo.pending_update_count}</strong>
                </p>
              )}
              {webhookInfo.last_error_message && (
                <p className="text-destructive">
                  Dernière erreur Telegram : {webhookInfo.last_error_message}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Commandes disponibles */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot size={17} className="text-primary" />
            3. Commandes de l'assistant sur Telegram
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-xl border border-border p-3">
            <code className="font-mono font-semibold text-primary">/stats</code>
            <p className="mt-1 text-muted-foreground">Résumé des réalisations, articles et messages non lus.</p>
          </div>
          <div className="rounded-xl border border-border p-3">
            <code className="font-mono font-semibold text-primary">/messages</code>
            <p className="mt-1 text-muted-foreground">Affiche les 5 dernières demandes de contact / devis.</p>
          </div>
          <div className="rounded-xl border border-border p-3">
            <code className="font-mono font-semibold text-primary">/brouillon &lt;sujet&gt;</code>
            <p className="mt-1 text-muted-foreground">Génère un article et demande confirmation via bouton inline.</p>
          </div>
          <div className="rounded-xl border border-border p-3">
            <span className="font-semibold text-primary">Message libre</span>
            <p className="mt-1 text-muted-foreground">Discussion directe avec l'assistant IA Gemini (réservé à votre Chat ID).</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
