export interface SearchItem {
  title: string;
  link: string;
  snippet: string;
}

export class SearchQuotaError extends Error {}

export function searchConfigured() {
  return !!process.env.BRAVE_API_KEY || !!(process.env.GOOGLE_CSE_API_KEY && process.env.GOOGLE_CSE_CX);
}

/** Brave Search API (índice próprio, API oficial). Tem prioridade se BRAVE_API_KEY existir. */
async function braveSearch(q: string): Promise<SearchItem[]> {
  const params = new URLSearchParams({ q, count: "10", country: "BR", search_lang: "pt", safesearch: "off" });
  const res = await fetch(`https://api.search.brave.com/res/v1/web/search?${params}`, {
    headers: { accept: "application/json", "X-Subscription-Token": process.env.BRAVE_API_KEY! },
  });
  if (res.status === 429 || res.status === 402) throw new SearchQuotaError("Cota da API de busca (Brave) esgotada");
  if (!res.ok) throw new Error(`Brave Search ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { web?: { results?: { title: string; url: string; description?: string }[] } };
  return (json.web?.results ?? []).map((r) => ({
    title: stripTags(r.title),
    link: r.url,
    snippet: stripTags(r.description ?? ""),
  }));
}

const stripTags = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");

export async function webSearch(q: string): Promise<SearchItem[]> {
  if (process.env.BRAVE_API_KEY) return braveSearch(q);
  return googleCse(q);
}

/** Google Programmable Search (legado: Google desativou "pesquisar na web inteira" para novos mecanismos). */
async function googleCse(q: string): Promise<SearchItem[]> {
  const params = new URLSearchParams({
    key: process.env.GOOGLE_CSE_API_KEY!,
    cx: process.env.GOOGLE_CSE_CX!,
    q,
    num: "10",
    gl: "br",
    hl: "pt-BR",
  });
  const res = await fetch(`https://www.googleapis.com/customsearch/v1?${params}`);
  if (res.status === 429 || res.status === 403) {
    const t = await res.text();
    if (/quota|limit|rateLimit/i.test(t)) throw new SearchQuotaError("Cota da API de busca esgotada");
    throw new Error(`Google Search ${res.status}: ${t.slice(0, 200)}`);
  }
  if (!res.ok) throw new Error(`Google Search ${res.status}`);
  const json = (await res.json()) as { items?: { title: string; link: string; snippet?: string }[] };
  return (json.items ?? []).map((i) => ({ title: i.title, link: i.link, snippet: i.snippet ?? "" }));
}
