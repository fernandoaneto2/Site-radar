import { RadarClient } from "@/components/radar-client";
import { getSettings } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import type { SearchRow } from "@/lib/types";

export default async function RadarPage() {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  const settings = await getSettings(supabase, u.user!.id);
  const { data } = await supabase.from("searches").select("*").order("created_at", { ascending: false }).limit(15);
  return <RadarClient initialSearches={(data ?? []) as SearchRow[]} defaults={{ maxPerNiche: settings.max_results_per_niche }} />;
}
