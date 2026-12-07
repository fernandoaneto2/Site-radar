import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { UserSettings } from "@/lib/types";

export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: NextResponse.json({ error: "Não autenticado" }, { status: 401 }) } as const;
  return { supabase, user: data.user } as const;
}

export const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

export async function getSettings(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<UserSettings> {
  const { data } = await supabase.from("user_settings").select("*").eq("user_id", userId).maybeSingle();
  if (data) return data as UserSettings;
  const { data: created, error } = await supabase.from("user_settings").upsert({ user_id: userId }).select("*").single();
  if (error) throw new Error(error.message);
  return created as UserSettings;
}

export async function logActivity(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, action: string, entity?: string, entityId?: string, detail?: unknown) {
  // activity_log é somente leitura via RLS; escrita usa service role quando disponível
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    await createAdminClient().from("activity_log").insert({ user_id: userId, action, entity, entity_id: entityId, detail });
  } catch {
    /* log nunca deve quebrar a operação principal */
  }
}
