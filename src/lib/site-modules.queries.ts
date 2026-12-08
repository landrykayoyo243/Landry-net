import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_SERVICES,
  type HomeSectionConfig,
  type ServiceItem,
} from "@/config/modules";

export const SITE_SETTINGS_KEYS = {
  homeSections: "site_home_sections",
  services: "site_services",
} as const;

async function readAppSetting<T>(key: string): Promise<T | null> {
  const { data } = await supabase.from("app_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T | undefined) ?? null;
}

export const homeSectionsQuery = queryOptions({
  queryKey: ["public", SITE_SETTINGS_KEYS.homeSections],
  initialData: DEFAULT_HOME_SECTIONS,
  queryFn: async (): Promise<HomeSectionConfig[]> => {
    const val = await readAppSetting<HomeSectionConfig[]>(SITE_SETTINGS_KEYS.homeSections);
    if (Array.isArray(val) && val.length > 0) {
      const byId = new Map(val.map((item) => [item.id, item]));
      const merged = DEFAULT_HOME_SECTIONS.map((def) => byId.get(def.id) ?? def);
      return merged.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    }
    return DEFAULT_HOME_SECTIONS;
  },
  staleTime: 60_000,
});

export const servicesQuery = queryOptions({
  queryKey: ["public", SITE_SETTINGS_KEYS.services],
  initialData: DEFAULT_SERVICES,
  queryFn: async (): Promise<ServiceItem[]> => {
    const val = await readAppSetting<ServiceItem[]>(SITE_SETTINGS_KEYS.services);
    if (Array.isArray(val) && val.length > 0) {
      return val
        .filter((s) => s.published !== false)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    }
    return DEFAULT_SERVICES;
  },
  staleTime: 60_000,
});
