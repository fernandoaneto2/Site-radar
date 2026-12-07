export interface SearchItem {
  title: string;
  link: string;
  snippet: string;
}

export class SearchQuotaError extends Error {}

export function searchConfigured() {
  return !!(process.env.GOOGLE_CSE_API_KEY && process.env.GOOGLE_CSE_CX);
}

/** Google Programmable Search (API oficial). Nada de scraping do Google. */
export async function webSearch(q: string): Promise<SearchItem[]> {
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
