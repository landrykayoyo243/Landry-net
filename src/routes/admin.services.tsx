import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDelete, EmptyState, ListLoading, LoadError, PageHeader } from "@/components/admin/ui";
import { SortableList } from "@/components/admin/SortableList";
import { DEFAULT_SERVICES, type ServiceIconKey, type ServiceItem } from "@/config/modules";
import { SITE_SETTINGS_KEYS } from "@/lib/site-modules.queries";
import { readAdminSetting, saveAdminSetting } from "@/lib/admin-settings";

export const Route = createFileRoute("/admin/services")({
  component: AdminServicesPage,
});

const iconOptions: Array<{ value: ServiceIconKey; label: string }> = [
  { value: "network", label: "Réseaux" },
  { value: "shield", label: "Cybersécurité" },
  { value: "code", label: "Développement Web" },
  { value: "server", label: "Systèmes & Serveurs" },
  { value: "wrench", label: "Support & Maintenance" },
  { value: "globe", label: "Cloud & Infrastructure" },
];

function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function AdminServicesPage() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["admin", SITE_SETTINGS_KEYS.services],
    queryFn: () => readAdminSetting<ServiceItem[]>(SITE_SETTINGS_KEYS.services, DEFAULT_SERVICES),
  });

  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [deliverablesText, setDeliverablesText] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ServiceItem | null>(null);

  const saveMutation = useMutation({
    mutationFn: async (next: ServiceItem[]) => {
      const normalized = next.map((item, idx) => ({ ...item, sort_order: idx }));
      await saveAdminSetting(SITE_SETTINGS_KEYS.services, normalized);
      return normalized;
    },
    onSuccess: (normalized) => {
      qc.setQueryData(["admin", SITE_SETTINGS_KEYS.services], normalized);
      qc.invalidateQueries({ queryKey: ["public", SITE_SETTINGS_KEYS.services] });
      toast.success("Services mis à jour.");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Erreur d'enregistrement."),
  });

  const items = query.data ?? [];

  const openNew = () => {
    setIsNew(true);
    setDeliverablesText("");
    setEditing({
      id: `srv-${Date.now()}`,
      slug: "",
      tag: "Service",
      title: "",
      description: "",
      deliverables: [],
      icon: "network",
      ctaLabel: "Demander un devis",
      published: true,
      sort_order: items.length,
    });
  };

  const openEdit = (item: ServiceItem) => {
    setIsNew(false);
    setDeliverablesText(item.deliverables.join("\n"));
    setEditing({ ...item });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) {
      toast.error("Le titre du service est requis.");
      return;
    }
    const clean: ServiceItem = {
      ...editing,
      title: editing.title.trim(),
      slug: editing.slug.trim() || slugify(editing.title),
      tag: editing.tag.trim() || "Service",
      description: editing.description.trim(),
      deliverables: deliverablesText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
      ctaLabel: editing.ctaLabel.trim() || "Demander un devis",
    };
    const next = isNew
      ? [...items, clean]
      : items.map((s) => (s.id === clean.id ? clean : s));
    saveMutation.mutate(next, { onSuccess: () => setEditing(null) });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Services"
        text="Gérez les offres affichées sur l'accueil et la page dédiée /services."
        action={
          <Button type="button" size="sm" onClick={openNew} className="gap-1.5">
            <Plus size={15} /> Nouveau service
          </Button>
        }
      />

      {query.isPending ? (
        <ListLoading />
      ) : query.isError ? (
        <LoadError onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="Aucun service" text="Ajoutez votre premier service." action={<Button onClick={openNew}>Ajouter</Button>} />
      ) : (
        <div className="space-y-3">
          <SortableList
            items={items}
            onReorder={(next) => saveMutation.mutate(next)}
            render={(service, handle) => (
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs">
                <div className="flex items-center gap-3 min-w-0">
                  {handle}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm text-foreground truncate">{service.title}</p>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">{service.tag}</span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{service.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Switch
                    checked={service.published}
                    onCheckedChange={(checked) =>
                      saveMutation.mutate(items.map((s) => (s.id === service.id ? { ...s, published: checked } : s)))
                    }
                  />
                  <Button type="button" variant="ghost" size="icon" onClick={() => openEdit(service)} aria-label="Modifier">
                    <Pencil size={15} />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" onClick={() => setDeleteTarget(service)} className="text-destructive" aria-label="Supprimer">
                    <Trash2 size={15} />
                  </Button>
                </div>
              </div>
            )}
          />
        </div>
      )}

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{isNew ? "Nouveau service" : "Modifier le service"}</DialogTitle>
            </DialogHeader>
            {editing && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Titre</Label>
                    <Input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} required />
                  </div>
                  <div className="space-y-1">
                    <Label>Étiquette (Tag)</Label>
                    <Input value={editing.tag} onChange={(e) => setEditing({ ...editing, tag: e.target.value })} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Icône</Label>
                    <select
                      value={editing.icon}
                      onChange={(e) => setEditing({ ...editing, icon: e.target.value as ServiceIconKey })}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      {iconOptions.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>Texte du bouton CTA</Label>
                    <Input value={editing.ctaLabel} onChange={(e) => setEditing({ ...editing, ctaLabel: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Description</Label>
                  <Textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Livrables inclus (1 par ligne)</Label>
                  <Textarea rows={4} value={deliverablesText} onChange={(e) => setDeliverablesText(e.target.value)} placeholder="Audit complet&#10;Déploiement sécurisé&#10;Support 30 jours" />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Annuler</Button>
              <Button type="submit" disabled={saveMutation.isPending}>Enregistrer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        label={deleteTarget?.title ?? ""}
        busy={saveMutation.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          saveMutation.mutate(items.filter((s) => s.id !== deleteTarget.id), {
            onSuccess: () => setDeleteTarget(null),
          });
        }}
      />
    </div>
  );
}
