import type { Evidence } from "../types";
import type { SiteStatus } from "../constants";

export interface Candidate {
  url: string;
  origin: "maps" | "search";
  verification: { reachable: boolean; score: number; strong: boolean; signals: string[] } | null;
}

export interface Facts {
  /** Natureza do link de website informado pelo Google Maps/Places */
  mapsWebsite: { url: string; kind: "social" | "directory" | "site" } | null;
  searchState: "not_configured" | "failed" | "limit_reached" | "ok";
  searchError?: string;
  queries: { q: string; results: number; matchedBusiness: boolean }[];
  candidates: Candidate[];
  socials: { network: string; url: string }[];
  directoryHits: { host: string; url: string }[];
}

export interface Decision {
  status: SiteStatus;
  confidence: number;
  detectedSite: string | null;
  evidence: Evidence[];
}

/**
 * Regras de decisão (função pura, coberta por testes).
 * Princípio: ausência de link no Maps NUNCA basta; "sem site confirmado" exige busca complementar
 * que localizou o negócio na web (redes/diretórios) e não encontrou nenhum domínio próprio plausível.
 */
export function decide(f: Facts): Decision {
  const ev: Evidence[] = [];
  const socialsTxt = f.socials.map((s) => s.network).join(", ");

  // 1. Site declarado no perfil do Google (o próprio dono informa)
  if (f.mapsWebsite?.kind === "site") {
    const c = f.candidates.find((c) => c.origin === "maps");
    ev.push({ kind: "places", text: `Perfil do Google informa o site ${f.mapsWebsite.url}`, url: f.mapsWebsite.url, supports: "has_site" });
    if (c?.verification?.reachable) {
      c.verification.signals.forEach((t) => ev.push({ kind: "page", text: t, url: f.mapsWebsite!.url, supports: "has_site" }));
      return { status: "has_site", confidence: c.verification.strong ? 97 : 88, detectedSite: f.mapsWebsite.url, evidence: ev };
    }
    ev.push({ kind: "page", text: "O endereço do site não respondeu na verificação (pode estar fora do ar)", url: f.mapsWebsite.url, supports: "neutral" });
    return { status: "has_site", confidence: 75, detectedSite: f.mapsWebsite.url, evidence: ev };
  }

  if (f.mapsWebsite?.kind === "social") {
    ev.push({ kind: "social", text: `O perfil do Google aponta apenas para uma rede social/agregador (${f.mapsWebsite.url})`, url: f.mapsWebsite.url, supports: "no_site" });
  } else if (f.mapsWebsite?.kind === "directory") {
    ev.push({ kind: "places", text: `O link informado no Google é de um diretório, não de site próprio (${f.mapsWebsite.url})`, url: f.mapsWebsite.url, supports: "neutral" });
  } else {
    ev.push({ kind: "places", text: "O perfil do Google não informa website (indício, não prova)", supports: "no_site" });
  }

  // 2. Candidatos encontrados na pesquisa
  const searchCands = f.candidates.filter((c) => c.origin === "search");
  const strong = searchCands.filter((c) => c.verification?.strong).sort((a, b) => b.verification!.score - a.verification!.score)[0];
  if (strong) {
    ev.push({ kind: "search", text: `Site candidato encontrado na pesquisa: ${strong.url}`, url: strong.url, supports: "has_site" });
    strong.verification!.signals.forEach((t) => ev.push({ kind: "page", text: t, url: strong.url, supports: "has_site" }));
    return { status: "has_site", confidence: Math.min(95, 60 + Math.round(strong.verification!.score / 3)), detectedSite: strong.url, evidence: ev };
  }
  const ambiguous = searchCands.filter((c) => (c.verification?.score ?? 0) >= 35 || !c.verification?.reachable);
  if (ambiguous.length) {
    ambiguous.slice(0, 3).forEach((c) =>
      ev.push({
        kind: "search",
        text: `Possível site, sem comprovação suficiente: ${c.url} (${c.verification?.reachable ? `compatibilidade ${c.verification.score}/100` : "página inacessível"})`,
        url: c.url,
        supports: "neutral",
      }),
    );
    return { status: "unverifiable", confidence: 25, detectedSite: null, evidence: ev };
  }

  // 3. Sem candidatos
  if (f.searchState === "not_configured") {
    ev.push({ kind: "info", text: "Pesquisa complementar na web não configurada: sem comprovação, tratado apenas como indício", supports: "neutral" });
    return { status: "possibly_no_site", confidence: f.mapsWebsite?.kind === "social" ? 40 : 30, detectedSite: null, evidence: ev };
  }
  if (f.searchState === "failed" || f.searchState === "limit_reached") {
    ev.push({ kind: "info", text: f.searchState === "limit_reached" ? "Limite diário de consultas atingido antes de concluir a validação" : `Falha na pesquisa complementar: ${f.searchError ?? "erro desconhecido"}`, supports: "neutral" });
    return { status: "unverifiable", confidence: 10, detectedSite: null, evidence: ev };
  }

  for (const q of f.queries) {
    ev.push({ kind: "search", text: `Pesquisa realizada: ${q.q} → ${q.results} resultado(s), nenhum site próprio identificado`, supports: "no_site" });
  }
  f.socials.forEach((s) => ev.push({ kind: "social", text: `Presença em ${s.network}: ${s.url}`, url: s.url, supports: "no_site" }));
  f.directoryHits.slice(0, 3).forEach((d) => ev.push({ kind: "search", text: `Listado em ${d.host} (diretório, não é site próprio)`, url: d.url, supports: "neutral" }));

  const enoughQueries = f.queries.length >= 2 && f.queries.every((q) => q.results > 0);
  const businessSeen = f.queries.some((q) => q.matchedBusiness);
  if (enoughQueries && businessSeen) {
    let conf = 70;
    if (f.socials.length) conf += 10;
    if (f.mapsWebsite?.kind === "social") conf += 8;
    else if (!f.mapsWebsite) conf += 4;
    if (f.directoryHits.length) conf += 3;
    ev.push({ kind: "info", text: `Negócio localizado na web${socialsTxt ? ` (${socialsTxt})` : ""}, porém sem domínio próprio em ${f.queries.length} pesquisas`, supports: "no_site" });
    return { status: "confirmed_no_site", confidence: Math.min(92, conf), detectedSite: null, evidence: ev };
  }

  ev.push({ kind: "info", text: "A pesquisa não localizou claramente o negócio na web; ausência de site não pôde ser confirmada", supports: "neutral" });
  return { status: "possibly_no_site", confidence: f.mapsWebsite?.kind === "social" || f.socials.length ? 55 : 45, detectedSite: null, evidence: ev };
}
