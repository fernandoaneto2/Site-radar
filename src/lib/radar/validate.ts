import type { SupabaseClient } from "@supabase/supabase-js";
import { hostKind, hostOf, rootUrl, socialHandle, socialNetwork } from "./domains";
import { fetchPage } from "./safe-fetch";
import { searchConfigured, SearchQuotaError, webSearch, type SearchItem } from "./search-provider";
import { decide, type Candidate, type Decision, type Facts } from "./classify";
import { extractEmails, nameMatchRatio, nameTokens, verifyPage, type BusinessRef } from "./verify-page";
import { digits } from "./phone";
import { LimitReached, reserve } from "./usage";

export interface ValidationInput extends BusinessRef {
  mapsWebsite: string | null;
  neighborhood: string | null;
}

export interface ValidationOutput extends Decision {
  instagram: string | null;
  facebook: string | null;
  otherSocials: { network: string; url: string }[];
  emails: string[];
  sources: { label: string; url?: string }[];
  queriesUsed: number;
}

interface Ctx {
  admin: SupabaseClient;
  userId: string;
  dailySearchLimit: number;
}

function itemMatches(biz: BusinessRef, it: SearchItem) {
  const text = `${it.title} ${it.snippet}`;
  const phone = digits(biz.phone).slice(-8);
  return nameMatchRatio(biz.name, text) >= 0.6 || (phone.length === 8 && digits(text).includes(phone));
}

export async function validateEstablishment(ctx: Ctx, biz: ValidationInput): Promise<ValidationOutput> {
  const facts: Facts = {
    mapsWebsite: null,
    searchState: searchConfigured() ? "ok" : "not_configured",
    queries: [],
    candidates: [],
    socials: [],
    directoryHits: [],
  };
  const sources: { label: string; url?: string }[] = [{ label: "Google Places API" }];
  const emails = new Set<string>();
  let queriesUsed = 0;

  // 1) Website informado no perfil do Google
  if (biz.mapsWebsite) {
    const kind = hostKind(biz.mapsWebsite);
    facts.mapsWebsite = { url: biz.mapsWebsite, kind };
    if (kind === "social") {
      const net = socialNetwork(biz.mapsWebsite);
      if (net) facts.socials.push({ network: net, url: biz.mapsWebsite });
    }
    if (kind === "site") {
      const page = await fetchPage(biz.mapsWebsite);
      const v = verifyPage(biz, page?.html ?? null, page?.finalUrl ?? biz.mapsWebsite);
      v.emails.forEach((e) => emails.add(e));
      facts.candidates.push({ url: biz.mapsWebsite, origin: "maps", verification: v });
      sources.push({ label: "Página do site informado no Google", url: biz.mapsWebsite });
      // site do dono verificado: dispensa pesquisa paga
      return finish(facts, sources, emails, queriesUsed);
    }
  }

  // 2) Pesquisas complementares (até 2) — só se a API estiver configurada
  if (facts.searchState === "ok") {
    const place = biz.neighborhood ? `${biz.city ?? ""} ${biz.neighborhood}` : biz.city ?? "";
    const phone = digits(biz.phone);
    const queries = [
      `"${biz.name}" ${biz.city ?? ""}`.trim(),
      phone.length >= 8 ? `"${biz.name}" "${biz.phone}"` : `${biz.name} ${place} site oficial instagram`,
    ];
    const seen = new Set<string>();
    const toCheck: { it: SearchItem; fromQuery: number }[] = [];

    for (let qi = 0; qi < queries.length; qi++) {
      // a 2ª consulta só roda se a 1ª não produziu candidato forte
      if (qi === 1 && facts.candidates.some((c) => c.verification?.strong)) break;
      try {
        await reserve(ctx.admin, ctx.userId, "search", ctx.dailySearchLimit);
        const items = await webSearch(queries[qi]);
        queriesUsed++;
        facts.queries.push({ q: queries[qi], results: items.length, matchedBusiness: items.some((i) => itemMatches(biz, i)) });
        sources.push({ label: `Pesquisa Google: ${queries[qi]}` });

        for (const it of items) {
          if (seen.has(it.link)) continue;
          seen.add(it.link);
          const kind = hostKind(it.link);
          const matched = itemMatches(biz, it);
          if (kind === "social") {
            const net = socialNetwork(it.link)!;
            const handle = socialHandle(it.link);
            if (matched && handle && !facts.socials.some((s) => s.url === it.link) && !facts.socials.some((s) => s.network === net)) {
              facts.socials.push({ network: net, url: it.link });
            }
          } else if (kind === "directory") {
            if (matched) facts.directoryHits.push({ host: hostOf(it.link), url: it.link });
          } else if (matched || nameTokens(biz.name).some((t) => t.length >= 4 && hostOf(it.link).replace(/[^a-z0-9]/g, "").includes(t))) {
            toCheck.push({ it, fromQuery: qi });
          }
          if (matched) extractEmails(`${it.title} ${it.snippet}`).forEach((e) => emails.add(e));
        }

        // verifica até 3 candidatos de site (página inicial do domínio)
        const fresh = toCheck.splice(0, 3);
        for (const { it } of fresh) {
          const url = rootUrl(it.link);
          if (facts.candidates.some((c) => c.url === url)) continue;
          const page = await fetchPage(url);
          const v = verifyPage(biz, page?.html ?? null, page?.finalUrl ?? url);
          // o snippet da pesquisa que citou o negócio conta como sinal adicional de nome
          v.emails.forEach((e) => emails.add(e));
          facts.candidates.push({ url, origin: "search", verification: v });
          sources.push({ label: `Página candidata: ${hostOf(url)}`, url });
        }
      } catch (e) {
        if (e instanceof LimitReached) facts.searchState = "limit_reached";
        else {
          facts.searchState = "failed";
          facts.searchError = e instanceof SearchQuotaError ? "cota da API esgotada" : (e as Error).message;
        }
        break;
      }
    }
  }
  return finish(facts, sources, emails, queriesUsed);
}

function finish(facts: Facts, sources: { label: string; url?: string }[], emails: Set<string>, queriesUsed: number): ValidationOutput {
  const d = decide(facts);
  const ig = facts.socials.find((s) => s.network === "instagram")?.url ?? null;
  const fb = facts.socials.find((s) => s.network === "facebook")?.url ?? null;
  return {
    ...d,
    instagram: ig,
    facebook: fb,
    otherSocials: facts.socials.filter((s) => !["instagram", "facebook"].includes(s.network)),
    emails: [...emails].slice(0, 3),
    sources,
    queriesUsed,
  };
}

export type { Candidate };
