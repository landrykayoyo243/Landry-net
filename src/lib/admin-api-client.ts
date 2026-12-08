import { supabase } from "@/integrations/supabase/client";

async function getAuthHeaders(): Promise<HeadersInit> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error("Session administrateur absente ou expirée.");
  }
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

export interface AdminSecretMeta {
  name: string;
  label: string;
  last4: string;
  updated_at: string | null;
  is_configured: boolean;
  key_version: number;
}

export interface AdminAuditEntry {
  id: string;
  created_at: string;
  user_email: string | null;
  action: string;
  target: string;
  result: "success" | "failure";
  details: Record<string, unknown>;
  approx_country: string;
  approx_device: string;
  ip_masked: string;
}

export interface AuditLogResponse {
  logs: AdminAuditEntry[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export const adminApi = {
  /** Récupérer la liste des secrets (métadonnées uniquement) */
  async listSecrets(): Promise<AdminSecretMeta[]> {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/secrets", { headers });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Impossible de charger les secrets.");
    return json.secrets as AdminSecretMeta[];
  },

  /** Ajouter ou remplacer un secret chiffré */
  async saveSecret(data: { name: string; label: string; value: string }): Promise<{ last4: string }> {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/secrets", {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Impossible d'enregistrer le secret.");
    return json as { last4: string };
  },

  /** Supprimer un secret */
  async deleteSecret(name: string): Promise<void> {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/secrets", {
      method: "DELETE",
      headers,
      body: JSON.stringify({ name }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Impossible de supprimer le secret.");
  },

  /** Tester le déchiffrement d'un secret */
  async testSecret(name: string): Promise<{ ok: boolean; message: string; last4?: string }> {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/secrets", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ name }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Échec du test de déchiffrement.");
    return json;
  },

  /** Effectuer la rotation de la clé maître */
  async rotateMasterKey(oldKey: string, newKey: string): Promise<{ count: number; message: string }> {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/secrets", {
      method: "PUT",
      headers,
      body: JSON.stringify({ oldKey, newKey }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Échec de la rotation de clé.");
    return json;
  },

  /** Récupérer les journaux d'audit avec filtres */
  async listAuditLogs(params: {
    page?: number;
    limit?: number;
    action?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<AuditLogResponse> {
    const headers = await getAuthHeaders();
    const search = new URLSearchParams();
    if (params.page) search.set("page", String(params.page));
    if (params.limit) search.set("limit", String(params.limit));
    if (params.action && params.action !== "all") search.set("action", params.action);
    if (params.dateFrom) search.set("dateFrom", params.dateFrom);
    if (params.dateTo) search.set("dateTo", params.dateTo);

    const res = await fetch(`/api/admin/audit?${search.toString()}`, { headers });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Impossible de charger le journal d'audit.");
    return json as AuditLogResponse;
  },

  /** Tester l'envoi d'une notification Telegram */
  async testTelegram(): Promise<{ success: boolean; message: string }> {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/telegram", {
      method: "POST",
      headers,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Échec du test Telegram.");
    return json;
  },

  /** Consulter l'état du webhook BotFather */
  async getTelegramWebhook(): Promise<{ url?: string; pending_update_count?: number; last_error_message?: string }> {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/telegram", { headers });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Impossible de vérifier le webhook Telegram.");
    return json.webhook ?? {};
  },

  /** Activer/mettre à jour le webhook BotFather */
  async setTelegramWebhook(webhookUrl?: string): Promise<{ success: boolean; webhookUrl: string; message: string }> {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/telegram", {
      method: "PUT",
      headers,
      body: JSON.stringify({ webhookUrl }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Impossible d'activer le webhook Telegram.");
    return json;
  },
};


