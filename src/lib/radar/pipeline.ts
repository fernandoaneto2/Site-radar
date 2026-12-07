import type { SupabaseClient } from "@supabase/supabase-js";
import { brMobile, toE164 } from "./phone";
import { LimitReached, reserve } from "./usage";
import { PlacesError, searchPlacesPage, type PlaceResult } from "./places";
import { validateEstablishment } from "./validate";
import { pool } from "../utils";
import type { SearchParams, UserSettings } from "../types";

function locationString(p: SearchParams, countryName: string) {
  const parts =
    p.scope === "state"
      ? [p.state, countryName]
      : p.scope === "city"
        ? [p.city, p.state, countryName]
        : [p.neighborhood, p.city, p.state, countryName];
  return parts.filter(Boolean).join(", ");
}

const COUNTRY_NAMES: Record<string, string> = { BR: "Brasil", PT: "Portugal", US: "United States", AR: "Argentina", CL: "Chile", UY: "Uruguay", MX: "México", ES: "España" };

/**
 * Executa uma pesquisa de ponta a ponta. Roda em segundo plano (after()) e grava o progresso na tabela `searches`;
 * o front consulta esse progresso. Sempre filtra por user_id (usa service role).
 */
export async function runSearch(admin: SupabaseClient, searchId: string, userId: string) {
  const { data: search } = await admin.from("searches").select("*").eq("id", searchId).eq("user_id", userId).single();
  if (!search) return;
  const params = search.params as SearchParams;
  const { data: settings } = await admin.from("user_settings").select("*").eq("user_id", userId).single();
  const s = settings as UserSettings;

  const counters = { found: 0, analyzed: 0, opportunities: 0, new_count: 0, duplicates: 0, places_requests: 0, search_queries: 0 };
  let lastFlush = 0;
  const flush = async (extra: Record<string, unknown> = {}, force = false) => {
    if (!force && Date.now() - lastFlush < 700) return;
    lastFlush = Date.now();
    await admin.from("searches").update({ ...counters, ...extra }).eq("id", searchId);
  };

  const notes: string[] = [];
  try {
    await flush({ status: "running", phase: "Descobrindo estabelecimentos no Google" }, true);

    const loc = locationString(params, COUNTRY_NAMES[params.country] ?? params.country);
    const perNiche = Math.min(params.perNiche, s.max_results_per_niche, 60);
    const toValidate: { id: string; place: PlaceResult }[] = [];
    const seenInSearch = new Set<string>();

    // ── 1. Descoberta (Google Places) ────────────────────────────────────
    discovery: for (const niche of params.niches) {
      let token: string | undefined;
      let got = 0;
      while (got < perNiche) {
        try {
          await reserve(admin, userId, "places", s.max_places_requests_per_day);
          counters.places_requests++;
          const page = await searchPlacesPage({ query: `${niche.query} em ${loc}`, regionCode: params.country, pageToken: token });
          for (const place of page.places) {
            if (got >= perNiche) break;
            if (place.businessStatus && place.businessStatus !== "OPERATIONAL") continue;
            if (seenInSearch.has(place.placeId)) continue;
            seenInSearch.add(place.placeId);
            got++;
            counters.found++;

            // Prevenção de duplicidade: place_id ou mesmo telefone já conhecidos para este usuário
            const phoneE164 = toE164(place.intlPhone ?? place.nationalPhone);
            const { data: existing } = await admin
              .from("establishments")
              .select("id, verified_at")
              .eq("user_id", userId)
              .or(phoneE164 ? `place_id.eq.${place.placeId},phone_e164.eq.${phoneE164}` : `place_id.eq.${place.placeId}`)
              .limit(1)
              .maybeSingle();

            if (existing) {
              counters.duplicates++;
              await admin.from("search_results").upsert({ search_id: searchId, establishment_id: existing.id, user_id: userId, is_new: false });
              const stale = !existing.verified_at || Date.now() - new Date(existing.verified_at).getTime() > s.revalidate_after_days * 86400_000;
              if (stale) toValidate.push({ id: existing.id, place });
              else counters.analyzed++; // cache: validação recente reaproveitada
              continue;
            }

            const { data: ins, error } = await admin
              .from("establishments")
              .insert({
                user_id: userId,
                place_id: place.placeId,
                name: place.name,
                niche: niche.label,
                address: place.address,
                city: place.city ?? params.city,
                state: place.state ?? params.state,
                neighborhood: place.neighborhood,
                country: place.country ?? params.country,
                lat: place.lat,
                lng: place.lng,
                phone: place.nationalPhone,
                phone_e164: phoneE164,
                whatsapp_e164: brMobile(phoneE164),
                maps_url: place.mapsUrl,
                rating: place.rating,
                rating_count: place.ratingCount,
                maps_website: place.website,
                first_search_id: searchId,
              })
              .select("id")
              .single();
            if (error || !ins) {
              if (error?.code === "23505") counters.duplicates++; // corrida entre pesquisas simultâneas
              continue;
            }
            counters.new_count++;
            await admin.from("search_results").insert({ search_id: searchId, establishment_id: ins.id, user_id: userId, is_new: true });
            toValidate.push({ id: ins.id, place });
          }
          await flush();
          token = page.nextPageToken;
          if (!token) break;
        } catch (e) {
          if (e instanceof LimitReached) {
            notes.push(e.message + " — pesquisa interrompida na descoberta.");
            break discovery;
          }
          if (e instanceof PlacesError) throw e;
          throw e;
        }
      }
    }

    // ── 2. Validação da presença digital ─────────────────────────────────
    await flush({ phase: `Validando presença digital (${toValidate.length} estabelecimentos)` }, true);
    await pool(toValidate, 4, async ({ id, place }) => {
      try {
        const phoneE164 = toE164(place.intlPhone ?? place.nationalPhone);
        const out = await validateEstablishment(
          { admin, userId, dailySearchLimit: s.max_search_queries_per_day },
          { name: place.name, city: place.city ?? params.city, address: place.address, phone: place.nationalPhone ?? phoneE164, mapsWebsite: place.website, neighborhood: place.neighborhood },
        );
        counters.search_queries += out.queriesUsed;
        const patch: Record<string, unknown> = {
          site_status: out.status,
          confidence: out.confidence,
          detected_site: out.detectedSite,
          evidence: out.evidence,
          sources: out.sources,
          verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        if (out.instagram) patch.instagram = out.instagram;
        if (out.facebook) patch.facebook = out.facebook;
        if (out.otherSocials.length) patch.other_socials = out.otherSocials;
        if (out.emails.length) patch.email = out.emails[0];
        await admin.from("establishments").update(patch).eq("id", id).eq("user_id", userId);
        if (out.status === "confirmed_no_site" || out.status === "possibly_no_site") counters.opportunities++;
      } catch (e) {
        await admin
          .from("establishments")
          .update({
            site_status: "unverifiable",
            confidence: 0,
            evidence: [{ kind: "info", text: `Erro durante a validação: ${(e as Error).message}`, supports: "neutral" }],
            verified_at: new Date().toISOString(),
          })
          .eq("id", id)
          .eq("user_id", userId);
      }
      counters.analyzed++;
      await flush();
    });

    await flush({ status: "completed", phase: notes.length ? notes.join(" ") : "Concluída", finished_at: new Date().toISOString() }, true);
    await admin.from("activity_log").insert({ user_id: userId, action: "search.completed", entity: "search", entity_id: searchId, detail: { ...counters } });
  } catch (e) {
    await flush({ status: "failed", error: (e as Error).message, finished_at: new Date().toISOString() }, true);
    await admin.from("activity_log").insert({ user_id: userId, action: "search.failed", entity: "search", entity_id: searchId, detail: { error: (e as Error).message } });
  }
}
