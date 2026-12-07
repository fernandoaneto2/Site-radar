import type { SupabaseClient } from "@supabase/supabase-js";

export class LimitReached extends Error {
  constructor(public provider: "places" | "search") {
    super(provider === "places" ? "Limite diário de requisições ao Google Places atingido" : "Limite diário de consultas de pesquisa atingido");
  }
}

/** Reserva 1 chamada de API; lança LimitReached se o teto diário do usuário for ultrapassado. */
export async function reserve(admin: SupabaseClient, userId: string, provider: "places" | "search", dailyLimit: number) {
  const { data, error } = await admin.rpc("bump_usage", { p_user: userId, p_provider: provider, p_amount: 1 });
  if (error) throw new Error(`Falha ao registrar uso: ${error.message}`);
  if ((data as number) > dailyLimit) throw new LimitReached(provider);
}
