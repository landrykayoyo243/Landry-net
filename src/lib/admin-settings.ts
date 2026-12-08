import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export async function readAdminSetting<T>(key: string, fallback: T): Promise<T> {
  const { data, error } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();

  if (error) throw error;
  if (data?.value === undefined || data?.value === null) return fallback;
  return data.value as T;
}

export async function saveAdminSetting<T>(key: string, value: T): Promise<void> {
  const { error } = await supabase
    .from("app_settings")
    .upsert(
      { key, value: value as unknown as Json, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );

  if (error) throw error;
}
