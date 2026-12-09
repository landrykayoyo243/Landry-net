import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import type { Editor } from "@tiptap/react";
import { CalendarClock, Download, Eye, Mail, Pencil, Send, Sparkles, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageHeader, ListLoading } from "@/components/admin/ui";
import { RichContentWorkspace } from "@/components/admin/RichContentWorkspace";
import type { EditorMode } from "@/components/admin/BloggerToolbar";
import { LandrySignature } from "@/components/LandrySignature";
import { supabase } from "@/integrations/supabase/client";
import { profile } from "@/content/portfolio";

export const Route = createFileRoute("/admin/newsletter")({
  component: AdminNewsletterPage,
});

interface Subscriber {
  id: string;
  email: string;
  name?: string;
  status: "active" | "unsubscribed";
  created_at: string;
}

interface Campaign {
  id: string;
  subject: string;
  html: string;
  sent_count: number;
  created_at: string;
}

interface ScheduledItem {
  id: string;
  subject: string;
  scheduled_at: string;
  recurrence: "once" | "weekly" | "monthly";
  status: "scheduled" | "sent" | "cancelled";
  last_sent_at?: string | null;
}

async function getAuthHeaders(): Promise<HeadersInit> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Session expirée.");
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

function AdminNewsletterPage() {
  const [loading, setLoading] = useState(true);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [scheduledList, setScheduledList] = useState<ScheduledItem[]>([]);

  // Programmation & automatisation
  const [scheduleAt, setScheduleAt] = useState("");
  const [recurrence, setRecurrence] = useState<"once" | "weekly" | "monthly">("once");
  const [scheduling, setScheduling] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ScheduledItem | null>(null);
  const [editScheduleSubject, setEditScheduleSubject] = useState("");
  const [editScheduleAt, setEditScheduleAt] = useState("");
  const [editScheduleRecurrence, setEditScheduleRecurrence] = useState<"once" | "weekly" | "monthly">("once");
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Éditeur de campagne
  const [aiTopic, setAiTopic] = useState("");
  const [generatingAi, setGeneratingAi] = useState(false);
  const [subject, setSubject] = useState("");
  const [htmlContent, setHtmlContent] = useState("<p>Bonjour,</p><p></p>");
  const [mode, setMode] = useState<EditorMode>("wysiwyg");
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);

  // Envoi & aperçu
  const [testEmail, setTestEmail] = useState(profile.email);
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingCampaign, setSendingCampaign] = useState(false);
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewName, setPreviewName] = useState("Landry");
  const [previewHtml, setPreviewHtml] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/newsletter", { headers });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de chargement.");
      setSubscribers(json.subscribers ?? []);
      setCampaigns(json.campaigns ?? []);
      setScheduledList(json.scheduled ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const activeSubscribers = subscribers.filter((s) => s.status === "active");

  const getCurrentHtml = () => {
    if (mode === "wysiwyg" && editorInstance) {
      return editorInstance.getHTML();
    }
    return htmlContent;
  };

  const personalizePreview = (input: string) => {
    const displayName = previewName.trim() || "cher abonné";
    const displayEmail = testEmail.trim() || profile.email;
    return input
      .replace(/@user\b/gi, displayName)
      .replace(/@prenom\b/gi, displayName)
      .replace(/\{\{\s*prenom\s*\}\}/gi, displayName)
      .replace(/@email\b/gi, displayEmail);
  };

  const handleOpenPreview = () => {
    setPreviewHtml(getCurrentHtml());
    setPreviewOpen(true);
  };

  const handleScheduleCampaign = async () => {
    const html = getCurrentHtml();
    if (!subject.trim() || !html.trim()) {
      toast.error("Renseignez le sujet et le contenu avant de programmer.");
      return;
    }
    if (!scheduleAt) {
      toast.error("Choisissez la date et l'heure d'envoi.");
      return;
    }
    try {
      setScheduling(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "schedule_campaign",
          subject,
          html,
          scheduledAt: new Date(scheduleAt).toISOString(),
          recurrence,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de programmation.");
      toast.success(json.message || "Newsletter programmée !");
      setScheduleAt("");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de programmation.");
    } finally {
      setScheduling(false);
    }
  };

  const handleCancelSchedule = async (id: string) => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "cancel_schedule", id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Impossible d'annuler.");
      toast.success("Programmation annulée.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur.");
    }
  };

  const toLocalDateTimeInput = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const openEditSchedule = (item: ScheduledItem) => {
    setEditingSchedule(item);
    setEditScheduleSubject(item.subject);
    setEditScheduleAt(toLocalDateTimeInput(item.scheduled_at));
    setEditScheduleRecurrence(item.recurrence);
  };

  const handleSaveSchedule = async () => {
    if (!editingSchedule) return;
    if (!editScheduleSubject.trim() || !editScheduleAt) {
      toast.error("Renseignez le sujet et la date.");
      return;
    }
    try {
      setSavingSchedule(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "update_schedule",
          id: editingSchedule.id,
          subject: editScheduleSubject.trim(),
          scheduledAt: new Date(editScheduleAt).toISOString(),
          recurrence: editScheduleRecurrence,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de mise à jour.");
      toast.success("Programmation mise à jour.");
      setEditingSchedule(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de mise à jour.");
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "delete_schedule", id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Impossible de supprimer.");
      toast.success("Programmation supprimée.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur.");
    }
  };

  const handleExportCsv = () => {
    if (subscribers.length === 0) {
      toast.error("Aucun abonné à exporter.");
      return;
    }
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const header = ["Prénom", "Email", "Statut", "Date d'inscription"].map(escapeCsv).join(",");
    const rows = subscribers.map((s) =>
      [
        s.name || "",
        s.email,
        s.status === "active" ? "Actif" : "Désabonné",
        new Date(s.created_at).toLocaleDateString("fr-FR"),
      ]
        .map(escapeCsv)
        .join(","),
    );
    const csv = `\uFEFF${[header, ...rows].join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `abonnes-newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`${subscribers.length} abonné(s) exporté(s) en CSV.`);
  };

  const handleGenerateAi = async (e: FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) {
      toast.error("Indiquez un sujet ou une idée pour générer la newsletter.");
      return;
    }
    try {
      setGeneratingAi(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "generate_ai", topic: aiTopic.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Échec de génération IA.");
      setSubject(json.subject || "");
      setHtmlContent(json.html || "");
      if (editorInstance && mode === "wysiwyg") {
        editorInstance.commands.setContent(json.html || "");
      }
      toast.success("Contenu généré par l'IA ! Relisez et ajustez si besoin.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur IA.");
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSendTest = async () => {
    const html = getCurrentHtml();
    if (!subject.trim() || !html.trim()) {
      toast.error("Renseignez un sujet et un contenu avant d'envoyer un test.");
      return;
    }
    try {
      setSendingTest(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "send_test",
          subject: subject.trim(),
          html,
          testEmail: testEmail.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Échec de l'envoi test.");
      toast.success(json.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur d'envoi test.");
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendCampaign = async () => {
    const html = getCurrentHtml();
    if (!subject.trim() || !html.trim()) {
      toast.error("Renseignez un sujet et un contenu.");
      return;
    }
    try {
      setSendingCampaign(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "send_campaign",
          subject: subject.trim(),
          html,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Échec de l'envoi.");
      toast.success(json.message);
      setConfirmSendOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur d'envoi.");
    } finally {
      setSendingCampaign(false);
    }
  };

  const handleDeleteSubscriber = async (id: string) => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/newsletter", {
        method: "DELETE",
        headers,
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error("Suppression impossible.");
      setSubscribers((prev) => prev.filter((s) => s.id !== id));
      toast.success("Abonné supprimé.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur.");
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Newsletter"
        text="Rédigez vos newsletters manuellement ou avec l'IA. La signature Landry Net et le lien de désabonnement sont ajoutés automatiquement à chaque envoi."
      />

      <Tabs defaultValue="compose" className="space-y-6">
        <TabsList>
          <TabsTrigger value="compose" className="gap-1.5">
            <Mail size={15} /> Rédiger &amp; Envoyer
          </TabsTrigger>
          <TabsTrigger value="subscribers" className="gap-1.5">
            <Users size={15} /> Abonnés ({activeSubscribers.length}) &amp; Historique
          </TabsTrigger>
        </TabsList>

        <TabsContent value="compose" className="space-y-6">
          {/* Génération IA optionnelle */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles size={16} className="text-primary" /> Rédaction assistée par IA (optionnel)
              </CardTitle>
              <CardDescription className="text-xs">
                Décrivez le thème de votre newsletter, l&apos;IA prépare le sujet et le contenu dans l&apos;éditeur ci-dessous.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerateAi} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="Ex : 5 bonnes pratiques pour sécuriser un réseau d'entreprise en 2026"
                  className="flex-1"
                />
                <Button type="submit" variant="outline" disabled={generatingAi} className="gap-1.5 shrink-0">
                  <Sparkles size={14} />
                  {generatingAi ? "Rédaction..." : "Générer avec l'IA"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Sujet + Éditeur modulaire + Signature */}
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="space-y-1.5">
                <Label htmlFor="nl-subject">Sujet de la newsletter</Label>
                <Input
                  id="nl-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Objet de votre email (ex : Bonjour @user, voici nos nouveautés)..."
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-muted/30 px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-foreground">Variables dynamiques :</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-full px-3 text-xs"
                  onClick={() => {
                    if (mode === "wysiwyg" && editorInstance) {
                      editorInstance.chain().focus().insertContent(" @user ").run();
                    } else {
                      setHtmlContent((prev) => `${prev} @user`);
                    }
                  }}
                >
                  + @user (Prénom)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-full px-3 text-xs"
                  onClick={() => {
                    if (mode === "wysiwyg" && editorInstance) {
                      editorInstance.chain().focus().insertContent(" @email ").run();
                    } else {
                      setHtmlContent((prev) => `${prev} @email`);
                    }
                  }}
                >
                  + @email
                </Button>
                <span className="text-muted-foreground">
                  Remplacé automatiquement par le prénom de chaque abonné (ou « cher abonné » si absent).
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-border min-h-[380px] flex flex-col">
                <RichContentWorkspace
                  htmlContent={htmlContent}
                  onChangeHtml={setHtmlContent}
                  mode={mode}
                  onModeChange={setMode}
                  editorInstance={editorInstance}
                  onEditorReady={setEditorInstance}
                  placeholder="Rédigez votre newsletter ici..."
                />
                <div className="border-t border-border/60 bg-muted/20 px-5 py-3 space-y-2">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Signature &amp; liens du footer ajoutés automatiquement à la fin de chaque message :
                  </p>
                  <LandrySignature size="sm" className="py-1" />
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs font-semibold text-primary">
                    <span>LinkedIn</span>
                    <span className="text-border">•</span>
                    <span>Facebook</span>
                    <span className="text-border">•</span>
                    <span>YouTube</span>
                    <span className="text-border">•</span>
                    <span>Site web</span>
                  </div>
                </div>
              </div>

              {/* Actions d'envoi */}
              <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 items-center gap-2 max-w-md">
                  <Input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="Email de test..."
                    className="h-9 text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={sendingTest}
                    onClick={handleSendTest}
                    className="shrink-0"
                  >
                    {sendingTest ? "Envoi..." : "Envoyer un test"}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleOpenPreview}
                    className="gap-1.5"
                  >
                    <Eye size={15} />
                    Aperçu email
                  </Button>
                  <Button
                    type="button"
                    disabled={activeSubscribers.length === 0 || sendingCampaign}
                    onClick={() => setConfirmSendOpen(true)}
                    className="gap-2 bg-gradient-primary"
                  >
                    <Send size={15} />
                    Envoyer à {activeSubscribers.length} abonné{activeSubscribers.length > 1 ? "s" : ""}
                  </Button>
                </div>
              </div>

              {/* Programmation & Automatisation */}
              <div className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <CalendarClock size={15} className="text-primary" />
                  Programmer ou automatiser cet envoi
                </div>
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <Input
                    type="datetime-local"
                    value={scheduleAt}
                    onChange={(e) => setScheduleAt(e.target.value)}
                    className="h-9 text-xs sm:max-w-[230px]"
                  />
                  <select
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as "once" | "weekly" | "monthly")}
                    className="h-9 rounded-md border border-input bg-background px-3 text-xs text-foreground"
                  >
                    <option value="once">Une seule fois</option>
                    <option value="weekly">Chaque semaine (automatique)</option>
                    <option value="monthly">Chaque mois (automatique)</option>
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={scheduling}
                    onClick={() => void handleScheduleCampaign()}
                    className="h-9 gap-1.5 shrink-0"
                  >
                    <CalendarClock size={14} />
                    {scheduling ? "Programmation..." : "Programmer l'envoi"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscribers" className="space-y-6">
          {loading ? (
            <ListLoading />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
                  <CardTitle className="text-base">Liste des abonnés ({subscribers.length})</CardTitle>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportCsv}
                    disabled={subscribers.length === 0}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <Download size={13} />
                    Export CSV
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2.5 max-h-96 overflow-y-auto">
                  {subscribers.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Aucun abonné pour le moment.</p>
                  ) : (
                    subscribers.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{sub.email}</p>
                          <p className="text-muted-foreground">
                            {sub.name ? `${sub.name} · ` : ""}
                            {new Date(sub.created_at).toLocaleDateString("fr-FR")}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              sub.status === "active"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {sub.status === "active" ? "Actif" : "Désabonné"}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => void handleDeleteSubscriber(sub.id)}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Campagnes envoyées ({campaigns.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 max-h-96 overflow-y-auto">
                  {campaigns.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Aucune campagne envoyée.</p>
                  ) : (
                    campaigns.map((c) => (
                      <div key={c.id} className="rounded-xl border border-border p-3 text-xs space-y-1">
                        <p className="font-semibold text-foreground">{c.subject}</p>
                        <p className="text-muted-foreground">
                          Envoyée à {c.sent_count} abonné(s) · {new Date(c.created_at).toLocaleDateString("fr-FR")}
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CalendarClock size={16} className="text-primary" />
                    Envois programmés &amp; automatisations ({scheduledList.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {scheduledList.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Aucune newsletter programmée pour le moment.</p>
                  ) : (
                    scheduledList.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-foreground">{item.subject}</p>
                          <p className="text-muted-foreground">
                            Prévu le {new Date(item.scheduled_at).toLocaleString("fr-FR")} ·{" "}
                            {item.recurrence === "weekly"
                              ? "Récurrence : Hebdomadaire"
                              : item.recurrence === "monthly"
                              ? "Récurrence : Mensuelle"
                              : "Envoi unique"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              item.status === "scheduled"
                                ? "bg-primary/10 text-primary"
                                : item.status === "sent"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {item.status === "scheduled"
                              ? "Programmé"
                              : item.status === "sent"
                              ? "Envoyé"
                              : "Annulé"}
                          </span>
                          {item.status === "scheduled" && (
                            <>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1 text-xs"
                                onClick={() => openEditSchedule(item)}
                              >
                                <Pencil size={12} />
                                Modifier
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs text-amber-600 dark:text-amber-400"
                                onClick={() => void handleCancelSchedule(item.id)}
                              >
                                Annuler
                              </Button>
                            </>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            title="Supprimer"
                            onClick={() => void handleDeleteSchedule(item.id)}
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(editingSchedule)} onOpenChange={(open) => !open && setEditingSchedule(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Modifier la programmation</DialogTitle>
            <DialogDescription>
              Ajustez le sujet, la date/heure d&apos;envoi ou la récurrence.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-sched-subject">Sujet</Label>
              <Input
                id="edit-sched-subject"
                value={editScheduleSubject}
                onChange={(e) => setEditScheduleSubject(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-sched-date">Date et heure d&apos;envoi</Label>
              <Input
                id="edit-sched-date"
                type="datetime-local"
                value={editScheduleAt}
                onChange={(e) => setEditScheduleAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-sched-rec">Fréquence</Label>
              <select
                id="edit-sched-rec"
                value={editScheduleRecurrence}
                onChange={(e) => setEditScheduleRecurrence(e.target.value as "once" | "weekly" | "monthly")}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              >
                <option value="once">Une seule fois</option>
                <option value="weekly">Chaque semaine (automatique)</option>
                <option value="monthly">Chaque mois (automatique)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditingSchedule(null)}>
                Annuler
              </Button>
              <Button type="button" onClick={() => void handleSaveSchedule()} disabled={savingSchedule}>
                {savingSchedule ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Aperçu de l&apos;email avant envoi</DialogTitle>
            <DialogDescription>
              Rendu personnalisé avec la signature Landry Net et les liens du footer.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/30 p-3 text-xs">
            <Label htmlFor="preview-name" className="shrink-0 font-semibold">
              Simuler @user :
            </Label>
            <Input
              id="preview-name"
              value={previewName}
              onChange={(e) => setPreviewName(e.target.value)}
              placeholder="Prénom de test..."
              className="h-8 max-w-xs text-xs"
            />
          </div>

          <div className="rounded-2xl border border-border bg-slate-50 p-4 sm:p-6 text-slate-800">
            <div className="mx-auto max-w-[680px] rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
              <div className="mb-5 border-b-2 border-blue-600 pb-3">
                <p className="text-xs font-medium text-slate-500">
                  Sujet :{" "}
                  <span className="font-semibold text-slate-900">
                    {personalizePreview(subject || "(Sans objet)")}
                  </span>
                </p>
                <p className="mt-2 text-lg font-extrabold uppercase tracking-wider text-slate-900">
                  <span className="text-blue-600">Landry</span> Net
                </p>
              </div>

              <div
                className="prose prose-sm max-w-none text-slate-700"
                dangerouslySetInnerHTML={{ __html: personalizePreview(previewHtml) }}
              />

              <div className="mt-6 border-t border-slate-200 pt-4 text-center">
                <LandrySignature size="sm" className="py-1" />
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-blue-600">
                  <span>LinkedIn</span>
                  <span className="text-slate-300">•</span>
                  <span>Facebook</span>
                  <span className="text-slate-300">•</span>
                  <span>YouTube</span>
                  <span className="text-slate-300">•</span>
                  <span>Site web</span>
                </div>
                <p className="mt-3 text-[11px] text-slate-500">
                  Vous recevez cet email car vous êtes inscrit à la newsletter Landry Net.
                </p>
                <p className="mt-1 text-[11px] text-blue-600 underline">Se désabonner en un clic</p>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmSendOpen} onOpenChange={setConfirmSendOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer l&apos;envoi de la newsletter ?</AlertDialogTitle>
            <AlertDialogDescription>
              Votre message « {subject} » sera envoyé à <strong>{activeSubscribers.length}</strong> abonné(s) actif(s), avec votre signature Landry Net et le lien de désabonnement.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleSendCampaign()} disabled={sendingCampaign}>
              {sendingCampaign ? "Envoi en cours..." : "Confirmer et envoyer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
