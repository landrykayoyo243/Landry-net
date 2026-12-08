import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Layers, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PageHeader, ListLoading, LoadError } from "@/components/admin/ui";
import { SortableList } from "@/components/admin/SortableList";
import { DEFAULT_HOME_SECTIONS, type HomeSectionConfig } from "@/config/modules";
import { SITE_SETTINGS_KEYS } from "@/lib/site-modules.queries";
import { readAdminSetting, saveAdminSetting } from "@/lib/admin-settings";

export const Route = createFileRoute("/admin/accueil")({
  component: AdminAccueilPage,
});

function AdminAccueilPage() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["admin", SITE_SETTINGS_KEYS.homeSections],
    queryFn: async () => {
      const saved = await readAdminSetting<HomeSectionConfig[]>(
        SITE_SETTINGS_KEYS.homeSections,
        DEFAULT_HOME_SECTIONS,
      );
      if (!Array.isArray(saved) || saved.length === 0) return DEFAULT_HOME_SECTIONS;
      const byId = new Map(saved.map((item) => [item.id, item]));
      return DEFAULT_HOME_SECTIONS.map((def) => byId.get(def.id) ?? def).sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
      );
    },
  });

  const [sections, setSections] = useState<HomeSectionConfig[]>(DEFAULT_HOME_SECTIONS);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (query.data) {
      setSections(query.data);
      setDirty(false);
    }
  }, [query.data]);

  const saveMutation = useMutation({
    mutationFn: async (next: HomeSectionConfig[]) => {
      const normalized = next.map((s, idx) => ({ ...s, sort_order: idx }));
      await saveAdminSetting(SITE_SETTINGS_KEYS.homeSections, normalized);
      return normalized;
    },
    onSuccess: (normalized) => {
      qc.setQueryData(["admin", SITE_SETTINGS_KEYS.homeSections], normalized);
      qc.invalidateQueries({ queryKey: ["public", SITE_SETTINGS_KEYS.homeSections] });
      setDirty(false);
      toast.success("Disposition de la page d'accueil enregistrée.");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'enregistrement.");
    },
  });

  const toggleSection = (id: HomeSectionConfig["id"], enabled: boolean) => {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
    setDirty(true);
  };

  const handleReorder = (next: HomeSectionConfig[]) => {
    setSections(next.map((s, idx) => ({ ...s, sort_order: idx })));
    setDirty(true);
  };

  const handleReset = () => {
    setSections(DEFAULT_HOME_SECTIONS);
    setDirty(true);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Modules de la page d'accueil"
        text="Activez, désactivez ou réordonnez librement les blocs affichés sur la page d'accueil."
        action={
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleReset} className="gap-1.5">
              <RotateCcw size={14} /> Réinitialiser
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!dirty || saveMutation.isPending}
              onClick={() => saveMutation.mutate(sections)}
              className="gap-1.5"
            >
              <Save size={14} />
              {saveMutation.isPending ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </div>
        }
      />

      {query.isPending ? (
        <ListLoading />
      ) : query.isError ? (
        <LoadError onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-3">
          <SortableList
            items={sections}
            onReorder={handleReorder}
            render={(section, handle) => (
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs">
                <div className="flex items-center gap-3 min-w-0">
                  {handle}
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Layers size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-foreground truncate">{section.label}</p>
                    <p className="text-xs text-muted-foreground truncate">{section.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="hidden sm:inline text-xs font-medium text-muted-foreground">
                    {section.enabled ? "Affiché" : "Masqué"}
                  </span>
                  <Switch
                    checked={section.enabled}
                    onCheckedChange={(checked) => toggleSection(section.id, checked)}
                    aria-label={`Activer ${section.label}`}
                  />
                </div>
              </div>
            )}
          />
        </div>
      )}
    </div>
  );
}
